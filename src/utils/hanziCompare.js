/**
 * Whole-character freehand Hanzi comparison engine (Tilt-, Position-, & Recognition-Aware).
 *
 * Designed specifically for kids writing with a mouse, finger, or Apple Pencil:
 *  - Position & size invariant: writing small or in the lower-bottom corner grades
 *    identically to writing centered in the box.
 *  - Tilt invariant: automatically checks -20°, -10°, 0°, +10°, +20° rotations and
 *    takes the best match, so naturally slanted handwriting passes smoothly.
 *  - Proportion & stroke-merge forgiving: uses soft aspect normalization, bilinear
 *    4x4x4 (64-dim) directional HOG features, and generous stroke-count tolerance.
 *  - True character discrimination: compares the drawing against all 250 Grade 3
 *    characters (1-vs-all cosine ranking) so messy/tilted writing of the RIGHT
 *    character passes easily, while writing a DIFFERENT character is reliably caught!
 */

const GRID_SIZE = 64;
const NORM_PAD = 6;
const NORM_SPAN = GRID_SIZE - NORM_PAD * 2; // 52px active box
const TILT_ANGLES_DEG = [-24, -14, -6, 0, 6, 14, 24];
const HOG_CELLS = 5;
const HOG_DIM = HOG_CELLS * HOG_CELLS * 4; // 100-dim bilinear spatial-directional vector

/**
 * MakeMeAHanzi medians live in a 1024x1024 box with Y pointing UP (y_top ≈ 900, y_bottom ≈ -124).
 * Convert to standard top-down screen coordinates: (x, 900 - y).
 */
export function getRefMediansScreen(charData) {
  if (!charData?.medians?.length) return [];
  return charData.medians.map((stroke) =>
    stroke.map(([x, y]) => [x, 900 - y])
  );
}

function rotateStrokes(strokes, angleRad) {
  if (Math.abs(angleRad) < 1e-6) return strokes;
  let sumX = 0;
  let sumY = 0;
  let cnt = 0;
  for (const s of strokes) {
    for (const [x, y] of s) {
      sumX += x;
      sumY += y;
      cnt += 1;
    }
  }
  if (cnt === 0) return strokes;
  const cx = sumX / cnt;
  const cy = sumY / cnt;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return strokes.map((s) =>
    s.map(([x, y]) => {
      const dx = x - cx;
      const dy = y - cy;
      return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
    })
  );
}

function resampleOrientedPolyline(pts, step) {
  if (!pts || pts.length < 2) return [];
  const raw = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i += 1) {
    let [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    let segLen = Math.hypot(x1 - x0, y1 - y0);
    if (segLen < 1e-4) continue;
    while (carry + segLen >= step) {
      const t = (step - carry) / segLen;
      const nx = x0 + (x1 - x0) * t;
      const ny = y0 + (y1 - y0) * t;
      raw.push([nx, ny]);
      x0 = nx;
      y0 = ny;
      segLen = Math.hypot(x1 - x0, y1 - y0);
      carry = 0;
    }
    carry += segLen;
  }
  const last = pts[pts.length - 1];
  const prev = raw[raw.length - 1];
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) > step * 0.35) {
    raw.push(last);
  }
  if (raw.length < 2) return [];

  const oriented = [];
  for (let i = 0; i < raw.length; i += 1) {
    const pPrev = raw[Math.max(0, i - 2)];
    const pNext = raw[Math.min(raw.length - 1, i + 2)];
    const dx = pNext[0] - pPrev[0];
    const dy = pNext[1] - pPrev[1];
    let ang = Math.atan2(dy, dx);
    if (ang < 0) ang += Math.PI;
    if (ang >= Math.PI) ang -= Math.PI;
    const binFloat = (ang / Math.PI) * 4;
    const bin = Math.floor(((ang + Math.PI / 8) % Math.PI) / (Math.PI / 4));
    oriented.push({ x: raw[i][0], y: raw[i][1], ang, bin, binFloat });
  }
  return oriented;
}

function computeBounds(strokes) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;
  for (const s of strokes) {
    for (const [x, y] of s) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      count += 1;
    }
  }
  if (count === 0) {
    return { minX: 0, minY: 0, maxX: 1, maxY: 1, w: 1, h: 1, empty: true };
  }
  const w = Math.max(1e-3, maxX - minX);
  const h = Math.max(1e-3, maxY - minY);
  return { minX, minY, maxX, maxY, w, h, empty: false };
}

/**
 * Normalize strokes into the 64x64 grid (position & size invariant, with gentle
 * aspect-ratio softening so slightly wide/tall handwriting aligns smoothly).
 */
