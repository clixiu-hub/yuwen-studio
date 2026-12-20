import { useState, useMemo } from 'react';
import {
  Gift,
  Sparkles,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Star,
  CalendarCheck,
  Award,
  KeyRound,
  History,
} from 'lucide-react';
import {
  GRADE_SCALE_ROWS,
  POINTS_PER_CASH_STEP,
  DOLLARS_PER_CASH_STEP,
  pointsToDollars,
  computeRewardsSummary,
  normalizeRewardsState,
} from '../utils/rewardsEngine';

export default function RewardsShop({
  dailyRecords,
  rewardsState,
  onUpdateRewards,
  onOpenDaily,
  showEnglish,
}) {
  const state = useMemo(() => normalizeRewardsState(rewardsState), [rewardsState]);
  const summary = useMemo(
    () => computeRewardsSummary(dailyRecords, state),
    [dailyRecords, state]
  );

  const [activeTab, setActiveTab] = useState('shop'); // 'shop' | 'ledger' | 'parent'
  const [toast, setToast] = useState('');

  // Parent PIN lock state (never persisted as unlocked across refreshes)
  const [parentUnlocked, setParentUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Parent add-gift form
  const [newGiftEmoji, setNewGiftEmoji] = useState('🎁');
  const [newGiftTitle, setNewGiftTitle] = useState('');
  const [newGiftCost, setNewGiftCost] = useState('170');
  const [newGiftNote, setNewGiftNote] = useState('');

  // Parent manual bonus form
  const [bonusDelta, setBonusDelta] = useState('10');
  const [bonusReason, setBonusReason] = useState('');

  // Custom dollar cash-out in strict $3 increments (100 pts = $3.00)
  const [cashOutSteps, setCashOutSteps] = useState(1); // 1 step = $3 = 100 pts
  const [customCashNote, setCustomCashNote] = useState('');

  // Parent change-PIN form
  const [nextPinInput, setNextPinInput] = useState('');

  const showTempToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  const pinnedGift =
    state.gifts.find((g) => g.id === state.pinnedGiftId) || state.gifts[0] || null;

  const pinnedPct = pinnedGift
    ? Math.min(100, Math.round((summary.balance / Math.max(1, pinnedGift.cost)) * 100))
    : 0;
  const pinnedNeed = pinnedGift ? Math.max(0, pinnedGift.cost - summary.balance) : 0;
  const pinnedADays = Math.ceil(pinnedNeed / 10);

  const pendingRedemptions = state.redemptions.filter((r) => r.status === 'pending');
  const approvedRedemptions = state.redemptions.filter((r) => r.status === 'approved');

  const handlePinGift = (giftId) => {
    onUpdateRewards((prev) => ({
      ...normalizeRewardsState(prev),
      pinnedGiftId: giftId,
    }));
    showTempToast('✓ 已更新心愿目标！');
  };

  const handleRequestRedeem = (gift) => {
    if (summary.balance < gift.cost) return;
    const req = {
      id: `red-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      giftId: gift.id,
      title: gift.title,
      emoji: gift.emoji || '🎁',
      cost: gift.cost,
      status: 'pending',
      requestedAt: new Date().toISOString(),
      approvedAt: null,
    };
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      return {
        ...curr,
        redemptions: [req, ...curr.redemptions],
      };
    });
    showTempToast(`🎉 已提交「${gift.title}」兑换申请！快请爸爸/妈妈在家长管理里确认吧！`);
  };

  const cleanSteps = Math.max(1, Math.round(Number(cashOutSteps) || 1));
  const customCashUsd = cleanSteps * DOLLARS_PER_CASH_STEP;
  const customCashPts = cleanSteps * POINTS_PER_CASH_STEP;
  const canCustomCashOut = customCashPts <= summary.balance;

  const handleRequestCustomCashOut = (e) => {
    e.preventDefault();
    if (!canCustomCashOut) return;
    const usdLabel = `$${customCashUsd}`;
    const note = customCashNote.trim();
    const title = note ? `${usdLabel} 零花钱提现（${note}）` : `${usdLabel} 零花钱现金提现`;
    const req = {
      id: `red-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      giftId: 'custom-cash',
      title,
      emoji: '💵',
      cost: customCashPts,
      status: 'pending',
      requestedAt: new Date().toISOString(),
      approvedAt: null,
    };
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      return {
        ...curr,
        redemptions: [req, ...curr.redemptions],
      };
    });
    setCustomCashNote('');
    setCashOutSteps(1);
    showTempToast(`💵 已提交 ${usdLabel}（${customCashPts} 积分）零花钱提现申请，请爸爸/妈妈确认！`);
  };

  const handleUnlockParent = (e) => {
    e.preventDefault();
    if (pinInput.trim() === state.parentPin) {
      setParentUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('密码不正确，请再试一次（初始默认密码为 1234）');
    }
  };

  const handleApproveRedemption = (redId) => {
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      return {
        ...curr,
        redemptions: curr.redemptions.map((r) =>
          r.id === redId
            ? { ...r, status: 'approved', approvedAt: new Date().toISOString() }
            : r
        ),
      };
    });
    showTempToast('✓ 已确认兑换！礼物发放记录已保存。');
  };

  const handleCancelRedemption = (redId) => {
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      return {
        ...curr,
        redemptions: curr.redemptions.filter((r) => r.id !== redId),
      };
    });
    showTempToast('已取消该兑换申请，积分已退回余额。');
  };

  const handleAddGift = (e) => {
    e.preventDefault();
    const title = newGiftTitle.trim();
    const cost = Math.max(10, Math.round(Number(newGiftCost) || 0));
    if (!title) return;
    const gift = {
      id: `gift-${Date.now()}`,
      emoji: (newGiftEmoji || '🎁').trim().slice(0, 4),
      title,
      cost,
      category: 'cash',
      note:
        newGiftNote.trim() ||
        `约 $${pointsToDollars(cost).toFixed(2)} 价值 · 约 ${Math.ceil(cost / 10)} 天 A`,
    };
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      return {
        ...curr,
        gifts: [...curr.gifts, gift],
      };
    });
    setNewGiftTitle('');
    setNewGiftNote('');
    showTempToast(`✓ 已添加新礼物「${gift.title}」(${gift.cost} 积分)`);
  };

  const handleDeleteGift = (giftId) => {
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      const nextGifts = curr.gifts.filter((g) => g.id !== giftId);
      if (nextGifts.length === 0) return curr;
      return {
        ...curr,
        gifts: nextGifts,
        pinnedGiftId: curr.pinnedGiftId === giftId ? nextGifts[0].id : curr.pinnedGiftId,
      };
    });
    showTempToast('已移除该礼物选项。');
  };

  const handleUpdateGiftCost = (giftId, nextCostStr) => {
    const val = Math.max(10, Math.round(Number(nextCostStr) || 10));
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      return {
        ...curr,
        gifts: curr.gifts.map((g) => (g.id === giftId ? { ...g, cost: val } : g)),
      };
    });
  };

  const handleAddManualBonus = (e) => {
    e.preventDefault();
    const delta = Math.round(Number(bonusDelta) || 0);
    if (delta === 0) return;
    const entry = {
      id: `adj-${Date.now()}`,
      delta,
      reason: bonusReason.trim() || (delta > 0 ? '家长特别奖励' : '家长积分扣减'),
      createdAt: new Date().toISOString(),
    };
    onUpdateRewards((prev) => {
      const curr = normalizeRewardsState(prev);
      return {
        ...curr,
        manualAdjustments: [entry, ...curr.manualAdjustments],
      };
    });
    setBonusReason('');
    showTempToast(delta > 0 ? `✓ 已发放家长奖励 +${delta} 积分！` : `已记录积分调整 ${delta} 积分。`);
  };

  const handleChangePin = (e) => {
    e.preventDefault();
    const clean = nextPinInput.trim();
    if (!/^\d{4,6}$/.test(clean)) {
      showTempToast('请输入 4–6 位数字作为新密码。');
      return;
    }
    onUpdateRewards((prev) => ({
      ...normalizeRewardsState(prev),
      parentPin: clean,
    }));
    setNextPinInput('');
    showTempToast('✓ 家长密码已更新！');
  };

  return (
    <div className="rewards-shell">
      {/* Warm Honey Hero Banner */}
      <section className="rewards-hero-card">
        <div className="rewards-hero-top">
          <div>
            <div className="rewards-kicker">
              <span>🍯 小蜜蜂蜂蜜积分</span>
              {showEnglish && <span>· Honey Points & Reward Shop</span>}
            </div>
            <h1 className="rewards-title">
              当前余额：
              <span className="rewards-balance-num" id="rewards-balance-value">
                {summary.balance}
              </span>
              <span className="rewards-balance-unit">积分</span>
              <span className="rewards-balance-usd-pill" id="rewards-balance-usd">
                = ${summary.dollarEquivalent} 零花钱
              </span>
            </h1>
            <p className="rewards-subtitle">
              100 积分 = $3.00（每次按 $3 递增提现）· 每日小作业全部 5 项完成后按加权分 A–F 评级：A = 10 分（$0.30/天，全年约 $100+），满分 A+ = 15 分（$0.45/天，全年约 $150+）
            </p>
          </div>
          <div className="rewards-hero-cta">
            <button className="btn-primary" onClick={onOpenDaily} id="rewards-go-daily-btn">
              <CalendarCheck size={16} /> 去写今日作业赚积分
            </button>
          </div>
        </div>

        {/* Summary Stats Row */}
        <div className="rewards-stats-row">
          <div className="rewards-stat-pill">
            <span className="rewards-stat-label">累计赚取</span>
            <strong className="rewards-stat-val">+{summary.totalEarned} 分</strong>
          </div>
          <div className="rewards-stat-pill">
            <span className="rewards-stat-label">完成作业天数</span>
            <strong className="rewards-stat-val">{summary.completedDaysCount} 天</strong>
          </div>
          <div className="rewards-stat-pill">
            <span className="rewards-stat-label">优秀 A / 满分 A+</span>
            <strong className="rewards-stat-val">
              {summary.aDaysCount} 次 / {summary.perfectDaysCount} 次
            </strong>
          </div>
          <div className="rewards-stat-pill">
            <span className="rewards-stat-label">已兑换礼物</span>
            <strong className="rewards-stat-val">{approvedRedemptions.length} 件</strong>
          </div>
        </div>

        {/* Pinned Dream Goal Progress Bar */}
        {pinnedGift && (
          <div className="rewards-goal-box" id="rewards-pinned-goal">
            <div className="rewards-goal-head">
              <div className="rewards-goal-title">
                <Star size={16} color="var(--brand-amber)" fill="var(--brand-amber)" />
                <span>
                  当前心愿目标：<strong>{pinnedGift.emoji} {pinnedGift.title}</strong>（{pinnedGift.cost} 积分）
                </span>
              </div>
              <div className="rewards-goal-status">
                {pinnedNeed === 0 ? (
                  <span className="rewards-ready-tag">🎉 积分已够，可以兑换啦！</span>
                ) : (
                  <span>
                    还差 <strong>{pinnedNeed}</strong> 分（约 {pinnedADays} 天 A）
                  </span>
                )}
              </div>
            </div>
            <div className="rewards-progress-track">
              <div
                className="rewards-progress-fill"
                style={{ width: `${pinnedPct}%` }}
              />
            </div>
            <div className="rewards-goal-foot">
              <span>进度 {pinnedPct}%</span>
              <span>
                {summary.balance} / {pinnedGift.cost} 积分
              </span>
            </div>
          </div>
        )}
      </section>

      {toast && (
        <div className="status-toast success" id="rewards-toast" style={{ marginBottom: 16 }}>
          {toast}
        </div>
      )}

      {/* Navigation Sub-tabs */}
      <div className="rewards-tabs">
        <button
          id="rewards-tab-shop"
          className={`rewards-tab-btn ${activeTab === 'shop' ? 'active' : ''}`}
          onClick={() => setActiveTab('shop')}
        >
          <Gift size={15} /> 礼物兑换屋
          {pendingRedemptions.length > 0 && (
            <span className="rewards-mini-badge">{pendingRedemptions.length}</span>
          )}
        </button>
        <button
          id="rewards-tab-ledger"
          className={`rewards-tab-btn ${activeTab === 'ledger' ? 'active' : ''}`}
          onClick={() => setActiveTab('ledger')}
        >
          <History size={15} /> 积分规则与明细
        </button>
        <button
          id="rewards-tab-parent"
          className={`rewards-tab-btn ${activeTab === 'parent' ? 'active' : ''}`}
          onClick={() => setActiveTab('parent')}
        >
          {parentUnlocked ? <Unlock size={15} /> : <Lock size={15} />} 家长管理
          {pendingRedemptions.length > 0 && (
            <span className="rewards-mini-badge alert">{pendingRedemptions.length} 待审</span>
          )}
        </button>
      </div>

      {/* TAB 1: REWARD SHOP */}
      {activeTab === 'shop' && (
        <div className="rewards-panel">
          {pendingRedemptions.length > 0 && (
            <div className="rewards-pending-banner">
              <div className="rewards-pending-title">
                <Sparkles size={16} color="var(--brand-amber)" />
                <strong>等待家长确认的兑换申请（{pendingRedemptions.length} 件）：</strong>
              </div>
              <div className="rewards-pending-list">
                {pendingRedemptions.map((r) => (
                  <div key={r.id} className="rewards-pending-chip">
                    <span>
                      {r.emoji} {r.title}（-{r.cost} 积分）
                    </span>
                    <button
                      className="btn-secondary"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => setActiveTab('parent')}
                    >
                      请家长确认 →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Custom Cash-Out Mini Bank Card ($3 increments: 100 pts = $3) */}
          <form className="rewards-cashout-card" onSubmit={handleRequestCustomCashOut}>
            <div className="rewards-cashout-head">
              <div>
                <h3 className="rewards-section-h2" style={{ marginBottom: 2 }}>
                  💵 按 $3 递增提现零花钱（100 积分 = $3）
                </h3>
                <p className="rewards-section-desc" style={{ marginBottom: 0 }}>
                  每满 100 积分即可提现 $3（$3 / $6 / $9 / $12…），直接存进自己的零花钱罐或用来贴补买喜欢的东西。
                </p>
              </div>
              {summary.maxCashOutSteps >= 1 && (
                <button
                  type="button"
                  id="custom-cashout-max-btn"
                  className="pill-toggle"
                  onClick={() => setCashOutSteps(summary.maxCashOutSteps)}
                >
                  最大可提 (${summary.maxCashOutDollars})
                </button>
              )}
            </div>
            <div className="rewards-quick-chips" style={{ marginTop: 10, marginBottom: 8 }}>
              {[1, 2, 3, 5].map((st) => {
                const usd = st * DOLLARS_PER_CASH_STEP;
                const pts = st * POINTS_PER_CASH_STEP;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`pill-toggle ${cleanSteps === st ? 'active' : ''}`}
                    onClick={() => setCashOutSteps(st)}
                  >
                    ${usd}（{pts} 分）
                  </button>
                );
              })}
            </div>
            <div className="rewards-form-row">
              <div className="rewards-stepper-wrap">
                <button
                  type="button"
                  id="custom-cashout-dec"
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: 13 }}
                  disabled={cleanSteps <= 1}
                  onClick={() => setCashOutSteps((s) => Math.max(1, s - 1))}
                >
                  − $3
                </button>
                <span className="rewards-stepper-val" id="custom-cashout-usd-display">
                  ${customCashUsd}
                </span>
                <button
                  type="button"
                  id="custom-cashout-inc"
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: 13 }}
                  onClick={() => setCashOutSteps((s) => s + 1)}
                >
                  + $3
                </button>
              </div>
              <span className="rewards-cashout-pts-hint">
                = <strong>{customCashPts}</strong> 积分
              </span>
              <input
                id="custom-cashout-note"
                type="text"
                className="rewards-input"
                style={{ flex: 1, minWidth: 160 }}
                value={customCashNote}
                onChange={(e) => setCustomCashNote(e.target.value)}
                placeholder="用途备注（可选，如：存入零花钱罐 / 买书）"
              />
              <button
                id="custom-cashout-submit"
                type="submit"
                className={canCustomCashOut ? 'btn-primary' : 'btn-secondary'}
                disabled={!canCustomCashOut}
              >
                {canCustomCashOut ? `💵 申请提现 $${customCashUsd}` : `还差 ${customCashPts - summary.balance} 分`}
              </button>
            </div>
          </form>

          <div className="rewards-gift-grid">
            {state.gifts.map((gift) => {
              const canAfford = summary.balance >= gift.cost;
              const isPinned = pinnedGift?.id === gift.id;
              const isPrivilege = gift.category === 'privilege';
              const pct = Math.min(100, Math.round((summary.balance / Math.max(1, gift.cost)) * 100));
              const diff = Math.max(0, gift.cost - summary.balance);
              const usdText =
                gift.usdValue !== undefined
                  ? `$${Number(gift.usdValue).toFixed(2)}`
                  : `$${pointsToDollars(gift.cost).toFixed(2)}`;

              return (
                <div
                  key={gift.id}
                  className={`rewards-gift-card ${isPinned ? 'pinned' : ''} ${canAfford ? 'affordable' : ''}`}
                >
                  <div className="rewards-gift-top">
                    <span className="rewards-gift-emoji" aria-hidden="true">
                      {gift.emoji}
                    </span>
                    <button
                      className={`rewards-pin-btn ${isPinned ? 'active' : ''}`}
                      onClick={() => handlePinGift(gift.id)}
                      title="设为顶部心愿目标"
                    >
                      <Star
                        size={13}
                        fill={isPinned ? 'var(--brand-amber)' : 'none'}
                        color={isPinned ? 'var(--brand-amber)' : 'currentColor'}
                      />
                      {isPinned ? '心愿目标' : '设为心愿'}
                    </button>
                  </div>

                  <h3 className="rewards-gift-title">{gift.title}</h3>
                  <div className="rewards-gift-note">{gift.note}</div>

                  <div className="rewards-gift-cost-row">
                    <span className="rewards-gift-cost">🍯 {gift.cost} 积分</span>
                    <span className={`rewards-gift-usd ${isPrivilege ? 'privilege' : 'cash'}`}>
                      {isPrivilege ? '家庭特权' : `${usdText} 现金/基金`}
                    </span>
                  </div>

                  <div className="rewards-progress-track small">
                    <div className="rewards-progress-fill" style={{ width: `${pct}%` }} />
                  </div>

                  <button
                    className={canAfford ? 'btn-primary' : 'btn-secondary'}
                    style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
                    disabled={!canAfford}
                    onClick={() => handleRequestRedeem(gift)}
                  >
                    {canAfford ? '🎁 申请兑换' : `还差 ${diff} 积分 (${pct}%)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: RULES & LEDGER */}
      {activeTab === 'ledger' && (
        <div className="rewards-panel">
          <div className="rewards-rules-card">
            <h2 className="rewards-section-h2">
              <Award size={18} color="var(--brand-green)" /> 每日作业加权评分 & A–F 积分规则
            </h2>
            <p className="rewards-section-desc">
              每天完整做完<strong>每日小作业全部 5 项</strong>后，按加权综合分评级发放蜂蜜积分（<strong>100 积分 = $3</strong>）；
              <strong>同一天只计最高一次成绩</strong>（点「换一套新题」提分会自动补差额，不会重复刷分）。未完成作业或 60 分以下记 0 分。
            </p>
            <div className="rewards-weight-strip">
              <span className="rewards-weight-chip highlight">✍️ 整字听写 <strong>30%</strong></span>
              <span className="rewards-weight-chip highlight">🎙️ 限时朗读 <strong>25%</strong></span>
              <span className="rewards-weight-chip">🔤 认字听音 <strong>15%</strong></span>
              <span className="rewards-weight-chip">📖 词义小测 <strong>15%</strong></span>
              <span className="rewards-weight-chip">🎮 趣味闯关 <strong>15%</strong></span>
            </div>
            <div className="rewards-grade-grid">
              {GRADE_SCALE_ROWS.map((row) => (
                <div key={row.grade} className={`rewards-grade-tile tone-${row.tone}`}>
                  <div className="rewards-grade-letter">{row.grade}</div>
                  <div className="rewards-grade-range">{row.range}</div>
                  <div className="rewards-grade-pts">
                    {row.total > 0 ? `+${row.total} 积分` : '0 积分'}
                  </div>
                  <div className="rewards-grade-desc">{row.descZh}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rewards-ledger-card">
            <h2 className="rewards-section-h2">
              <History size={18} color="var(--brand-amber)" /> 积分收支明细（共 {summary.ledger.length} 条）
            </h2>
            {summary.ledger.length === 0 ? (
              <div className="rewards-empty">
                还没有积分记录哦！完成今天的「每日小作业」5 项任务后，这里就会自动记录你的第一笔蜂蜜积分。
              </div>
            ) : (
              <div className="rewards-ledger-list">
                {summary.ledger.map((item) => (
                  <div key={item.id} className="rewards-ledger-row">
                    <div className={`rewards-ledger-badge tone-${item.tone}`}>
                      {item.grade}
                    </div>
                    <div className="rewards-ledger-main">
                      <div className="rewards-ledger-title">{item.title}</div>
                      <div className="rewards-ledger-sub">
                        {item.dateLabel} · {item.sub}
                      </div>
                    </div>
                    <div
                      className={`rewards-ledger-delta ${
                        item.delta > 0 ? 'plus' : item.delta < 0 ? 'minus' : 'zero'
                      }`}
                    >
                      {item.delta > 0 ? `+${item.delta}` : item.delta} 分
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PARENT CONTROLS */}
      {activeTab === 'parent' && (
        <div className="rewards-panel">
          {!parentUnlocked ? (
            <form className="rewards-pin-card" onSubmit={handleUnlockParent}>
              <KeyRound size={28} color="var(--brand-green)" />
              <h2 className="rewards-section-h2" style={{ justifyContent: 'center' }}>
                家长管理模式
              </h2>
              <p className="rewards-section-desc" style={{ textAlign: 'center', maxWidth: 420 }}>
                输入家长密码以确认礼物兑换、编辑礼物清单或发放额外奖励。
                <br />
                <span style={{ opacity: 0.78 }}>初始默认密码：<strong>1234</strong>（解锁后可随时修改）</span>
              </p>
              <div className="rewards-pin-row">
                <input
                  id="parent-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="输入 4 位密码"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  className="rewards-input"
                  style={{ width: 160, textAlign: 'center', letterSpacing: '0.25em', fontSize: 18 }}
                />
                <button id="parent-pin-unlock-btn" type="submit" className="btn-primary">
                  <Unlock size={15} /> 解锁
                </button>
              </div>
              {pinError && <div className="rewards-pin-error">{pinError}</div>}
            </form>
          ) : (
            <div className="rewards-parent-grid">
              <div className="rewards-parent-topbar">
                <span>🔓 家长模式已解锁（刷新页面后会自动重新锁定）</span>
                <button
                  className="btn-secondary"
                  style={{ padding: '5px 12px', fontSize: 12.5 }}
                  onClick={() => setParentUnlocked(false)}
                >
                  <Lock size={13} /> 立即锁定
                </button>
              </div>

              {/* 1. Pending Redemptions Approval */}
              <div className="rewards-parent-card">
                <h3 className="rewards-section-h2">
                  🎁 待确认的兑换申请（{pendingRedemptions.length}）
                </h3>
                {pendingRedemptions.length === 0 ? (
                  <div className="rewards-empty small">暂无待确认的兑换申请。</div>
                ) : (
                  <div className="rewards-approve-list">
                    {pendingRedemptions.map((r) => (
                      <div key={r.id} className="rewards-approve-row">
                        <div>
                          <strong>
                            {r.emoji} {r.title}
                          </strong>
                          <div className="rewards-ledger-sub">
                            消耗 {r.cost} 积分 · 申请时间 {(r.requestedAt || '').slice(0, 10)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            className="btn-primary"
                            style={{ padding: '6px 12px', fontSize: 12.5 }}
                            onClick={() => handleApproveRedemption(r.id)}
                          >
                            <CheckCircle2 size={14} /> 确认发放
                          </button>
                          <button
                            className="btn-secondary"
                            style={{ padding: '6px 12px', fontSize: 12.5 }}
                            onClick={() => handleCancelRedemption(r.id)}
                          >
                            <XCircle size={14} /> 取消退分
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Manual Bonus / Adjustment */}
              <form className="rewards-parent-card" onSubmit={handleAddManualBonus}>
                <h3 className="rewards-section-h2">⭐ 家长手动加分 / 调整</h3>
                <p className="rewards-section-desc">
                  例如课外读完一本中文书、主动背诵古诗，可随时发放额外奖励积分。
                </p>
                <div className="rewards-quick-chips">
                  {[5, 10, 20, 50, -5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`pill-toggle ${Number(bonusDelta) === n ? 'active' : ''}`}
                      onClick={() => setBonusDelta(String(n))}
                    >
                      {n > 0 ? `+${n}` : n} 分
                    </button>
                  ))}
                </div>
                <div className="rewards-form-row">
                  <input
                    id="parent-bonus-delta"
                    type="number"
                    className="rewards-input"
                    style={{ width: 95 }}
                    value={bonusDelta}
                    onChange={(e) => setBonusDelta(e.target.value)}
                    placeholder="分值"
                  />
                  <input
                    id="parent-bonus-reason"
                    type="text"
                    className="rewards-input"
                    style={{ flex: 1 }}
                    value={bonusReason}
                    onChange={(e) => setBonusReason(e.target.value)}
                    placeholder="原因（如：读完一本中文绘本）"
                  />
                  <button id="parent-bonus-submit" type="submit" className="btn-primary">
                    确认记录
                  </button>
                </div>
              </form>

              {/* 3. Edit / Add Gift Catalog */}
              <div className="rewards-parent-card">
                <h3 className="rewards-section-h2">🛍️ 编辑礼物清单与积分定价</h3>
                <div className="rewards-manage-gifts">
                  {state.gifts.map((g) => (
                    <div key={g.id} className="rewards-manage-gift-row">
                      <span className="rewards-manage-emoji">{g.emoji}</span>
                      <span className="rewards-manage-title">{g.title}</span>
                      <div className="rewards-manage-cost-edit">
                        <input
                          type="number"
                          min={10}
                          step={10}
                          className="rewards-input"
                          style={{ width: 88, textAlign: 'right' }}
                          value={g.cost}
                          onChange={(e) => handleUpdateGiftCost(g.id, e.target.value)}
                          aria-label={`${g.title} 积分价格`}
                        />
                        <span>分</span>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '5px 8px' }}
                        disabled={state.gifts.length <= 1}
                        onClick={() => handleDeleteGift(g.id)}
                        title="移除此礼物"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <form className="rewards-add-gift-form" onSubmit={handleAddGift}>
                  <input
                    type="text"
                    className="rewards-input"
                    style={{ width: 58, textAlign: 'center' }}
                    value={newGiftEmoji}
                    onChange={(e) => setNewGiftEmoji(e.target.value)}
                    placeholder="🎁"
                    aria-label="礼物图标"
                  />
                  <input
                    type="text"
                    className="rewards-input"
                    style={{ flex: 1, minWidth: 160 }}
                    value={newGiftTitle}
                    onChange={(e) => setNewGiftTitle(e.target.value)}
                    placeholder="新礼物名称（如：买一套水彩笔）"
                  />
                  <input
                    type="number"
                    min={10}
                    step={10}
                    className="rewards-input"
                    style={{ width: 92 }}
                    value={newGiftCost}
                    onChange={(e) => setNewGiftCost(e.target.value)}
                    placeholder="所需积分"
                  />
                  <button type="submit" className="btn-primary">
                    <Plus size={15} /> 添加礼物
                  </button>
                </form>
              </div>

              {/* 4. Change PIN */}
              <form className="rewards-parent-card" onSubmit={handleChangePin}>
                <h3 className="rewards-section-h2">🔑 修改家长密码</h3>
                <div className="rewards-form-row">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    className="rewards-input"
                    style={{ width: 170 }}
                    value={nextPinInput}
                    onChange={(e) => setNextPinInput(e.target.value)}
                    placeholder="输入 4–6 位新数字密码"
                  />
                  <button type="submit" className="btn-secondary">
                    保存新密码
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
