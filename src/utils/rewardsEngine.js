/**
 * Honey Points (蜂蜜积分) & A-F Daily Grading Engine
 *
 * Scoring rules (strictly once per day, requires all 5 Daily Homework tasks completed):
 *  - 100 avg (A+) : 10 base + 5 perfect bonus = 15 pts
 *  - 90–99 (A)    : 10 pts
 *  - 80–89 (B)    : 7 pts
 *  - 70–79 (C)    : 5 pts
 *  - 60–69 (D)    : 3 pts
 *  - < 60 (F)     : 0 pts
 *  - Unfinished / No daily homework : 0 pts
 *
 * Reference exchange rate: 100 pts = $1 (1,000 pts = $10).
 */

export const POINTS_PER_DOLLAR = 100;
export const DEFAULT_PARENT_PIN = '1234';

export const GRADE_SCALE_ROWS = [
  { grade: 'A+', range: '100 分', base: 10, bonus: 5, total: 15, descZh: '满分超级棒（10分 + 5分奖励）', tone: 'gold' },
  { grade: 'A', range: '90–99 分', base: 10, bonus: 0, total: 10, descZh: '优秀（365天A = $36.50）', tone: 'green' },
  { grade: 'B', range: '80–89 分', base: 7, bonus: 0, total: 7, descZh: '良好', tone: 'teal' },
  { grade: 'C', range: '70–79 分', base: 5, bonus: 0, total: 5, descZh: '继续加油', tone: 'amber' },
  { grade: 'D', range: '60–69 分', base: 3, bonus: 0, total: 3, descZh: '及格', tone: 'orange' },
  { grade: 'F', range: '60 分以下 / 未完成', base: 0, bonus: 0, total: 0, descZh: '不计积分，加油重练', tone: 'red' },
];

export const DEFAULT_GIFTS = [
  {
    id: 'gift-movie',
    emoji: '🎬',
    title: '选一次家庭电影之夜',
    cost: 50,
    category: 'privilege',
    note: '家庭特权 · 约 5 天 A（不花钱的小奖励）',
  },
  {
    id: 'gift-freetime',
    emoji: '🎮',
    title: '额外 30 分钟自由 / 娱乐时间',
    cost: 100,
    category: 'privilege',
    note: '家庭特权 · 约 10 天 A（周末适用）',
  },
  {
    id: 'gift-dinner',
    emoji: '🍽️',
    title: '决定一次周末晚餐菜单',
    cost: 200,
    category: 'privilege',
    note: '家庭特权 · 当一次家庭小主厨/点菜官',
  },
  {
    id: 'gift-5cash',
    emoji: '💵',
    title: '$5 零花钱 / 现金',
    cost: 500,
    category: 'cash',
    note: '实打实 $5.00 · 可直接领现金或存入心愿基金',
  },
  {
    id: 'gift-5boba',
    emoji: '🧋',
    title: '$5 奶茶 / 甜品基金',
    cost: 500,
    category: 'cash',
    note: '$5.00 · 500 积分即可兑换一杯喜欢的奶茶或甜品',
  },
  {
    id: 'gift-10dollar',
    emoji: '🎁',
    title: '$10 心愿零花钱 / 礼物基金',
    cost: 1000,
    category: 'cash',
    note: '$10.00 · 100 天 A 达成，自由挑选心愿物品',
  },
  {
    id: 'gift-20fund',
    emoji: '💳',
    title: '$20 书店 / 游戏 / 购物基金',
    cost: 2000,
    category: 'cash',
    note: '$20.00 · 大目标攒钱基金（书、礼卡、心愿单）',
  },
];

function isLegacyV22DefaultCatalog(gifts) {
  if (!Array.isArray(gifts) || gifts.length !== 6) return false;
  const boba = gifts.find((g) => g.id === 'gift-boba');
  const stationery = gifts.find((g) => g.id === 'gift-stationery');
  return Boolean(boba && boba.cost === 150 && stationery && stationery.cost === 300);
}

