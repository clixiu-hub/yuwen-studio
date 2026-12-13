import { pinyin } from 'pinyin-pro';

const DIGIT_TO_HANZI = {
  '0': '零',
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
};

// Known ASR substitutions for numerals, bell onomatopoeia, and rare ethnic/textbook words
const SPECIAL_EQUIV = {
  两: new Set(['二', '俩', '亮']),
  二: new Set(['两']),
  当: new Set(['铛', '咚', '叮', '噹', '哒', '打']),
  傣: new Set(['代', '带', '戴', '泰', '太', '大', '待']),
  颇: new Set(['坡', '波', '博', '播', '泼', '婆', '泊']),
  昂: new Set(['安', '按', '暗', '航', '杭', '肮', '盎']),
  摔: new Set(['衰', '帅', '甩', '水', '刷', '税']),
  跤: new Set(['交', '教', '焦', '胶', '饺', '脚', '角', '叫']),
  绚: new Set(['炫', '选', '宣', '旋', '悬', '寻']),
};

const pinyinCache = new Map();
const fuzzyCache = new Map();

function getTonelessReadings(ch) {
  let cached = pinyinCache.get(ch);
  if (cached) return cached;
  try {
    const arr = pinyin(ch, {
      toneType: 'none',
      multiple: true,
      type: 'array',
      v: true,
    });
    const set = new Set(
      (arr || [])
        .map((s) => String(s || '').trim().toLowerCase())
        .filter(Boolean)
    );
    pinyinCache.set(ch, set);
    return set;
  } catch {
    const empty = new Set();
    pinyinCache.set(ch, empty);
    return empty;
  }
}

// Normalizes common Mandarin ASR acoustic confusions (retroflex z/zh, c/ch, s/sh;
// front/back nasals in/ing, en/eng, an/ang; and n/l/r initials) while preserving distinct syllables.
function toFuzzyPinyin(py) {
  let s = py;
  if (s.startsWith('zh')) s = 'z' + s.slice(2);
  else if (s.startsWith('ch')) s = 'c' + s.slice(2);
  else if (s.startsWith('sh')) s = 's' + s.slice(2);
  else if (s.startsWith('n') || s.startsWith('r')) s = 'l' + s.slice(1);

  if (s.endsWith('ing')) s = s.slice(0, -1);
  else if (s.endsWith('eng')) s = s.slice(0, -1);
  else if (s.endsWith('ang')) s = s.slice(0, -1);

  return s;
}

function getFuzzyReadings(ch) {
  let cached = fuzzyCache.get(ch);
  if (cached) return cached;
  const exact = getTonelessReadings(ch);
  const set = new Set();
  for (const r of exact) {
    set.add(toFuzzyPinyin(r));
  }
  fuzzyCache.set(ch, set);
  return set;
}

export function extractHanzi(str) {
  return (str || '').replace(/[^\u4e00-\u9fff]/g, '');
}

// Converts Arabic numerals Chrome ASR outputs (e.g. "2只猴子", "1条条", "10分") into Hanzi
export function normalizeSpokenToHanzi(str) {
  if (!str) return '';
  const withDigitsConverted = String(str)
    .replace(/10/g, '十')
    .replace(/[0-9]/g, (d) => DIGIT_TO_HANZI[d] || '');
  return extractHanzi(withDigitsConverted);
}

// Returns:
//   3 = exact character match
//   2 = exact same toneless Mandarin pinyin (homophone)
//   1 = close Mandarin ASR acoustic match (e.g. in/ing, z/zh, r/l, rare-word alias)
//   0 = distinct syllable (mismatch)
export function matchCharLevel(targetChar, spokenChar) {
  if (targetChar === spokenChar) return 3;
  if (SPECIAL_EQUIV[targetChar]?.has(spokenChar)) return 2;

  const tExact = getTonelessReadings(targetChar);
  const sExact = getTonelessReadings(spokenChar);
  for (const r of tExact) {
    if (sExact.has(r)) return 2;
  }

  const tFuzzy = getFuzzyReadings(targetChar);
  const sFuzzy = getFuzzyReadings(spokenChar);
  for (const r of tFuzzy) {
    if (sFuzzy.has(r)) return 1;
  }

  return 0;
}

/**
 * Given Chrome's SpeechRecognitionResult alternatives (up to maxAlternatives=5),
 * picks the transcript candidate that best matches the target passage phonetically.
 */
