import { useState, useEffect, useCallback } from 'react';
import {
  Bookmark,
  Languages,
  Sparkles,
  BookOpen,
  Award,
  PenTool,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
  CheckCircle2,
} from 'lucide-react';
import { LESSONS_BY_ID, READY_LESSON_IDS } from './data/lessonsIndex';
import LessonIndex from './components/LessonIndex';
import DailyHomework from './components/DailyHomework';
import RewardsShop from './components/RewardsShop';
import WarmupStage from './components/WarmupStage';
import ReaderStage from './components/ReaderStage';
import ChallengeStage from './components/ChallengeStage';
import WritingStage from './components/WritingStage';
import WordBankDrawer from './components/WordBankDrawer';
import { stopSpeaking } from './utils/speech';
import {
  getTodayKey,
  isLessonCompleted,
  isLessonAutoCompleted,
} from './utils/dailyHomeworkGen';
import {
  computeRewardsSummary,
  normalizeRewardsState,
  computeWeightedDailyScore,
} from './utils/rewardsEngine';

const MULTI_STORAGE_KEY = 'yuwen_studio_g3s1_multi_v1';
const LEGACY_L1_KEY = 'yuwen_studio_g3s1_l1_v1';
const DAILY_DRAFT_MIRROR_KEY = 'yuwen_studio_daily_draft_v1';
export const APP_VERSION = 'v30';

