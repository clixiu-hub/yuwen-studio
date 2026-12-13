import {
  BookOpen,
  Sparkles,
  Award,
  PenTool,
  ArrowRight,
  Clock,
  Lock,
} from 'lucide-react';
import { COURSE_UNITS, LESSONS_BY_ID, READY_LESSON_IDS } from '../data/lessonsIndex';

export default function LessonIndex({
  showEnglish,
  progressByLesson,
  onSelectLesson,
}) {
  const readyCount = READY_LESSON_IDS.length;
  const totalMasteredNew = READY_LESSON_IDS.reduce(
    (sum, id) => sum + (progressByLesson[id]?.masteredNewChars?.length || 0),
    0
  );
  const totalNew = READY_LESSON_IDS.reduce(
    (sum, id) => sum + (LESSONS_BY_ID[id]?.newCharacters?.length || 0),
    0
  );
  const totalMasteredWrite = READY_LESSON_IDS.reduce(
    (sum, id) => sum + (progressByLesson[id]?.masteredChars?.length || 0),
    0
  );
  const totalWrite = READY_LESSON_IDS.reduce(
    (sum, id) => sum + (LESSONS_BY_ID[id]?.writingChars?.length || 0),
    0
  );

  return (
    <div className="index-page">
      {/* Course Home Hero */}
      <section className="index-hero" aria-label="课程总览">
        <div>
          <span className="unit-tag">统编版 · 语文三年级上册 · 课文目录</span>
          <h1 className="index-h1">青树语文工坊 · 选一课开始吧！</h1>
          <p className="index-sub">
            每一课都配有生字卡片、真人朗读、实时绿红限时朗读打分、4 个词句小游戏，以及田字格手写与小练笔。
            {showEnglish &&
              ' — Choose any lesson below to explore vocabulary, interactive reading, games, and writing.'}
          </p>
        </div>

        <div className="index-summary-pills">
          <div className="index-stat-card">
            <BookOpen size={18} color="var(--brand-green)" />
            <div>
              <div className="index-stat-num">{readyCount} 课</div>
              <div className="index-stat-label">已上线可学</div>
            </div>
          </div>
          <div className="index-stat-card">
            <Sparkles size={18} color="var(--brand-amber)" />
            <div>
              <div className="index-stat-num">
                {totalMasteredNew}/{totalNew}
              </div>
              <div className="index-stat-label">认识生字</div>
            </div>
          </div>
          <div className="index-stat-card">
            <PenTool size={18} color="var(--brand-terracotta)" />
            <div>
              <div className="index-stat-num">
                {totalMasteredWrite}/{totalWrite}
              </div>
              <div className="index-stat-label">会写汉字</div>
            </div>
          </div>
        </div>
      </section>

      {/* Units & Lesson Cards */}
      {COURSE_UNITS.map((unit) => (
        <section key={unit.id} className="unit-section" aria-label={unit.unitNumber}>
          <div className="unit-section-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="unit-badge">{unit.unitNumber}</span>
              <h2 className="unit-title">
                {unit.themeZh}
                {showEnglish && <span className="unit-title-en"> · {unit.themeEn}</span>}
              </h2>
            </div>
            <p className="unit-goal-line">{unit.goalZh}</p>
          </div>

          <div className="lesson-card-grid">
            {unit.lessons.map((entry) => {
              if (!entry.ready) {
                return (
                  <article key={entry.id} className="lesson-index-card upcoming">
                    <div className="lesson-card-top-row">
                      <span className="lesson-num-chip muted">第 {entry.lessonNumber} 课</span>
                      <span className="lesson-type-chip muted">
                        <Lock size={11} /> 即将上线
                      </span>
                    </div>
                    <h3 className="lesson-card-title">{entry.title}</h3>
                    {showEnglish && <div className="lesson-card-en">{entry.titleEn}</div>}
                    <p className="lesson-card-summary">{entry.summaryZh}</p>
                    <div className="lesson-card-footer muted">
                      <span>{entry.lessonType} · {entry.author}</span>
                    </div>
                  </article>
                );
              }

              const lesson = LESSONS_BY_ID[entry.id];
              const prog = progressByLesson[entry.id] || {};
              const newDone = prog.masteredNewChars?.length || 0;
              const writeDone = prog.masteredChars?.length || 0;
              const gamesDone = Object.values(prog.challengeStats || {}).filter(Boolean).length;
              const bestRead = prog.bestReadScore ?? null;
              const hasProgress = newDone > 0 || writeDone > 0 || gamesDone > 0 || bestRead !== null;

              return (
                <article
                  key={lesson.id}
                  id={`index-card-${lesson.id}`}
                  className="lesson-index-card ready"
                  onClick={() => onSelectLesson(lesson.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectLesson(lesson.id);
                    }
                  }}
                >
                  <div className="lesson-card-cover">
                    <img src={lesson.heroImage} alt={`${lesson.title} 水彩封面`} />
                    <span className="lesson-num-overlay">第 {lesson.lessonNumber} 课</span>
                    <span
                      className={`lesson-type-overlay ${lesson.isPoetry ? 'poetry' : ''}`}
                    >
                      {lesson.lessonType}
                    </span>
                  </div>

                  <div className="lesson-card-body">
                    <div className="lesson-card-title-row">
                      <h3 className="lesson-card-title">{lesson.title}</h3>
                      <span className="lesson-card-author">{lesson.author}</span>
                    </div>
                    {showEnglish && <div className="lesson-card-en">{lesson.titleEn}</div>}

                    <p className="lesson-card-summary">{lesson.coverSummaryZh}</p>

                    <div className="lesson-card-stats">
                      <span className="mini-stat">
                        <Sparkles size={12} color="var(--brand-amber)" />
                        认字 {newDone}/{lesson.newCharacters.length}
                      </span>
                      {bestRead !== null && (
                        <span className="mini-stat">
                          <Clock size={12} color="var(--brand-green)" />
                          朗读 {bestRead}分
                        </span>
                      )}
                      <span className="mini-stat">
                        <Award size={12} color="var(--brand-green)" />
                        游戏 {gamesDone}/4
                      </span>
                      {lesson.writingChars.length > 0 && (
                        <span className="mini-stat">
                          <PenTool size={12} color="var(--brand-terracotta)" />
                          写字 {writeDone}/{lesson.writingChars.length}
                        </span>
                      )}
                    </div>

                    <div className="lesson-card-footer">
                      <span className="lesson-card-cta">
                        {hasProgress ? '继续学习' : '开始这一课'} <ArrowRight size={15} />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
