/**
 * Honey Points (蜂蜜积分) & Weighted A+-F Daily Grading Engine
 *
 * Weighted Daily Homework Score (100% total):
 *  - Task 1 (认字听音关 · Selection): 15%
 *  - Task 2 (词义小测验 · Selection): 15%
 *  - Task 3 (趣味小游戏 · Selection): 15%
 *  - Task 4 (整字听写   · Spelling) : 30%  (2x each selection task)
 *  - Task 5 (限时朗读   · Reading)  : 25%
 *
 * Daily Honey Points (strictly once per day, requires all 5 tasks completed):
 *  - 100 (A+) : 10 base + 5 perfect bonus = 15 pts ($0.45/day -> ~$150–$164/yr)
 *  - 90–99 (A): 10 pts ($0.30/day -> ~$100–$109.50/yr)
 *  - 80–89 (B): 7 pts
 *  - 70–79 (C): 5 pts
 *  - 60–69 (D): 3 pts
 *  - < 60 (F) : 0 pts
 *  - Unfinished / No daily homework : 0 pts
 *
 * Exchange rate: 100 pts = $3.00 ($3 cash-out increments, 1 pt = $0.03).
 */

export const POINTS_PER_CASH_STEP = 100;
export const DOLLARS_PER_CASH_STEP = 3;
export const DOLLARS_PER_POINT = DOLLARS_PER_CASH_STEP / POINTS_PER_CASH_STEP; // 0.03
export const DEFAULT_PARENT_PIN = '1234';

export const TASK_WEIGHTS = {
  t1: 15,
  t2: 15,
  t3: 15,
  t4: 30,
  t5: 25,
};

export function pointsToDollars(pts) {
  return (Number(pts) || 0) * DOLLARS_PER_POINT;
}

export const GRADE_SCALE_ROWS = [
  { grade: 'A+', range: '100 分', base: 10, bonus: 5, total: 15, descZh: '满分超级棒（10+5奖励 · 约 $150+/年）', tone: 'gold' },
  { grade: 'A', range: '90–99 分', base: 10, bonus: 0, total: 10, descZh: '优秀（坚持一年约 $100+）', tone: 'green' },
  { grade: 'B', range: '80–89 分', base: 7, bonus: 0, total: 7, descZh: '良好（约 $0.21/天）', tone: 'teal' },
  { grade: 'C', range: '70–79 分', base: 5, bonus: 0, total: 5, descZh: '继续加油（约 $0.15/天）', tone: 'amber' },
  { grade: 'D', range: '60–69 分', base: 3, bonus: 0, total: 3, descZh: '及格（约 $0.09/天）', tone: 'orange' },
  { grade: 'F', range: '60 分以下 / 未完成', base: 0, bonus: 0, total: 0, descZh: '不计积分，换套新题再挑战', tone: 'red' },
];

export const DEFAULT_GIFTS = [
  {
    id: 'gift-movie',
    emoji: '🎬',
    title: '选一次家庭电影之夜',
    cost: 50,
    category: 'privilege',
    note: '家庭特权 · 选一部全家一起看的电影（约 5 天 A）',
  },
  {
    id: 'gift-dinner',
    emoji: '🍽️',
    title: '决定一次周末晚餐菜单',
    cost: 100,
    category: 'privilege',
    note: '家庭特权 · 在家点菜做主（约 10 天 A）',
  },
  {
    id: 'gift-3cash',
    emoji: '💵',
    title: '$3 零花钱 / 现金',
    cost: 100,
    usdValue: 3,
    category: 'cash',
    note: '$3.00 · 10 天 A 达成（100 积分 = $3）',
  },
  {
    id: 'gift-5boba',
    emoji: '🧋',
    title: '$5 奶茶 / 甜品基金',
    cost: 170,
    usdValue: 5,
    category: 'cash',
    note: '$5.00 · 约 17 天 A（3 周左右一杯奶茶！）',
  },
  {
    id: 'gift-5cash',
    emoji: '💵',
    title: '$5 零花钱 / 现金',
    cost: 170,
    usdValue: 5,
    category: 'cash',
    note: '$5.00 · 可直接领现金或存入心愿基金',
  },
  {
    id: 'gift-10dollar',
    emoji: '🎁',
    title: '$10 心愿零花钱 / 礼物基金',
    cost: 335,
    usdValue: 10,
    category: 'cash',
    note: '$10.00 · 约 1.5 个月达成，自由挑选心愿物品',
  },
  {
    id: 'gift-15fund',
    emoji: '📚',
    title: '$15 书店 / 游戏 / 购物基金',
    cost: 500,
    usdValue: 15,
    category: 'cash',
    note: '$15.00 · 500 积分正好兑换 $15（买书/礼卡）',
  },
  {
    id: 'gift-30fund',
    emoji: '💳',
    title: '$30 梦想大心愿基金',
    cost: 1000,
    usdValue: 30,
    category: 'cash',
    note: '$30.00 · 1,000 积分大目标（约 100 天 A）',
  },
];

