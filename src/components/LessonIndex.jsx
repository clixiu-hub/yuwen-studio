import {
  BookOpen,
  Sparkles,
  Award,
  PenTool,
  ArrowRight,
  Clock,
  Lock,
  CalendarCheck,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import { COURSE_UNITS, LESSONS_BY_ID, READY_LESSON_IDS } from '../data/lessonsIndex';
import { getTodayKey, isLessonCompleted } from '../utils/dailyHomeworkGen';

export default function LessonIndex({
  showEnglish,
  progressByLesson,
  dailyRecords = [],
  onSelectLesson,
  onOpenDaily,
  onToggleLessonCompleted,
}) {
  const readyCount = READY_LESSON_IDS.length;
  const todayKey = getTodayKey();
  const todayRecords = dailyRecords.filter((r) => r.dateKey === todayKey);
  const todayRecord = todayRecords[0] || null;
  const todayCompletedCount = todayRecords.reduce((maxDone, r) => {
    const scoreDone = ['t1', 't2', 't3', 't4', 't5'].filter(
      (k) => r?.scores?.[k] !== null && r?.scores?.[k] !== undefined
    ).length;
    return Math.max(maxDone, r?.completedCount ?? scoreDone, scoreDone);
  }, 0);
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
          <span className="unit-tag">Bumble Bee Chinese Studio · 统编版语文三年级上册</span>
          <h1 className="index-h1">小蜜蜂语文书屋 · 选一课开始吧！</h1>
          <p className="index-sub">
            每一课都配有生字卡片、真人朗读、实时绿红限时朗读打分、4 个词句小游戏，以及田字格手写与小练笔。
            {showEnglish &&
              ' — Welcome to Bumble Bee Chinese Studio! Choose any lesson below to read, play, and write.'}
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

      {/* Featured Daily Homework & Parent Progress Card */}
      <section className="daily-feature-card" aria-label="每日小作业入口">
        <div className="daily-feature-copy">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="unit-tag" style={{ background: 'var(--brand-amber-soft)', color: '#7a4f0c' }}>
              <CalendarCheck size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              每日小作业 · 5 项随机综合复习
            </span>
            {todayCompletedCount >= 5 && todayRecord ? (
              <span className="daily-score-badge great">
                ✓ 今日 5 项已全部完成 · {todayRecord.overallScore} / 100 分
              </span>
            ) : todayCompletedCount > 0 && todayRecord ? (
              <span className="daily-score-badge good">
                进行中：已完成 {todayCompletedCount}/5 项 · 均分 {todayRecord.overallScore} 分
              </span>
            ) : (
              <span className="daily-score-badge pending">今日待完成（5 项）</span>
            )}
          </div>
          <h2 className="daily-feature-title">
            认字 · 词义 · 闯关 · 写字 · 朗读（每项满分 100 分）
          </h2>
          <p className="daily-feature-desc">
            每天从已学课文中自动随机抽题，完成后自动保存每日成绩记录，孩子和家长随时查看进步！
            {showEnglish && ' — Daily 5-task review quiz & saved progress log for kids and parents.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            id="index-open-daily-btn"
            className="btn-primary"
            onClick={onOpenDaily}
          >
            <CalendarCheck size={16} />
            {todayCompletedCount >= 5
              ? '再练一套 / 查看成绩档案'
              : todayCompletedCount > 0
                ? `继续完成今日作业（剩 ${5 - todayCompletedCount} 项）`
                : '开始今日小作业'}
            <ArrowRight size={15} />
          </button>
          {dailyRecords.length > 0 && (
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--brand-green)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <BarChart3 size={14} /> 已累计 {dailyRecords.length} 次记录
            </span>
          )}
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
              const completed = isLessonCompleted(lesson, prog);
              const hasProgress =
                completed || newDone > 0 || writeDone > 0 || gamesDone > 0 || bestRead !== null;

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
                      style={
                        completed
                          ? { background: 'rgba(22, 101, 52, 0.92)', color: '#fff' }
                          : undefined
                      }
                    >
                      {completed ? '✓ 已完成' : lesson.lessonType}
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

                    <div
                      className="lesson-card-footer"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                    >
                      <span
                        className="lesson-card-cta"
                        style={completed ? { color: '#166534' } : undefined}
                      >
                        {completed ? (
                          <>
                            <CheckCircle2 size={15} /> 已完成 · 复习
                          </>
                        ) : hasProgress ? (
                          <>
                            继续学习 <ArrowRight size={15} />
                          </>
                        ) : (
                          <>
                            开始这一课 <ArrowRight size={15} />
                          </>
                        )}
                      </span>

                      {onToggleLessonCompleted && (
                        <button
                          id={`index-toggle-done-${lesson.id}`}
                          className="select-chip"
                          style={{
                            fontSize: 11.5,
                            padding: '3px 9px',
                            background: completed ? '#e7f5ec' : 'var(--bg-surface)',
                            color: completed ? '#166534' : 'var(--ink-muted)',
                            borderColor: completed ? '#a3d9b5' : 'var(--border-subtle)',
                          }}
                          title={
                            completed
                              ? '本课已完成并纳入每日小作业范围（点击可取消手动标记）'
                              : '手动标记本课已完成，并自动加入每日小作业复习范围'
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLessonCompleted(lesson.id);
                          }}
                        >
                          {completed ? '✓ 已纳入作业' : '标记已完成'}
                        </button>
                      )}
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