export function pickBestAlternative(resultListItem, targetPassageHanzi) {
  if (!resultListItem || !resultListItem.length) return '';
  if (resultListItem.length === 1 || !targetPassageHanzi) {
    return resultListItem[0]?.transcript || '';
  }

  let bestTranscript = resultListItem[0]?.transcript || '';
  let bestScore = -Infinity;

  const targetChars = Array.from(targetPassageHanzi);
  const targetExactSet = new Set(targetChars);
  const targetPinyinSet = new Set();
  const targetFuzzySet = new Set();
  const targetAliasSet = new Set();

  for (const ch of targetChars) {
    for (const p of getTonelessReadings(ch)) targetPinyinSet.add(p);
    for (const f of getFuzzyReadings(ch)) targetFuzzySet.add(f);
    if (SPECIAL_EQUIV[ch]) {
      for (const alias of SPECIAL_EQUIV[ch]) targetAliasSet.add(alias);
    }
  }

  for (let k = 0; k < resultListItem.length; k += 1) {
    const raw = resultListItem[k]?.transcript || '';
    const hz = normalizeSpokenToHanzi(raw);
    if (!hz.length) continue;

    let score = 0;
    for (let i = 0; i < hz.length; i += 1) {
      const ch = hz[i];
      if (targetExactSet.has(ch)) {
        score += 3.0;
      } else if (targetAliasSet.has(ch)) {
        score += 2.6;
      } else {
        let exactPy = false;
        for (const p of getTonelessReadings(ch)) {
          if (targetPinyinSet.has(p)) {
            exactPy = true;
            break;
          }
        }
        if (exactPy) {
          score += 2.5;
        } else {
          let fuzzyPy = false;
          for (const f of getFuzzyReadings(ch)) {
            if (targetFuzzySet.has(f)) {
              fuzzyPy = true;
              break;
            }
          }
          score += fuzzyPy ? 2.0 : -1.2;
        }
      }
    }

    // Tiny tie-breaker favoring Chrome's earlier rank only when total match scores tie
    const totalScore = score - k * 0.1;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestTranscript = raw;
    }
  }

  return bestTranscript;
}

/**
 * Optimal semi-global prefix Dynamic Programming alignment between target passage and ASR transcript.
 * - Matches by exact Hanzi, identical Mandarin pinyin, OR close ASR acoustic equivalent
 *   (in/ing, en/eng, an/ang, z/zh, c/ch, s/sh, n/l/r, numerals, rare ethnic names).
 * - Handles hesitations, repetitions, and brief skips without knocking subsequent text out of sync.
 * - Leaves everything after the furthest matched character as unread (neutral).
 */
export function alignSpokenToTarget(targetText, spokenText) {
  const t = extractHanzi(targetText);
  const s = normalizeSpokenToHanzi(spokenText);
  const okSet = new Set();
  const errSet = new Set();

  const M = t.length;
  const N = s.length;
  if (!M || !N) {
    return { okSet, errSet, furthest: -1, total: M };
  }

  const SCORE_EXACT = 5;
  const SCORE_PINYIN = 4;
  const SCORE_FUZZY = 3;
  const PENALTY_SUB = -2;
  const PENALTY_SKIP_TARGET = -2;
  const PENALTY_EXTRA_SPOKEN = -1;

  const cols = N + 1;
  const dp = new Int32Array((M + 1) * cols);
  const bt = new Uint8Array((M + 1) * cols);

  for (let i = 1; i <= M; i += 1) {
    dp[i * cols] = i * PENALTY_SKIP_TARGET;
    bt[i * cols] = 2;
  }
  for (let j = 1; j <= N; j += 1) {
    dp[j] = j * PENALTY_EXTRA_SPOKEN;
    bt[j] = 3;
  }

  for (let i = 1; i <= M; i += 1) {
    const tChar = t[i - 1];
    const rowOff = i * cols;
    const prevRowOff = (i - 1) * cols;

    for (let j = 1; j <= N; j += 1) {
      const mLvl = matchCharLevel(tChar, s[j - 1]);
      const matchReward =
        mLvl === 3
          ? SCORE_EXACT
          : mLvl === 2
            ? SCORE_PINYIN
            : mLvl === 1
              ? SCORE_FUZZY
              : PENALTY_SUB;
      const diagScore = dp[prevRowOff + (j - 1)] + matchReward;
      const upScore = dp[prevRowOff + j] + PENALTY_SKIP_TARGET;
      const leftScore = dp[rowOff + (j - 1)] + PENALTY_EXTRA_SPOKEN;

      if (diagScore >= upScore && diagScore >= leftScore) {
        dp[rowOff + j] = diagScore;
        bt[rowOff + j] = 1;
      } else if (upScore >= leftScore) {
        dp[rowOff + j] = upScore;
        bt[rowOff + j] = 2;
      } else {
        dp[rowOff + j] = leftScore;
        bt[rowOff + j] = 3;
      }
    }
  }

  let bestI = 0;
  let bestScore = dp[N];
  for (let i = 1; i <= M; i += 1) {
    const sc = dp[i * cols + N];
    if (sc >= bestScore) {
      bestScore = sc;
      bestI = i;
    }
  }

  let ci = bestI;
  let cj = N;
  let furthestOk = -1;

  while (ci > 0 || cj > 0) {
    const code = bt[ci * cols + cj];
    if (code === 1 && ci > 0 && cj > 0) {
      const mLvl = matchCharLevel(t[ci - 1], s[cj - 1]);
      if (mLvl > 0) {
        okSet.add(ci - 1);
        if (ci - 1 > furthestOk) furthestOk = ci - 1;
      }
      ci -= 1;
      cj -= 1;
    } else if (code === 2 && ci > 0) {
      ci -= 1;
    } else if (cj > 0) {
      cj -= 1;
    } else {
      break;
    }
  }

  for (let i = 0; i < furthestOk; i += 1) {
    if (!okSet.has(i)) errSet.add(i);
  }

  return { okSet, errSet, furthest: furthestOk, total: M };
}