function isUntouchedOldDefaultCatalog(gifts) {
  if (!Array.isArray(gifts)) return true;
  // v22 untouched default (6 items with 150-pt boba & 300-pt stationery)
  if (
    gifts.length === 6 &&
    gifts.some((g) => g.id === 'gift-boba' && g.cost === 150) &&
    gifts.some((g) => g.id === 'gift-stationery' && g.cost === 300)
  ) {
    return true;
  }
  // v23/v24 untouched default (7 items at 100 pts = $1 scale with 500-pt $5 cash & 1000-pt $10 gift)
  if (
    gifts.length === 7 &&
    gifts.some((g) => g.id === 'gift-5cash' && g.cost === 500) &&
    gifts.some((g) => g.id === 'gift-10dollar' && g.cost === 1000) &&
    gifts.some((g) => g.id === 'gift-20fund' && g.cost === 2000)
  ) {
    return true;
  }
  return false;
}

export function createDefaultRewardsState() {
  return {
    catalogVersion: 7,
    parentPin: DEFAULT_PARENT_PIN,
    pinnedGiftId: 'gift-10dollar',
    gifts: DEFAULT_GIFTS.map((g) => ({ ...g })),
    redemptions: [], // { id, giftId, title, emoji, cost, status: 'pending' | 'approved', requestedAt, approvedAt }
    manualAdjustments: [], // { id, delta, reason, createdAt }
  };
}

export function normalizeRewardsState(raw) {
  const def = createDefaultRewardsState();
  if (!raw || typeof raw !== 'object') return def;

  // Automatically upgrade untouched v22/v23/v24 default catalogs to the current catalog
  const shouldUpgrade =
    (!raw.catalogVersion || raw.catalogVersion < 4) && isUntouchedOldDefaultCatalog(raw.gifts);
  let gifts =
    shouldUpgrade || !Array.isArray(raw.gifts) || raw.gifts.length === 0
      ? def.gifts
      : raw.gifts;

  // Automatically lower untouched v26 weekend dinner card from 200 pts to 100 pts
  if ((!raw.catalogVersion || raw.catalogVersion < 5) && Array.isArray(gifts)) {
    gifts = gifts.map((g) =>
      g.id === 'gift-dinner' && g.cost === 200
        ? { ...g, cost: 100, note: '家庭特权 · 在家点菜做主（约 10 天 A）' }
        : g
    );
  }

  // Automatically remove untouched default extra free-time card in v28
  if ((!raw.catalogVersion || raw.catalogVersion < 6) && Array.isArray(gifts)) {
    const filtered = gifts.filter((g) => g.id !== 'gift-freetime');
    if (filtered.length > 0) gifts = filtered;
  }

  // Clean up confusing wording on movie night card in v29
  if ((!raw.catalogVersion || raw.catalogVersion < 7) && Array.isArray(gifts)) {
    gifts = gifts.map((g) =>
      g.id === 'gift-movie' && typeof g.note === 'string' && g.note.includes('不花钱')
        ? { ...g, note: '家庭特权 · 选一部全家一起看的电影（约 5 天 A）' }
        : g
    );
  }

  const nextPinned = raw.pinnedGiftId === 'gift-7boba' ? 'gift-5boba' : raw.pinnedGiftId;
  const pinnedValid = gifts.some((g) => g.id === nextPinned);

  return {
    catalogVersion: 7,
    parentPin: typeof raw.parentPin === 'string' && raw.parentPin.length >= 4 ? raw.parentPin : def.parentPin,
    pinnedGiftId: pinnedValid ? nextPinned : def.pinnedGiftId,
    gifts,
    redemptions: Array.isArray(raw.redemptions) ? raw.redemptions : [],
    manualAdjustments: Array.isArray(raw.manualAdjustments) ? raw.manualAdjustments : [],
  };
}

