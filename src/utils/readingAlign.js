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

// Common spoken ASR substitutions that represent the same word/sound in textbook passages
const SPECIAL_EQUIV = {
  两: new Set(['二', '俩']),
  二: new Set(['两']),
  当: new Set(['铛', '咚', '叮', '噹']),
};

const pinyinCache = new Map();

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

// Returns: 2 = exact character match, 1 = same Mandarin pronunciation (homophone), 0 = mismatch
export function matchCharLevel(targetChar, spokenChar) {
  if (targetChar === spokenChar) return 2;
  if (SPECIAL_EQUIV[targetChar]?.has(spokenChar)) return 1;

  const tReadings = getTonelessReadings(targetChar);
  const sReadings = getTonelessReadings(spokenChar);
  for (const r of tReadings) {
    if (sReadings.has(r)) return 1;
  }
  return 0;
}

/**
 * Optimal semi-global prefix Dynamic Programming alignment between target passage and ASR transcript.
 * - Matches by exact Hanzi OR identical Mandarin pronunciation (pinyin), so Chrome ASR homophones
 *   (like 平坝/坪坝, 代族/傣族, 好奇的/好奇地, 2只猴子/两只猴子) are counted as GREEN (correct).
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

  // Scoring parameters
  const SCORE_EXACT = 4;
  const SCORE_PINYIN = 3;
  const PENALTY_SUB = -2;
  const PENALTY_SKIP_TARGET = -2; // Child skipped a target character
  const PENALTY_EXTRA_SPOKEN = -1; // Child repeated/hesitated or ASR inserted filler

  // Flat typed arrays for <2ms performance even on 400+ character passages
  const cols = N + 1;
  const dp = new Int32Array((M + 1) * cols);
  // Traceback codes: 1 = diag (match/sub), 2 = up (skip target), 3 = left (extra spoken)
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
      const diagScore =
        dp[prevRowOff + (j - 1)] +
        (mLvl === 2 ? SCORE_EXACT : mLvl === 1 ? SCORE_PINYIN : PENALTY_SUB);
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

  // Semi-global prefix: find best target prefix length i in [0..M] after consuming all N spoken chars
  let bestI = 0;
  let bestScore = dp[N];
  for (let i = 1; i <= M; i += 1) {
    const sc = dp[i * cols + N];
    if (sc >= bestScore) {
      bestScore = sc;
      bestI = i;
    }
  }

  // Backtrack from (bestI, N)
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

  // Only mark unmatched characters strictly BEFORE the furthest confirmed match as RED
  // so trailing mid-sentence interim speech doesn't prematurely flash red.
  for (let i = 0; i < furthestOk; i += 1) {
    if (!okSet.has(i)) errSet.add(i);
  }

  return { okSet, errSet, furthest: furthestOk, total: M };
}