function normalizeStrokesOriented(strokes) {
  const b = computeBounds(strokes);
  if (b.empty) return { points: [], bounds: b, aspect: 1 };

  const uniformScale = NORM_SPAN / Math.max(b.w, b.h);
  const scaleX = Math.min(NORM_SPAN / b.w, uniformScale * 1.45);
  const scaleY = Math.min(NORM_SPAN / b.h, uniformScale * 1.45);
  const effScaleX = 0.45 * uniformScale + 0.55 * scaleX;
  const effScaleY = 0.45 * uniformScale + 0.55 * scaleY;

  const offsetX = (GRID_SIZE - b.w * effScaleX) / 2;
  const offsetY = (GRID_SIZE - b.h * effScaleY) / 2;

  const points = [];
  for (const s of strokes) {
    const mapped = s.map(([x, y]) => [
      (x - b.minX) * effScaleX + offsetX,
      (y - b.minY) * effScaleY + offsetY,
    ]);
    const resampled = resampleOrientedPolyline(mapped, 2.0);
    for (const p of resampled) points.push(p);
  }
  return { points, bounds: b, aspect: b.w / b.h };
}

/**
 * Compute L2-normalized 64-dim soft bilinear spatial-directional HOG vector.
 */
function computeUnitHogVector(points) {
  const vec = new Float64Array(HOG_DIM);
  const cellSize = GRID_SIZE / HOG_CELLS;

  for (const p of points) {
    const gx = p.x / cellSize - 0.5;
    const gy = p.y / cellSize - 0.5;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;

    const b0 = Math.floor(p.binFloat) % 4;
    const b1 = (b0 + 1) % 4;
    const fb = p.binFloat - Math.floor(p.binFloat);
    const wb0 = 1 - fb;
    const wb1 = fb;

    for (let dy = 0; dy <= 1; dy += 1) {
      const cy = Math.max(0, Math.min(HOG_CELLS - 1, y0 + dy));
      const wy = dy === 0 ? 1 - fy : fy;
      for (let dx = 0; dx <= 1; dx += 1) {
        const cx = Math.max(0, Math.min(HOG_CELLS - 1, x0 + dx));
        const wx = dx === 0 ? 1 - fx : fx;
        const w = wx * wy;
        const base = (cy * HOG_CELLS + cx) * 4;
        vec[base + b0] += w * wb0;
        vec[base + b1] += w * wb1;
      }
    }
  }

  let mag2 = 0;
  for (let i = 0; i < HOG_DIM; i += 1) mag2 += vec[i] * vec[i];
  if (mag2 > 0) {
    const inv = 1 / Math.sqrt(mag2);
    for (let i = 0; i < HOG_DIM; i += 1) vec[i] *= inv;
  }
  return vec;
}

function dotUnit(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i += 1) d += a[i] * b[i];
  return d;
}

function rasterizeDirectionalMasks(points, radius) {
  const masks = [
    new Uint8Array(GRID_SIZE * GRID_SIZE),
    new Uint8Array(GRID_SIZE * GRID_SIZE),
    new Uint8Array(GRID_SIZE * GRID_SIZE),
    new Uint8Array(GRID_SIZE * GRID_SIZE),
  ];
  const r2 = radius * radius;
  const rCeil = Math.ceil(radius);
  for (const p of points) {
    const mask = masks[p.bin];
    const cx = Math.round(p.x);
    const cy = Math.round(p.y);
    const yStart = Math.max(0, cy - rCeil);
    const yEnd = Math.min(GRID_SIZE - 1, cy + rCeil);
    const xStart = Math.max(0, cx - rCeil);
    const xEnd = Math.min(GRID_SIZE - 1, cx + rCeil);
    for (let y = yStart; y <= yEnd; y += 1) {
      const dy = y - p.y;
      const rowOff = y * GRID_SIZE;
      for (let x = xStart; x <= xEnd; x += 1) {
        const dx = x - p.x;
        if (dx * dx + dy * dy <= r2) {
          mask[rowOff + x] = 1;
        }
      }
    }
  }
  return masks;
}

function orientedHitRatio(srcPoints, targetMasks) {
  if (!srcPoints.length) return 0;
  let scoreSum = 0;
  for (const p of srcPoints) {
    const x = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(p.x)));
    const y = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(p.y)));
    const idx = y * GRID_SIZE + x;
    if (targetMasks[p.bin][idx]) {
      scoreSum += 1;
    } else {
      const prevBin = (p.bin + 3) % 4;
      const nextBin = (p.bin + 1) % 4;
      if (targetMasks[prevBin][idx] || targetMasks[nextBin][idx]) {
        scoreSum += 0.4;
      }
    }
  }
  return scoreSum / srcPoints.length;
}