/**
 * Compute weighted Daily Homework score (0-100):
 *  - t1 (15%), t2 (15%), t3 (15%), t4 Spelling (30%), t5 Reading (25%).
 * When partially completed, normalizes over completed tasks' weights so live progress is always 0-100.
 */
export function computeWeightedDailyScore(scoresMap) {
  if (!scoresMap || typeof scoresMap !== 'object') return null;
  let weightedSum = 0;
  let weightTotal = 0;
  for (const [k, w] of Object.entries(TASK_WEIGHTS)) {
    const v = scoresMap[k];
    if (v !== null && v !== undefined && !Number.isNaN(Number(v))) {
      weightedSum += Number(v) * w;
      weightTotal += w;
    }
  }
  if (weightTotal === 0) return null;
  return Math.round(weightedSum / weightTotal);
}

/**
 * Map a Daily Homework weighted score (0-100) + completion flag to A+ / A / B / C / D / F and Honey Points.
 */
export function gradeDailyScore(avgScore, allFiveDone) {
  if (!allFiveDone || avgScore === null || avgScore === undefined || Number.isNaN(Number(avgScore))) {
    return {
      grade: '—',
      base: 0,
      bonus: 0,
      total: 0,
      tone: 'muted',
      labelZh: '未完成（0 积分）',
    };
  }
  const s = Math.round(Number(avgScore));
  if (s >= 100) {
    return {
      grade: 'A+',
      base: 10,
      bonus: 5,
      total: 15,
      tone: 'gold',
      labelZh: '满分 A+（10 + 5 额外奖励）',
    };
  }
  if (s >= 90) {
    return {
      grade: 'A',
      base: 10,
      bonus: 0,
      total: 10,
      tone: 'green',
      labelZh: '优秀 A',
    };
  }
  if (s >= 80) {
    return {
      grade: 'B',
      base: 7,
      bonus: 0,
      total: 7,
      tone: 'teal',
      labelZh: '良好 B',
    };
  }
  if (s >= 70) {
    return {
      grade: 'C',
      base: 5,
      bonus: 0,
      total: 5,
      tone: 'amber',
      labelZh: '加油 C',
    };
  }
  if (s >= 60) {
    return {
      grade: 'D',
      base: 3,
      bonus: 0,
      total: 3,
      tone: 'orange',
      labelZh: '及格 D',
    };
  }
  return {
    grade: 'F',
    base: 0,
    bonus: 0,
    total: 0,
    tone: 'red',
    labelZh: '需努力 F（0 积分）',
  };
}

/**
 * Count how many of t1..t5 have numeric scores on a daily record, and compute weighted score.
 */
export function inspectRecordScores(rec) {
  const keys = ['t1', 't2', 't3', 't4', 't5'];
  let doneCount = 0;
  for (const k of keys) {
    const v = rec?.scores?.[k];
    if (v !== null && v !== undefined && !Number.isNaN(Number(v))) {
      doneCount += 1;
    }
  }
  const allFiveDone = doneCount === 5;
  const avg = computeWeightedDailyScore(rec?.scores);
  return { doneCount, allFiveDone, avg };
}

/**
 * Compute authoritative Honey Points summary directly from dailyRecords + rewardsState.
 * Strictly capped at ONE award per calendar dateKey (highest completed 5/5 weighted score wins).
 */