function parseHashRoute() {
  try {
    const hash = (window.location.hash || '').replace(/^#/, '');
    if (hash === 'daily') {
      return { view: 'daily', lessonId: null };
    }
    if (hash === 'rewards') {
      return { view: 'rewards', lessonId: null };
    }
    if (hash.startsWith('lesson-')) {
      const lid = hash.slice('lesson-'.length);
      if (LESSONS_BY_ID[lid]) {
        return { view: 'lesson', lessonId: lid };
      }
    }
  } catch {
    // Ignore hash parse errors
  }
  return { view: 'index', lessonId: null };
}

function setHashRoute(view, lessonId = null) {
  try {
    const targetHash =
      view === 'daily'
        ? '#daily'
        : view === 'rewards'
          ? '#rewards'
          : view === 'lesson' && lessonId
            ? `#lesson-${lessonId}`
            : '';
    const nextUrl = `${window.location.pathname}${window.location.search}${targetHash}`;
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // Ignore history API errors in restricted contexts
  }
}

function emptyLessonProgress() {
  return {
    masteredNewChars: [],
    masteredChars: [],
    challengeStats: {
      wordMeaning: false,
      collocations: false,
      lookAlikes: false,
      comprehension: false,
    },
    journalEntries: [],
    bestReadScore: null,
    readerReviewed: false,
    markedCompleted: false,
  };
}

function loadMirrorDraft() {
  try {
    const raw = localStorage.getItem(DAILY_DRAFT_MIRROR_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function dedupeDailyRecords(records) {
  if (!Array.isArray(records) || records.length <= 1) return records || [];
  const byKey = new Map();
  // Records are stored newest-first; iterate oldest-first to merge scores cleanly
  for (const rec of records.slice().reverse()) {
    if (!rec || !rec.dateKey) continue;
    const key = `${rec.dateKey}|v${rec.variant ?? 0}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { ...rec, variant: rec.variant ?? 0 });
    } else {
      const mergedScores = { ...(prev.scores || {}) };
      for (const k of ['t1', 't2', 't3', 't4', 't5']) {
        const val = rec.scores?.[k];
        if (val !== null && val !== undefined) mergedScores[k] = val;
      }
      const doneVals = Object.values(mergedScores).filter((v) => v !== null && v !== undefined);
      const completedCount = doneVals.length;
      const overallScore = computeWeightedDailyScore(mergedScores) ?? rec.overallScore;
      byKey.set(key, {
        ...prev,
        ...rec,
        id: prev.id,
        variant: rec.variant ?? 0,
        scores: mergedScores,
        completedCount,
        overallScore,
        draftSnapshot: rec.draftSnapshot || prev.draftSnapshot,
      });
    }
  }
  return Array.from(byKey.values()).reverse();
}

function loadInitialStore() {
  const mirrorDraft = loadMirrorDraft();
  try {
    const raw = localStorage.getItem(MULTI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const storeDraft = parsed.dailyDraft || null;
      let bestDraft = storeDraft;
      if (mirrorDraft && (!storeDraft || (mirrorDraft.updatedAt || 0) >= (storeDraft.updatedAt || 0))) {
        bestDraft = mirrorDraft;
      }
      return {
        ...parsed,
        dailyRecords: dedupeDailyRecords(parsed.dailyRecords || []),
        dailyDraft: bestDraft,
      };
    }
    // Seamlessly migrate existing Lesson 1 progress so the user loses nothing
    const legacyRaw = localStorage.getItem(LEGACY_L1_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      return {
        showEnglish: legacy.showEnglish ?? true,
        savedWords: legacy.savedWords || [],
        dailyRecords: [],
        dailyDraft: mirrorDraft,
        progressByLesson: {
          'g3s1-l1': {
            ...emptyLessonProgress(),
            masteredNewChars: legacy.masteredNewChars || [],
            masteredChars: legacy.masteredChars || [],
            challengeStats: {
              ...emptyLessonProgress().challengeStats,
              ...(legacy.challengeStats || {}),
            },
            journalEntries: legacy.journalEntries || [],
            bestReadScore: legacy.bestReadScore ?? null,
          },
        },
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    showEnglish: true,
    savedWords: [],
    dailyRecords: [],
    dailyDraft: mirrorDraft,
    progressByLesson: {},
  };
}

export default function App() {
  const initial = loadInitialStore();
  const initialRoute = parseHashRoute();

  // 'index' | 'daily' | 'lesson'
  const [activeView, setActiveView] = useState(initialRoute.view);
  const [activeLessonId, setActiveLessonId] = useState(initialRoute.lessonId);
  const [activeStage, setActiveStage] = useState('warmup');
  const [showEnglish, setShowEnglish] = useState(initial.showEnglish ?? true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [savedWords, setSavedWords] = useState(initial.savedWords || []);
  const [progressByLesson, setProgressByLesson] = useState(initial.progressByLesson || {});
  const [dailyRecords, setDailyRecords] = useState(initial.dailyRecords || []);
  const [dailyDraft, setDailyDraft] = useState(initial.dailyDraft || null);
  const [rewardsState, setRewardsState] = useState(() => normalizeRewardsState(initial.rewards));

  useEffect(() => {
    const onHashChange = () => {
      const route = parseHashRoute();
      setActiveView(route.view);
      setActiveLessonId(route.lessonId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        MULTI_STORAGE_KEY,
        JSON.stringify({
          showEnglish,
          savedWords,
          progressByLesson,
          dailyRecords,
          dailyDraft,
          rewards: rewardsState,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [showEnglish, savedWords, progressByLesson, dailyRecords, dailyDraft, rewardsState]);

  const activeLesson =
    activeView === 'lesson' && activeLessonId ? LESSONS_BY_ID[activeLessonId] : null;
  const lessonProgress = activeLessonId
    ? { ...emptyLessonProgress(), ...(progressByLesson[activeLessonId] || {}) }
    : emptyLessonProgress();

  const updateLessonProgress = useCallback((lessonId, updater) => {
    setProgressByLesson((prev) => {
      const current = { ...emptyLessonProgress(), ...(prev[lessonId] || {}) };
      const next = updater(current);
      return { ...prev, [lessonId]: next };
    });
  }, []);

  const handleOpenLesson = useCallback((lessonId) => {
    stopSpeaking();
    setActiveLessonId(lessonId);
    setActiveView('lesson');
    setActiveStage('warmup');
    setHashRoute('lesson', lessonId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleGoHome = useCallback(() => {
    stopSpeaking();
    setActiveView('index');
    setHashRoute('index');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenDaily = useCallback(() => {
    stopSpeaking();
    setActiveView('daily');
    setHashRoute('daily');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenRewards = useCallback(() => {
    stopSpeaking();
    setActiveView('rewards');
    setHashRoute('rewards');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleUpdateDailyDraft = useCallback((nextDraft) => {
    const stamped = nextDraft ? { ...nextDraft, updatedAt: Date.now() } : null;
    try {
      if (stamped) {
        localStorage.setItem(DAILY_DRAFT_MIRROR_KEY, JSON.stringify(stamped));
      } else {
        localStorage.removeItem(DAILY_DRAFT_MIRROR_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
    setDailyDraft(stamped);
  }, []);

  const handleSaveDailyRecord = useCallback((record) => {
    setDailyRecords((prev) => {
      const targetVariant = record.variant ?? 0;
      const matching = prev.filter(
        (r) => r.dateKey === record.dateKey && (r.variant ?? 0) === targetVariant
      );
      const others = prev.filter(
        (r) => !(r.dateKey === record.dateKey && (r.variant ?? 0) === targetVariant)
      );

      // Merge any existing records for the same (dateKey, variant) so duplicates collapse cleanly
      const mergedScores = { t1: null, t2: null, t3: null, t4: null, t5: null };
      for (const oldRec of matching.slice().reverse()) {
        for (const k of ['t1', 't2', 't3', 't4', 't5']) {
          const val = oldRec?.scores?.[k];
          if (val !== null && val !== undefined) mergedScores[k] = val;
        }
      }
      for (const k of ['t1', 't2', 't3', 't4', 't5']) {
        const val = record?.scores?.[k];
        if (val !== null && val !== undefined) {
          mergedScores[k] =
            mergedScores[k] !== null && mergedScores[k] !== undefined
              ? Math.max(mergedScores[k], val)
              : val;
        }
      }

      const doneVals = Object.values(mergedScores).filter((v) => v !== null && v !== undefined);
      const mergedCompletedCount = doneVals.length;
      const mergedOverallScore = computeWeightedDailyScore(mergedScores) ?? record.overallScore;

      const mergedRecord = {
        ...record,
        id: matching[0]?.id || record.id,
        variant: targetVariant,
        scores: mergedScores,
        completedCount: mergedCompletedCount,
        overallScore: mergedOverallScore,
      };

      return [mergedRecord, ...others];
    });
  }, []);

  const handleDeleteDailyRecord = useCallback((id) => {
    setDailyRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleToggleMasteredNewChar = useCallback(
    (charId) => {
      if (!activeLessonId) return;
      updateLessonProgress(activeLessonId, (curr) => ({
        ...curr,
        masteredNewChars: curr.masteredNewChars.includes(charId)
          ? curr.masteredNewChars.filter((item) => item !== charId)
          : [...curr.masteredNewChars, charId],
      }));
    },
    [activeLessonId, updateLessonProgress]
  );

  const handleMarkCharMastered = useCallback(
    (char) => {
      if (!activeLessonId) return;
      updateLessonProgress(activeLessonId, (curr) => ({
        ...curr,
        masteredChars: curr.masteredChars.includes(char)
          ? curr.masteredChars
          : [...curr.masteredChars, char],
      }));
    },
    [activeLessonId, updateLessonProgress]
  );

  const handleUpdateChallengeStats = useCallback(
    (key, val) => {
      if (!activeLessonId) return;
      updateLessonProgress(activeLessonId, (curr) => ({
        ...curr,
        challengeStats: { ...curr.challengeStats, [key]: val },
      }));
    },
    [activeLessonId, updateLessonProgress]
  );

  const handleUpdateBestReadScore = useCallback(
    (score) => {
      if (!activeLessonId) return;
      updateLessonProgress(activeLessonId, (curr) => ({
        ...curr,
        bestReadScore:
          curr.bestReadScore === null || score > curr.bestReadScore ? score : curr.bestReadScore,
      }));
    },
    [activeLessonId, updateLessonProgress]
  );

  const handleToggleLessonCompleted = useCallback(
    (lessonId) => {
      if (!lessonId || !LESSONS_BY_ID[lessonId]) return;
      updateLessonProgress(lessonId, (curr) => ({
        ...curr,
        markedCompleted: !curr.markedCompleted,
      }));
    },
    [updateLessonProgress]
  );

  const handleMarkStageCompleted = useCallback(
    (stageId) => {
      if (!activeLessonId || !LESSONS_BY_ID[activeLessonId]) return;
      const L = LESSONS_BY_ID[activeLessonId];
      if (stageId === 'warmup') {
        const allNewIds = (L.newCharacters || []).map((nc) => nc.id);
        updateLessonProgress(activeLessonId, (curr) => ({
          ...curr,
          masteredNewChars: allNewIds,
        }));
      } else if (stageId === 'reader') {
        updateLessonProgress(activeLessonId, (curr) => ({
          ...curr,
          readerReviewed: true,
        }));
      } else if (stageId === 'challenge') {
        updateLessonProgress(activeLessonId, (curr) => ({
          ...curr,
          challengeStats: {
            wordMeaning: true,
            collocations: true,
            lookAlikes: true,
            comprehension: true,
          },
        }));
      } else if (stageId === 'writing') {
        const allWriteChars = (L.writingChars || []).map((wc) => wc.char);
        updateLessonProgress(activeLessonId, (curr) => ({
          ...curr,
          masteredChars: allWriteChars,
        }));
      }
    },
    [activeLessonId, updateLessonProgress]
  );

  const handleSaveJournalEntry = useCallback(
    (entry) => {
      if (!activeLessonId) return;
      updateLessonProgress(activeLessonId, (curr) => ({
        ...curr,
        journalEntries: [entry, ...curr.journalEntries],
      }));
    },
    [activeLessonId, updateLessonProgress]
  );

  const handleDeleteJournalEntry = useCallback(
    (id) => {
      if (!activeLessonId) return;
      updateLessonProgress(activeLessonId, (curr) => ({
        ...curr,
        journalEntries: curr.journalEntries.filter((e) => e.id !== id),
      }));
    },
    [activeLessonId, updateLessonProgress]
  );

  const handleToggleSaveWord = useCallback(
    (entry) => {
      const lessonLabel = activeLesson
        ? `第${activeLesson.lessonNumber}课《${activeLesson.title}》`
        : entry.lessonLabel || '';
      setSavedWords((prev) => {
        const exists = prev.some((w) => w.word === entry.word);
        return exists
          ? prev.filter((w) => w.word !== entry.word)
          : [{ ...entry, source: entry.source || 'manual', lessonLabel, addedAt: Date.now() }, ...prev];
      });
    },
    [activeLesson]
  );

  const handleAutoSaveWords = useCallback((incoming) => {
    const list = Array.isArray(incoming) ? incoming : [incoming];
    const clean = list.filter((e) => e && e.word);
    if (clean.length === 0) return;

    setSavedWords((prev) => {
      let next = [...prev];
      for (const item of clean) {
        const idx = next.findIndex((w) => w.word === item.word);
        if (idx >= 0) {
          const existing = next[idx];
          const updated = {
            ...existing,
            pinyin: existing.pinyin || item.pinyin || '',
            audioKey: existing.audioKey || item.audioKey || null,
            zh: existing.zh || item.zh || '',
            en: existing.en || item.en || '',
            lessonLabel: existing.lessonLabel || item.lessonLabel || '',
            source: existing.source && existing.source !== 'manual' ? existing.source : item.source || 'game',
            missCount: (existing.missCount || 1) + 1,
            lastMissedAt: Date.now(),
          };
          next.splice(idx, 1);
          next = [updated, ...next];
        } else {
          next = [
            {
              ...item,
              source: item.source || 'game',
              missCount: 1,
              addedAt: Date.now(),
            },
            ...next,
          ];
        }
      }
      return next;
    });
  }, []);

  const handleRemoveSavedWord = useCallback((word) => {
    setSavedWords((prev) => prev.filter((w) => w.word !== word));
  }, []);

  const handleClearSavedWords = useCallback(() => {
    setSavedWords([]);
  }, []);

  const completedChallenges = Object.values(lessonProgress.challengeStats || {}).filter(
    Boolean
  ).length;

  const currentIdx = activeLessonId ? READY_LESSON_IDS.indexOf(activeLessonId) : -1;
  const prevLessonId = currentIdx > 0 ? READY_LESSON_IDS[currentIdx - 1] : null;
  const nextLessonId =
    currentIdx >= 0 && currentIdx < READY_LESSON_IDS.length - 1
      ? READY_LESSON_IDS[currentIdx + 1]
      : null;

  const stages = activeLesson
    ? [
        {
          id: 'warmup',
          num: '01',
          title: '先认生字',
          sub: `${activeLesson.newCharacters.length} 个新字 · 听音组词`,
        },
        {
          id: 'reader',
          num: '02',
          title: activeLesson.isPoetry ? '古诗品读' : '课文精读',
          sub: activeLesson.isPoetry ? '逐首赏析 · 限时背诵' : '分段读 · 限时朗读打分',
        },
        {
          id: 'challenge',
          num: '03',
          title: '词句小游戏',
          sub: activeLesson.isPoetry ? '词义猜猜 · 诗句连线' : '词义猜猜 · 搭配 · 辨字',
        },
        {
          id: 'writing',
          num: '04',
          title: activeLesson.writingChars.length > 0 ? '写字与练笔' : '读后小练笔',
          sub:
            activeLesson.writingChars.length > 0
              ? `${activeLesson.writingChars.length} 个一类字 · 练笔`
              : '创意短文写作',
        },
      ]
    : [];

  // Daily Homework notification badge: shows remaining tasks today (5 -> 1), disappears once today's 5 tasks are done
  const todayKey = getTodayKey();
  const todayCompletedTasks = (dailyRecords || [])
    .filter((r) => r.dateKey === todayKey)
    .reduce((maxDone, r) => {
      const scoreDone = ['t1', 't2', 't3', 't4', 't5'].filter(
        (k) => r?.scores?.[k] !== null && r?.scores?.[k] !== undefined
      ).length;
      return Math.max(maxDone, r?.completedCount ?? scoreDone, scoreDone);
    }, 0);
  const todayRemainingTasks = Math.max(0, 5 - todayCompletedTasks);
  const rewardsSummary = computeRewardsSummary(dailyRecords, rewardsState);

  const activeLessonAutoCompleted = activeLesson
    ? isLessonAutoCompleted(activeLesson, lessonProgress)
    : false;
  const activeLessonCompleted = activeLesson
    ? isLessonCompleted(activeLesson, lessonProgress)
    : false;

  const stageDoneMap = activeLesson
    ? {
        warmup:
          (lessonProgress.masteredNewChars?.length || 0) >=
          (activeLesson.newCharacters?.length || 0),
        reader:
          Boolean(lessonProgress.readerReviewed) ||
          (lessonProgress.bestReadScore !== null && lessonProgress.bestReadScore !== undefined),
        challenge: completedChallenges >= 4,
        writing:
          activeLesson.writingChars.length > 0
            ? (lessonProgress.masteredChars?.length || 0) >= activeLesson.writingChars.length
            : (lessonProgress.journalEntries?.length || 0) > 0 || activeLessonCompleted,
      }
    : {};

  const nextStageMeta = {
    warmup: { id: 'reader', label: activeLesson?.isPoetry ? '进入 02 古诗品读' : '进入 02 课文精读' },
    reader: { id: 'challenge', label: '进入 03 词句小游戏' },
    challenge: {
      id: 'writing',
      label:
        (activeLesson?.writingChars?.length || 0) > 0 ? '进入 04 写字与练笔' : '进入 04 读后小练笔',
    },
  };

  return (
    <div>
      {/* Sticky Top Header */}
      <header className="app-header">
        <div className="header-inner">
          <div
            className="brand-lockup clickable"
            onClick={handleGoHome}
            role="button"
            tabIndex={0}
            title="返回课文目录"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleGoHome();
              }
            }}
          >
            <div
              className="brand-seal"
              aria-hidden="true"
              style={{
                padding: 0,
                overflow: 'hidden',
                background: '#fdf3dc',
                border: '1.5px solid rgba(184, 122, 30, 0.35)',
              }}
            >
              <img
                src="./apple-touch-icon.png"
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
            <div>
              <div className="brand-title">小蜜蜂语文书屋</div>
              <div className="brand-sub">Bumblebee Chinese Studio · 语文三年级上册 · {APP_VERSION}</div>
            </div>
          </div>

          <div className="header-actions">
            {activeView !== 'index' && (
              <button
                id="back-to-index-btn"
                className="pill-toggle"
                onClick={handleGoHome}
                title="切换其他课文"
              >
                <LayoutGrid size={15} />
                课文目录
              </button>
            )}

            <button
              id="open-daily-btn"
              className={`pill-toggle ${activeView === 'daily' ? 'active' : ''}`}
              onClick={handleOpenDaily}
              title={
                todayRemainingTasks > 0
                  ? `今日还有 ${todayRemainingTasks} 项小作业待完成`
                  : '今日 5 项小作业已全部完成！点击查看记录或再练一套'
              }
            >
              <CalendarCheck size={15} />
              每日小作业
              {todayRemainingTasks > 0 && (
                <span className="count-badge" title={`今日还剩 ${todayRemainingTasks} 项待完成`}>
                  {todayRemainingTasks}
                </span>
              )}
            </button>

            <button
              id="open-rewards-btn"
              className={`pill-toggle header-honey-btn ${activeView === 'rewards' ? 'active' : ''}`}
              onClick={handleOpenRewards}
              title={`当前可用蜂蜜积分 ${rewardsSummary.balance} 分（约 $${rewardsSummary.dollarEquivalent}）· 点击进入礼物兑换屋`}
            >
              <span aria-hidden="true">🍯</span>
              <span>{rewardsSummary.balance} 积分</span>
              {rewardsSummary.pendingCount > 0 && (
                <span className="count-badge" title={`${rewardsSummary.pendingCount} 件礼物待家长确认`}>
                  {rewardsSummary.pendingCount}
                </span>
              )}
            </button>

            <button
              id="bilingual-toggle"
              className={`pill-toggle ${showEnglish ? 'active' : ''}`}
              onClick={() => setShowEnglish((v) => !v)}
              title="切换中英双语提示或纯中文模式"
            >
              <Languages size={15} />
              {showEnglish ? '中英对照：开' : '纯中文沉浸'}
            </button>

            <button
              id="open-wordbank-btn"
              className="wordbank-btn"
              onClick={() => setDrawerOpen(true)}
            >
              <Bookmark size={15} color="var(--brand-terracotta)" />
              生词本
              <span className="count-badge">{savedWords.length}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-shell">
        {activeView === 'index' ? (
          <LessonIndex
            showEnglish={showEnglish}
            progressByLesson={progressByLesson}
            dailyRecords={dailyRecords}
            onSelectLesson={handleOpenLesson}
            onOpenDaily={handleOpenDaily}
            onToggleLessonCompleted={handleToggleLessonCompleted}
          />
        ) : activeView === 'daily' ? (
          <DailyHomework
            showEnglish={showEnglish}
            progressByLesson={progressByLesson}
            savedWords={savedWords}
            dailyRecords={dailyRecords}
            dailyDraft={dailyDraft}
            appVersion={APP_VERSION}
            onUpdateDailyDraft={handleUpdateDailyDraft}
            onSaveDailyRecord={handleSaveDailyRecord}
            onDeleteDailyRecord={handleDeleteDailyRecord}
            onAutoSaveWords={handleAutoSaveWords}
            onBackToIndex={handleGoHome}
            onOpenRewards={handleOpenRewards}
          />
        ) : activeView === 'rewards' ? (
          <RewardsShop
            showEnglish={showEnglish}
            dailyRecords={dailyRecords}
            rewardsState={rewardsState}
            onUpdateRewards={setRewardsState}
            onOpenDaily={handleOpenDaily}
          />
        ) : (
          <>
            {/* Lesson Hero Card */}
            <section className="lesson-hero" aria-label="课文导览">
              <div className="lesson-hero-copy">
                <div className="lesson-meta-row">
                  <span className="unit-tag">
                    {activeLesson.unitNumber} · {activeLesson.unitTheme} · 第 {activeLesson.lessonNumber} 课
                  </span>
                  <span className="author-tag">作者：{activeLesson.author}</span>
                </div>

                <h1 className="lesson-h1">{activeLesson.title}</h1>
                {showEnglish && <p className="lesson-title-en">{activeLesson.titleEn}</p>}

                <div className="unit-goal-box">
                  <div className="unit-goal-label">本课阅读小目标</div>
                  <p className="unit-goal-zh">{activeLesson.unitGoalZh}</p>
                  {showEnglish && <p className="unit-goal-en">{activeLesson.unitGoalEn}</p>}
                </div>

                <div className="progress-strip">
                  <span className="progress-stat">
                    <Sparkles size={15} color="var(--brand-amber)" />
                    认识新字{' '}
                    <strong>
                      {lessonProgress.masteredNewChars.length}/{activeLesson.newCharacters.length}
                    </strong>
                  </span>
                  {lessonProgress.bestReadScore !== null && (
                    <span className="progress-stat">
                      <BookOpen size={15} color="var(--brand-green)" />
                      朗读最高分 <strong>{lessonProgress.bestReadScore}/100</strong>
                    </span>
                  )}
                  <span className="progress-stat">
                    <Award size={15} color="var(--brand-green)" />
                    小游戏 <strong>{completedChallenges}/4</strong>
                  </span>
                  {activeLesson.writingChars.length > 0 && (
                    <span className="progress-stat">
                      <PenTool size={15} color="var(--brand-terracotta)" />
                      会写汉字{' '}
                      <strong>
                        {lessonProgress.masteredChars.length}/{activeLesson.writingChars.length}
                      </strong>
                    </span>
                  )}
                  <button
                    id="lesson-toggle-completed-btn"
                    className="select-chip"
                    style={{
                      fontWeight: 700,
                      fontSize: 12.5,
                      padding: '4px 11px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: activeLessonCompleted ? '#e7f5ec' : 'var(--bg-card)',
                      color: activeLessonCompleted ? '#166534' : 'var(--ink-secondary)',
                      borderColor: activeLessonCompleted ? '#86cb9f' : 'var(--border-medium)',
                    }}
                    title={
                      activeLessonAutoCompleted
                        ? '本课识字、小游戏与写字已全部完成，自动纳入每日小作业复习范围'
                        : activeLessonCompleted
                          ? '已手动标记本课完成并纳入每日小作业范围（点击可取消）'
                          : '即使部分任务未做完，也可手动标记本课已完成，并自动加入每日小作业复习范围'
                    }
                    onClick={() => {
                      if (!activeLessonAutoCompleted) {
                        handleToggleLessonCompleted(activeLesson.id);
                      }
                    }}
                  >
                    <CheckCircle2 size={14} />
                    {activeLessonAutoCompleted
                      ? '本课已全部完成'
                      : activeLessonCompleted
                        ? '已完成（手动标记）'
                        : '标记本课已完成'}
                  </button>
                </div>
              </div>

              <div className="lesson-hero-art">
                <img src={activeLesson.heroImage} alt={`${activeLesson.title} 主题水彩插画`} />
              </div>
            </section>

            {/* 4-Stage Navigation */}
            <nav className="stage-nav" aria-label="学习阶段切换">
              {stages.map((stage) => (
                <button
                  key={stage.id}
                  id={`stage-tab-${stage.id}`}
                  className={`stage-tab ${activeStage === stage.id ? 'active' : ''}`}
                  onClick={() => {
                    stopSpeaking();
                    setActiveStage(stage.id);
                  }}
                >
                  <span className="stage-num">{stageDoneMap[stage.id] ? '✓' : stage.num}</span>
                  <span className="stage-tab-text">
                    <div className="stage-tab-title">{stage.title}</div>
                    <div className="stage-tab-sub">{stage.sub}</div>
                  </span>
                </button>
              ))}
            </nav>

            {/* Active Stage Panel (keyed by lesson id for clean per-lesson resets) */}
            {activeStage === 'warmup' && (
              <WarmupStage
                key={`warmup-${activeLesson.id}`}
                lesson={activeLesson}
                showEnglish={showEnglish}
                masteredChars={lessonProgress.masteredNewChars}
                onToggleMastered={handleToggleMasteredNewChar}
                savedWords={savedWords}
                onToggleSaveWord={handleToggleSaveWord}
                onNextStage={() => setActiveStage('reader')}
              />
            )}

            {activeStage === 'reader' && (
              <ReaderStage
                key={`reader-${activeLesson.id}`}
                lesson={activeLesson}
                showEnglish={showEnglish}
                savedWords={savedWords}
                onToggleSaveWord={handleToggleSaveWord}
                onAutoSaveWords={handleAutoSaveWords}
                bestReadScore={lessonProgress.bestReadScore}
                onUpdateBestReadScore={handleUpdateBestReadScore}
                onNextStage={() => setActiveStage('challenge')}
              />
            )}

            {activeStage === 'challenge' && (
              <ChallengeStage
                key={`challenge-${activeLesson.id}`}
                lesson={activeLesson}
                showEnglish={showEnglish}
                challengeStats={lessonProgress.challengeStats}
                onUpdateChallengeStats={handleUpdateChallengeStats}
                onAutoSaveWords={handleAutoSaveWords}
                onNextStage={() => setActiveStage('writing')}
              />
            )}

            {activeStage === 'writing' && (
              <WritingStage
                key={`writing-${activeLesson.id}`}
                lesson={activeLesson}
                showEnglish={showEnglish}
                masteredChars={lessonProgress.masteredChars}
                onMarkCharMastered={handleMarkCharMastered}
                journalEntries={lessonProgress.journalEntries}
                onSaveJournalEntry={handleSaveJournalEntry}
                onDeleteJournalEntry={handleDeleteJournalEntry}
              />
            )}

            {/* Stage Footer: Mark section done on Stages 1-3; Next Lesson & Mark Lesson Done ONLY on final Stage 4 */}
            <footer className="roadmap-banner">
              <button className="btn-secondary" onClick={handleGoHome}>
                <LayoutGrid size={15} /> 返回全部课文目录
              </button>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                {activeStage !== 'writing' ? (
                  <>
                    <button
                      id="stage-mark-all-done-btn"
                      className="btn-secondary"
                      style={
                        stageDoneMap[activeStage]
                          ? { background: '#e7f5ec', color: '#166534', borderColor: '#86cb9f' }
                          : undefined
                      }
                      onClick={() => handleMarkStageCompleted(activeStage)}
                    >
                      <CheckCircle2 size={15} />
                      {stageDoneMap[activeStage] ? '本环节已全部完成' : '标记本环节全部完成'}
                    </button>
                    {nextStageMeta[activeStage] && (
                      <button
                        id="stage-next-section-btn"
                        className="btn-primary"
                        onClick={() => {
                          stopSpeaking();
                          setActiveStage(nextStageMeta[activeStage].id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        {nextStageMeta[activeStage].label} <ChevronRight size={15} />
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {activeLesson.writingChars.length > 0 && !stageDoneMap.writing && (
                      <button
                        id="stage-mark-all-done-btn"
                        className="btn-secondary"
                        onClick={() => handleMarkStageCompleted('writing')}
                      >
                        <CheckCircle2 size={15} /> 标记本环节全部完成
                      </button>
                    )}
                    <button
                      id="footer-toggle-lesson-done-btn"
                      className={activeLessonCompleted ? 'btn-secondary' : 'btn-primary'}
                      style={
                        activeLessonCompleted
                          ? { background: '#e7f5ec', color: '#166534', borderColor: '#86cb9f' }
                          : undefined
                      }
                      onClick={() => {
                        if (!activeLessonAutoCompleted) {
                          handleToggleLessonCompleted(activeLesson.id);
                        }
                      }}
                    >
                      <CheckCircle2 size={15} />
                      {activeLessonCompleted ? '本课已完成（已纳入每日作业）' : '标记本课已完成'}
                    </button>
                    {nextLessonId && (
                      <button
                        id="footer-next-lesson-btn"
                        className="btn-secondary"
                        onClick={() => handleOpenLesson(nextLessonId)}
                      >
                        下一课：{LESSONS_BY_ID[nextLessonId].title} <ChevronRight size={15} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </footer>
          </>
        )}
      </main>

      <WordBankDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        savedWords={savedWords}
        showEnglish={showEnglish}
        onRemoveWord={handleRemoveSavedWord}
        onClearAll={handleClearSavedWords}
      />
    </div>
  );
}