// Lazy cache of 64-dim reference HOG vectors across dictionary for fast 1-vs-all ranking
const cachedDictCache = new WeakMap();
function getDictHogIndex(allHanziDict) {
  if (!allHanziDict) return null;
  if (cachedDictCache.has(allHanziDict)) return cachedDictCache.get(allHanziDict);
  const entries = [];
  for (const [ch, data] of Object.entries(allHanziDict)) {
    const strokes = getRefMediansScreen(data);
    if (!strokes.length) continue;
    const norm = normalizeStrokesOriented(strokes);
    entries.push({
      char: ch,
      strokeCount: strokes.length,
      hogVec: computeUnitHogVector(norm.points),
    });
  }
  cachedDictCache.set(allHanziDict, entries);
  return entries;
}

function scoreCandidate(candidateStrokes, refNorm, refHogVec, refTight, refWide) {
  const userNorm = normalizeStrokesOriented(candidateStrokes);
  if (userNorm.points.length < 5) {
    return {
      orientedF1: 0,
      hogSim: 0,
      recall: 0,
      precision: 0,
      aspectFactor: 0,
      rawQuality: 0,
      userHogVec: null,
    };
  }

  const userTight = rasterizeDirectionalMasks(userNorm.points, 3.4);
  const userWide = rasterizeDirectionalMasks(userNorm.points, 5.2);

  const recallTight = orientedHitRatio(refNorm.points, userTight);
  const precTight = orientedHitRatio(userNorm.points, refTight);
  const recallWide = orientedHitRatio(refNorm.points, userWide);
  const precWide = orientedHitRatio(userNorm.points, refWide);

  const recall = 0.5 * recallTight + 0.5 * recallWide;
  const precision = 0.5 * precTight + 0.5 * precWide;
  const orientedF1 = recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : 0;

  const userHogVec = computeUnitHogVector(userNorm.points);
  const hogSim = dotUnit(userHogVec, refHogVec);

  const ratioDiff = Math.max(userNorm.aspect / refNorm.aspect, refNorm.aspect / userNorm.aspect);
  const aspectFactor = ratioDiff <= 2.1 ? 1 : Math.max(0.72, 1 - (ratioDiff - 2.1) * 0.16);

  const inkRatio = userNorm.points.length / Math.max(1, refNorm.points.length);
  let inkFactor = 1;
  if (inkRatio > 1.75) {
    inkFactor = Math.max(0.4, 1 - (inkRatio - 1.75) * 0.45);
  } else if (inkRatio < 0.48) {
    inkFactor = Math.max(0.45, inkRatio / 0.48);
  }

  const rawQuality = (0.5 * orientedF1 + 0.5 * hogSim) * inkFactor;
  return { orientedF1, hogSim, recall, precision, aspectFactor, inkRatio, rawQuality, userHogVec };
}

/**
 * Evaluate a completed freehand drawing against MakeMeAHanzi charData.
 * Optionally accepts `allHanziDict` (ALL_HANZI_DATA) and `targetChar` for 1-vs-all
 * character discrimination so messy/tilted RIGHT characters pass comfortably while
 * DIFFERENT characters are reliably caught!
 *
 * Returns { score (100 or 0), passed (boolean), feedbackZh, metrics }.
 */