export function computeRewardsSummary(dailyRecords, rewardsState) {
  const state = normalizeRewardsState(rewardsState);
  const byDate = new Map();

  for (const rec of dailyRecords || []) {
    if (!rec?.dateKey) continue;
    const { doneCount, allFiveDone, avg } = inspectRecordScores(rec);
    const existing = byDate.get(rec.dateKey);
    if (!existing) {
      byDate.set(rec.dateKey, {
        dateKey: rec.dateKey,
        allFiveDone,
        bestDoneCount: doneCount,
        bestAvg: allFiveDone ? avg : null,
        partialAvg: avg,
        savedAt: rec.savedAt || '',
      });
    } else {
      existing.bestDoneCount = Math.max(existing.bestDoneCount, doneCount);
      if (allFiveDone) {
        existing.allFiveDone = true;
        existing.bestAvg =
          existing.bestAvg === null ? avg : Math.max(existing.bestAvg, avg);
      }
    }
  }

  const dailyEntries = [];
  let dailyEarned = 0;
  let aDaysCount = 0;
  let perfectDaysCount = 0;

  for (const day of byDate.values()) {
    const graded = gradeDailyScore(day.bestAvg, day.allFiveDone);
    dailyEarned += graded.total;
    if (day.allFiveDone && day.bestAvg >= 90) aDaysCount += 1;
    if (day.allFiveDone && day.bestAvg >= 100) perfectDaysCount += 1;
    dailyEntries.push({
      id: `day-${day.dateKey}`,
      type: 'daily',
      dateKey: day.dateKey,
      allFiveDone: day.allFiveDone,
      doneCount: day.bestDoneCount,
      score: day.allFiveDone ? day.bestAvg : day.partialAvg,
      ...graded,
    });
  }

  dailyEntries.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const manualNet = state.manualAdjustments.reduce((sum, m) => sum + (Number(m.delta) || 0), 0);

  let approvedSpent = 0;
  let pendingSpent = 0;
  for (const r of state.redemptions) {
    const c = Number(r.cost) || 0;
    if (r.status === 'approved') approvedSpent += c;
    else if (r.status === 'pending') pendingSpent += c;
  }

  const totalEarned = dailyEarned + manualNet;
  const totalSpent = approvedSpent + pendingSpent;
  const balance = Math.max(0, totalEarned - totalSpent);
  const dollarEquivalent = pointsToDollars(balance).toFixed(2);
  const maxCashOutSteps = Math.floor(balance / POINTS_PER_CASH_STEP);
  const maxCashOutDollars = maxCashOutSteps * DOLLARS_PER_CASH_STEP;
  const pendingCount = state.redemptions.filter((r) => r.status === 'pending').length;

  const ledger = [
    ...dailyEntries.map((d) => ({
      id: d.id,
      type: 'daily',
      sortKey: `${d.dateKey}T23:59:59`,
      dateLabel: d.dateKey,
      title: d.allFiveDone
        ? `每日小作业 · 综合 ${d.score} 分（${d.grade}）`
        : `每日小作业 · 仅完成 ${d.doneCount}/5 项`,
      sub: d.labelZh,
      delta: d.total,
      grade: d.grade,
      tone: d.tone,
    })),
    ...state.manualAdjustments.map((m) => ({
      id: m.id,
      type: 'manual',
      sortKey: m.createdAt || '',
      dateLabel: (m.createdAt || '').slice(0, 10) || '家长调整',
      title: m.reason || (m.delta >= 0 ? '家长特别奖励' : '家长积分调整'),
      sub: '家长手动记录',
      delta: Number(m.delta) || 0,
      grade: m.delta >= 0 ? '★' : '−',
      tone: m.delta >= 0 ? 'gold' : 'red',
    })),
    ...state.redemptions.map((r) => ({
      id: r.id,
      type: 'redemption',
      sortKey: r.approvedAt || r.requestedAt || '',
      dateLabel: (r.approvedAt || r.requestedAt || '').slice(0, 10) || '兑换记录',
      title: `兑换：${r.emoji || '🎁'} ${r.title}`,
      sub: r.status === 'approved' ? '家长已确认发放' : '已申请，等待家长确认',
      delta: -(Number(r.cost) || 0),
      grade: r.status === 'approved' ? '✓' : '…',
      tone: r.status === 'approved' ? 'teal' : 'amber',
    })),
  ].sort((a, b) => (b.sortKey || '').localeCompare(a.sortKey || ''));

  return {
    balance,
    dollarEquivalent,
    maxCashOutSteps,
    maxCashOutDollars,
    dailyEarned,
    manualNet,
    totalEarned,
    approvedSpent,
    pendingSpent,
    pendingCount,
    aDaysCount,
    perfectDaysCount,
    completedDaysCount: dailyEntries.filter((d) => d.allFiveDone).length,
    dailyByDate: Object.fromEntries(dailyEntries.map((d) => [d.dateKey, d])),
    dailyEntries,
    ledger,
  };
}
