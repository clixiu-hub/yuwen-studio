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
} from 'lucide-react';
import { LESSONS_BY_ID, READY_LESSON_IDS } from './data/lessonsIndex';
import LessonIndex from './components/LessonIndex';
import DailyHomework from './components/DailyHomework';
import WarmupStage from './components/WarmupStage';
import ReaderStage from './components/ReaderStage';
import ChallengeStage from './components/ChallengeStage';
import WritingStage from './components/WritingStage';
import WordBankDrawer from './components/WordBankDrawer';
import { stopSpeaking } from './utils/speech';

const MULTI_STORAGE_KEY = 'yuwen_studio_g3s1_multi_v1';
const LEGACY_L1_KEY = 'yuwen_studio_g3s1_l1_v1';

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
  };
}

function loadInitialStore() {
  try {
    const raw = localStorage.getItem(MULTI_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
    // Seamlessly migrate existing Lesson 1 progress so the user loses nothing
    const legacyRaw = localStorage.getItem(LEGACY_L1_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      return {
        showEnglish: legacy.showEnglish ?? true,
        savedWords: legacy.savedWords || [],
        dailyRecords: [],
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
    progressByLesson: {},
  };
}

export default function App() {
  const initial = loadInitialStore();

  // 'index' | 'daily' | 'lesson'
  const [activeView, setActiveView] = useState('index');
  const [activeLessonId, setActiveLessonId] = useState(null);
  const [activeStage, setActiveStage] = useState('warmup');
  const [showEnglish, setShowEnglish] = useState(initial.showEnglish ?? true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [savedWords, setSavedWords] = useState(initial.savedWords || []);
  const [progressByLesson, setProgressByLesson] = useState(initial.progressByLesson || {});
  const [dailyRecords, setDailyRecords] = useState(initial.dailyRecords || []);

  useEffect(() => {
    try {
      localStorage.setItem(
        MULTI_STORAGE_KEY,
        JSON.stringify({
          showEnglish,
          savedWords,
          progressByLesson,
          dailyRecords,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [showEnglish, savedWords, progressByLesson, dailyRecords]);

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleGoHome = useCallback(() => {
    stopSpeaking();
    setActiveView('index');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenDaily = useCallback(() => {
    stopSpeaking();
    setActiveView('daily');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSaveDailyRecord = useCallback((record) => {
    setDailyRecords((prev) => {
      const idx = prev.findIndex(
        (r) => r.dateKey === record.dateKey && (r.variant ?? 0) === (record.variant ?? 0)
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...record, id: prev[idx].id };
        return next;
      }
      return [record, ...prev];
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
              <div className="brand-sub">Bumble Bee Chinese Studio · 语文三年级上册</div>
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
              title="每日 5 项小作业与家长成绩记录"
            >
              <CalendarCheck size={15} />
              每日小作业
              {dailyRecords.length > 0 && (
                <span className="count-badge">{dailyRecords.length}</span>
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
          />
        ) : activeView === 'daily' ? (
          <DailyHomework
            showEnglish={showEnglish}
            progressByLesson={progressByLesson}
            dailyRecords={dailyRecords}
            onSaveDailyRecord={handleSaveDailyRecord}
            onDeleteDailyRecord={handleDeleteDailyRecord}
            onAutoSaveWords={handleAutoSaveWords}
            onBackToIndex={handleGoHome}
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
                  <span className="stage-num">{stage.num}</span>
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

            {/* Quick Lesson Switcher Footer */}
            <footer className="roadmap-banner">
              <button className="btn-secondary" onClick={handleGoHome}>
                <LayoutGrid size={15} /> 返回全部课文目录
              </button>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {prevLessonId && (
                  <button
                    className="btn-secondary"
                    onClick={() => handleOpenLesson(prevLessonId)}
                  >
                    <ChevronLeft size={15} /> 上一课：{LESSONS_BY_ID[prevLessonId].title}
                  </button>
                )}
                {nextLessonId && (
                  <button
                    className="btn-primary"
                    onClick={() => handleOpenLesson(nextLessonId)}
                  >
                    下一课：{LESSONS_BY_ID[nextLessonId].title} <ChevronRight size={15} />
                  </button>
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