export function evaluateFreehandHanzi(userStrokes, charData, allHanziDict = null, targetChar = null) {
  // Ignore tiny accidental 1-pixel stray taps (< 4px total length) if there are real strokes
  const nonEmpty = (userStrokes || []).filter((s) => s && s.length >= 2);
  const realStrokes = nonEmpty.filter((s) => {
    let len = 0;
    for (let i = 1; i < s.length; i += 1) {
      len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    }
    return len >= 4;
  });
  const validUserStrokes = realStrokes.length > 0 ? realStrokes : nonEmpty;

  if (validUserStrokes.length === 0) {
    return {
      score: 0,
      passed: false,
      feedbackZh: '还没有落笔哦，请先在田字格里写出整个汉字再检查！',
      metrics: { recall: 0, precision: 0, hogSim: 0, userStrokes: 0, refStrokes: 0 },
    };
  }

  const refStrokes = getRefMediansScreen(charData);
  if (refStrokes.length === 0) {
    return {
      score: 100,
      passed: true,
      feedbackZh: '已提交书写！',
      metrics: { recall: 100, precision: 100, hogSim: 100, userStrokes: validUserStrokes.length, refStrokes: 0 },
    };
  }

  const refNorm = normalizeStrokesOriented(refStrokes);
  const refHogVec = computeUnitHogVector(refNorm.points);
  const refTight = rasterizeDirectionalMasks(refNorm.points, 3.4);
  const refWide = rasterizeDirectionalMasks(refNorm.points, 5.2);

  // Test multiple tilt angles (-20° to +20°) and take the best alignment
  let best = null;
  for (const deg of TILT_ANGLES_DEG) {
    const rotated = rotateStrokes(validUserStrokes, (deg * Math.PI) / 180);
    const res = scoreCandidate(rotated, refNorm, refHogVec, refTight, refWide);
    if (!best || res.rawQuality * res.aspectFactor > best.rawQuality * best.aspectFactor) {
      best = res;
    }
  }

  const { orientedF1, hogSim, recall, precision, aspectFactor, inkRatio, rawQuality, userHogVec } = best;

  // Forgiving stroke-count tolerance (kids frequently combine corners in 口/日/月/目 or split hooks)
  const uCount = validUserStrokes.length;
  const rCount = refStrokes.length;
  const diff = Math.abs(uCount - rCount);
  const allowedDiff = Math.max(2, Math.round(rCount * 0.45));
  let strokeFactor = 1;
  if (diff > allowedDiff) {
    const excess = diff - allowedDiff;
    strokeFactor = Math.max(0.55, 1 - excess / Math.max(5, rCount * 1.1));
  }
  const tooFewStrokes = rCount >= 3 && uCount < Math.max(2, Math.floor(rCount * 0.42));
  if (tooFewStrokes) {
    strokeFactor = Math.min(strokeFactor, 0.45);
  }
  const excessiveScribble = inkRatio > 2.05;

  // 1-vs-all competitive check against all known characters (if dictionary supplied):
  // If another character clearly beats the target by a wide margin (e.g. user wrote 装 instead of 晨),
  // we catch it as a wrong character even while keeping the bar super forgiving for messy/tilted right chars!
  let bestOtherSim = 0;
  let bestOtherChar = null;
  let targetRank = 1;
  if (allHanziDict && userHogVec) {
    const dictIndex = getDictHogIndex(allHanziDict);
    if (dictIndex) {
      for (const entry of dictIndex) {
        if (targetChar && entry.char === targetChar) continue;
        // Skip characters with wildly incompatible stroke count
        if (Math.abs(entry.strokeCount - uCount) > Math.max(5, uCount * 0.8)) continue;
        const s = dotUnit(userHogVec, entry.hogVec);
        if (s > hogSim) targetRank += 1;
        if (s > bestOtherSim) {
          bestOtherSim = s;
          bestOtherChar = entry.char;
        }
      }
    }
  }

  const marginBehindBestOther = bestOtherSim - hogSim;
  const looksLikeAnotherChar =
    Boolean(allHanziDict) &&
    bestOtherSim >= 0.72 &&
    marginBehindBestOther > 0.065;

  const combined = rawQuality * aspectFactor * (0.45 + 0.55 * strokeFactor);

  // If the target character is literally the #1 closest match across all 250 Grade 3
  // characters, allow an even more forgiving threshold for messy/merged mouse or finger strokes.
  const isTopMatchPass =
    Boolean(allHanziDict) &&
    targetRank === 1 &&
    hogSim >= 0.62 &&
    combined >= 0.52 &&
    orientedF1 >= 0.46 &&
    recall >= 0.44 &&
    precision >= 0.44;

  // Relaxed, kid-friendly pass rule:
  //  - Forgives tilt (±20°), lower-bottom placement, small size, wide/tall stretch, and messy mouse/finger writing
  //  - Rejects clearly wrong characters (via 1-vs-all ranking), half-written characters, and scribbles
  const standardPass =
    combined >= 0.58 &&
    orientedF1 >= 0.52 &&
    hogSim >= 0.62 &&
    recall >= 0.50 &&
    precision >= 0.48;

  const passed =
    !tooFewStrokes &&
    !excessiveScribble &&
    !looksLikeAnotherChar &&
    (standardPass || isTopMatchPass);

  const score = passed ? 100 : 0;

  let feedbackZh = '';
  if (passed) {
    feedbackZh = '字形正确！可以对照浅绿色的标准字形看看哪里能写得更漂亮。';
  } else if (tooFewStrokes) {
    feedbackZh = `笔画好像写少了（标准字共 ${rCount} 画），对照浅绿色标准字再写一遍吧！`;
  } else if (excessiveScribble) {
    feedbackZh = '笔画看起来有些乱，对照浅绿色标准字工整再写一遍吧！';
  } else if (looksLikeAnotherChar) {
    feedbackZh = '看起来像另一个字哦，对照浅绿色标准字检查一下再写一遍！';
  } else if (hogSim < 0.60 || precision < 0.48) {
    feedbackZh = '和标准字形不太一样，对照浅绿色标准字再写一遍试试！';
  } else {
    feedbackZh = '字形有点偏差，对照浅绿色标准字检查一下再重写！';
  }

  return {
    score,
    passed,
    feedbackZh,
    metrics: {
      recall: Math.round(recall * 100),
      precision: Math.round(precision * 100),
      hogSim: Math.round(hogSim * 100),
      orientedF1: Math.round(orientedF1 * 100),
      combined: Math.round(combined * 100),
      targetRank,
      bestOtherChar,
      userStrokes: uCount,
      refStrokes: rCount,
    },
  };
}