export function createDefaultRewardsState() {
  return {
    catalogVersion: 3,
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

  // Automatically upgrade untouched v22 defaults (stickers / $1.50 boba) to current defaults
  const shouldUpgradeV22 =
    (!raw.catalogVersion || raw.catalogVersion < 2) && isLegacyV22DefaultCatalog(raw.gifts);
  let gifts =
    shouldUpgradeV22 || !Array.isArray(raw.gifts) || raw.gifts.length === 0
      ? def.gifts
      : raw.gifts;

  // Automatically upgrade untouched v23 $7 boba card to $5 boba (500 pts)
  if ((!raw.catalogVersion || raw.catalogVersion < 3) && Array.isArray(gifts)) {
    gifts = gifts.map((g) =>
      g.id === 'gift-7boba' && g.cost === 700
        ? {
            id: 'gift-5boba',
            emoji: '🧋',
            title: '$5 奶茶 / 甜品基金',
            cost: 500,
            category: 'cash',
            note: '$5.00 · 500 积分即可兑换一杯喜欢的奶茶或甜品',
          }
        : g
    );
  }

  const nextPinned = raw.pinnedGiftId === 'gift-7boba' ? 'gift-5boba' : raw.pinnedGiftId;
  const pinnedValid = gifts.some((g) => g.id === nextPinned);

  return {
    catalogVersion: 3,
    parentPin: typeof raw.parentPin === 'string' && raw.parentPin.length >= 4 ? raw.parentPin : def.parentPin,
    pinnedGiftId: pinnedValid ? nextPinned : def.pinnedGiftId,
    gifts,
    redemptions: Array.isArray(raw.redemptions) ? raw.redemptions : [],
    manualAdjustments: Array.isArray(raw.manualAdjustments) ? raw.manualAdjustments : [],
  };
}

/**
 * Map a Daily Homework average score (0-100) + completion flag to A+ / A / B / C / D / F and Honey Points.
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
 * Count how many of t1..t5 have numeric scores on a daily record, and compute true average.
 */
export function inspectRecordScores(rec) {
  const keys = ['t1', 't2', 't3', 't4', 't5'];
  const vals = keys
    .map((k) => rec?.scores?.[k])
    .filter((v) => v !== null && v !== undefined && !Number.isNaN(Number(v)))
    .map(Number);
  const doneCount = vals.length;
  const allFiveDone = doneCount === 5;
  const avg =
    doneCount > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / doneCount) : null;
  return { doneCount, allFiveDone, avg };
}

/**
 * Compute authoritative Honey Points summary directly from dailyRecords + rewardsState.
 * Strictly capped at ONE award per calendar dateKey (highest completed 5/5 score wins).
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

  // Pending + approved redemptions both deduct from available spendable balance so she can't double-spend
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
  const dollarEquivalent = (balance / POINTS_PER_DOLLAR).toFixed(2);
  const pendingCount = state.redemptions.filter((r) => r.status === 'pending').length;

  // Build unified ledger sorted newest first
  const ledger = [
    ...dailyEntries.map((d) => ({
      id: d.id,
      type: 'daily',
      sortKey: `${d.dateKey}T23:59:59`,
      dateLabel: d.dateKey,
      title: d.allFiveDone
        ? `每日小作业 · 均分 ${d.score} 分（${d.grade}）`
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
      title: `兑换礼物：${r.emoji || '🎁'} ${r.title}`,
      sub: r.status === 'approved' ? '家长已确认发放' : '已申请，等待家长确认',
      delta: -(Number(r.cost) || 0),
      grade: r.status === 'approved' ? '✓' : '…',
      tone: r.status === 'approved' ? 'teal' : 'amber',
    })),
  ].sort((a, b) => (b.sortKey || '').localeCompare(a.sortKey || ''));

  return {
    balance,
    dollarEquivalent,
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
