import { useState, useEffect, useCallback } from 'react';
import {
  Bookmark,
  Languages,
  Sparkles,
  BookOpen,
  Award,
  PenTool,
} from 'lucide-react';
import { lesson1 } from './data/lesson1';
import WarmupStage from './components/WarmupStage';
import ReaderStage from './components/ReaderStage';
import ChallengeStage from './components/ChallengeStage';
import WritingStage from './components/WritingStage';
import WordBankDrawer from './components/WordBankDrawer';

const STORAGE_KEY = 'yuwen_studio_g3s1_l1_v1';

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const STAGES = [
  { id: 'warmup', num: '01', title: '先认生字', sub: '10 个新字 · 看图组词' },
  { id: 'reader', num: '02', title: '课文精读', sub: '分段读 · 限时朗读打分' },
  { id: 'challenge', num: '03', title: '词句小游戏', sub: '词义猜猜 · 搭配 · 辨字' },
  { id: 'writing', num: '04', title: '写字与练笔', sub: '田字格写字 · 我的学校' },
];

export default function App() {
  const saved = loadSavedState();

  const [activeStage, setActiveStage] = useState('warmup');
  const [showEnglish, setShowEnglish] = useState(saved?.showEnglish ?? true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [masteredNewChars, setMasteredNewChars] = useState(saved?.masteredNewChars || []);
  const [masteredChars, setMasteredChars] = useState(saved?.masteredChars || []);
  const [savedWords, setSavedWords] = useState(saved?.savedWords || []);
  const [challengeStats, setChallengeStats] = useState({
    wordMeaning: false,
    collocations: false,
    lookAlikes: false,
    comprehension: false,
    ...(saved?.challengeStats || {}),
  });
  const [journalEntries, setJournalEntries] = useState(saved?.journalEntries || []);
  const [bestReadScore, setBestReadScore] = useState(saved?.bestReadScore ?? null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          showEnglish,
          masteredNewChars,
          masteredChars,
          savedWords,
          challengeStats,
          journalEntries,
          bestReadScore,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [showEnglish, masteredNewChars, masteredChars, savedWords, challengeStats, journalEntries, bestReadScore]);

  const handleToggleMasteredNewChar = useCallback((id) => {
    setMasteredNewChars((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleMarkCharMastered = useCallback((char) => {
    setMasteredChars((prev) => (prev.includes(char) ? prev : [...prev, char]));
  }, []);

  const handleToggleSaveWord = useCallback((entry) => {
    setSavedWords((prev) => {
      const exists = prev.some((w) => w.word === entry.word);
      return exists ? prev.filter((w) => w.word !== entry.word) : [entry, ...prev];
    });
  }, []);

  const handleRemoveSavedWord = useCallback((word) => {
    setSavedWords((prev) => prev.filter((w) => w.word !== word));
  }, []);

  const handleUpdateChallengeStats = useCallback((key, val) => {
    setChallengeStats((prev) => ({ ...prev, [key]: val }));
  }, []);

  const handleSaveJournalEntry = useCallback((entry) => {
    setJournalEntries((prev) => [entry, ...prev]);
  }, []);

  const handleDeleteJournalEntry = useCallback((id) => {
    setJournalEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const completedChallenges = Object.values(challengeStats).filter(Boolean).length;

  return (
    <div>
      {/* Sticky Top Header */}
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-lockup">
            <div className="brand-seal" aria-hidden="true">
              语
            </div>
            <div>
              <div className="brand-title">青树语文工坊</div>
              <div className="brand-sub">统编版 · 三年级上册 · 故事精读与读写</div>
            </div>
          </div>

          <div className="header-actions">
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
        {/* Lesson Hero Card */}
        <section className="lesson-hero" aria-label="课文导览">
          <div className="lesson-hero-copy">
            <div className="lesson-meta-row">
              <span className="unit-tag">
                {lesson1.unitNumber} · {lesson1.unitTheme} · 第 {lesson1.lessonNumber} 课
              </span>
              <span className="author-tag">作者：{lesson1.author}</span>
            </div>

            <h1 className="lesson-h1">{lesson1.title}</h1>
            {showEnglish && <p className="lesson-title-en">{lesson1.titleEn}</p>}

            <div className="unit-goal-box">
              <div className="unit-goal-label">本课阅读小目标</div>
              <p className="unit-goal-zh">{lesson1.unitGoalZh}</p>
              {showEnglish && <p className="unit-goal-en">{lesson1.unitGoalEn}</p>}
            </div>

            <div className="progress-strip">
              <span className="progress-stat">
                <Sparkles size={15} color="var(--brand-amber)" />
                认识新字 <strong>{masteredNewChars.length}/{lesson1.newCharacters.length}</strong>
              </span>
              {bestReadScore !== null && (
                <span className="progress-stat">
                  <BookOpen size={15} color="var(--brand-green)" />
                  朗读最高分 <strong>{bestReadScore}/100</strong>
                </span>
              )}
              <span className="progress-stat">
                <Award size={15} color="var(--brand-green)" />
                小游戏 <strong>{completedChallenges}/4</strong>
              </span>
              <span className="progress-stat">
                <PenTool size={15} color="var(--brand-terracotta)" />
                会写汉字 <strong>{masteredChars.length}/{lesson1.writingChars.length}</strong>
              </span>
            </div>
          </div>

          <div className="lesson-hero-art">
            <img
              src={lesson1.heroImage}
              alt="大青树下的小学水彩插画：粗壮的大青树上挂着古老铜钟，窗边有松鼠和蝴蝶听同学们读课文"
            />
          </div>
        </section>

        {/* 4-Stage Navigation */}
        <nav className="stage-nav" aria-label="学习阶段切换">
          {STAGES.map((stage) => (
            <button
              key={stage.id}
              id={`stage-tab-${stage.id}`}
              className={`stage-tab ${activeStage === stage.id ? 'active' : ''}`}
              onClick={() => setActiveStage(stage.id)}
            >
              <span className="stage-num">{stage.num}</span>
              <span className="stage-tab-text">
                <div className="stage-tab-title">{stage.title}</div>
                <div className="stage-tab-sub">{stage.sub}</div>
              </span>
            </button>
          ))}
        </nav>

        {/* Active Stage Panel */}
        {activeStage === 'warmup' && (
          <WarmupStage
            lesson={lesson1}
            showEnglish={showEnglish}
            masteredChars={masteredNewChars}
            onToggleMastered={handleToggleMasteredNewChar}
            savedWords={savedWords}
            onToggleSaveWord={handleToggleSaveWord}
            onNextStage={() => setActiveStage('reader')}
          />
        )}

        {activeStage === 'reader' && (
          <ReaderStage
            lesson={lesson1}
            showEnglish={showEnglish}
            savedWords={savedWords}
            onToggleSaveWord={handleToggleSaveWord}
            bestReadScore={bestReadScore}
            onUpdateBestReadScore={(score) =>
              setBestReadScore((prev) => (prev === null || score > prev ? score : prev))
            }
            onNextStage={() => setActiveStage('challenge')}
          />
        )}

        {activeStage === 'challenge' && (
          <ChallengeStage
            lesson={lesson1}
            showEnglish={showEnglish}
            challengeStats={challengeStats}
            onUpdateChallengeStats={handleUpdateChallengeStats}
            onNextStage={() => setActiveStage('writing')}
          />
        )}

        {activeStage === 'writing' && (
          <WritingStage
            lesson={lesson1}
            showEnglish={showEnglish}
            masteredChars={masteredChars}
            onMarkCharMastered={handleMarkCharMastered}
            journalEntries={journalEntries}
            onSaveJournalEntry={handleSaveJournalEntry}
            onDeleteJournalEntry={handleDeleteJournalEntry}
          />
        )}

        {/* Textbook Expansion Roadmap Footer */}
        <footer className="roadmap-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookOpen size={18} color="var(--brand-green)" />
            <div>
              <div style={{ fontFamily: 'var(--font-serif-cn)', fontWeight: 700, fontSize: 15 }}>
                三年级上册 · 后续课文扩展位
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                第一课体验满意后，可按相同结构快速加入后续课文与古诗精讲模块
              </div>
            </div>
          </div>

          <div className="roadmap-items">
            <span className="roadmap-pill next">下一站：第 4 课《古诗三首》古诗意境工坊</span>
            <span className="roadmap-pill">第 2 课《花的学校》</span>
            <span className="roadmap-pill">第 10 课《在牛肚子里旅行》</span>
          </div>
        </footer>
      </main>

      <WordBankDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        savedWords={savedWords}
        showEnglish={showEnglish}
        onRemoveWord={handleRemoveSavedWord}
      />
    </div>
  );
}
