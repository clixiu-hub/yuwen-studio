import { useState, useEffect, useRef } from 'react';
import HanziWriter from 'hanzi-writer';
import {
  Play,
  PenTool,
  HelpCircle,
  Volume2,
  Check,
  Sparkles,
  RotateCcw,
  Save,
  Trash2,
  Eye,
  BookOpen,
} from 'lucide-react';
import { playAudioKey, speakChinese } from '../utils/speech';
import { ALL_HANZI_DATA } from '../data/hanziRegistry';

export default function WritingStage({
  lesson,
  showEnglish,
  masteredChars,
  onMarkCharMastered,
  journalEntries,
  onSaveJournalEntry,
  onDeleteJournalEntry,
}) {
  const hasWritingChars = (lesson.writingChars?.length || 0) > 0;
  const [activeTab, setActiveTab] = useState(hasWritingChars ? 'hanzi' : 'composition');

  // --- Part A: Tianzige Hanzi Dictation State ---
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [writerMode, setWriterMode] = useState('dictation'); // 'dictation' | 'watch'
  const [sessionSolved, setSessionSolved] = useState({});
  const [quizStatus, setQuizStatus] = useState('');
  const [strokeCount, setStrokeCount] = useState(null);

  const svgHostRef = useRef(null);
  const writerRef = useRef(null);
  const activeItem = hasWritingChars ? lesson.writingChars[selectedIdx] : null;
  const activeRevealed =
    Boolean(activeItem) &&
    (writerMode === 'watch' || Boolean(sessionSolved[activeItem.char]));

  useEffect(() => {
    if (activeTab !== 'hanzi' || !svgHostRef.current || !activeItem) return;

    svgHostRef.current.innerHTML = '';
    setQuizStatus(
      writerMode === 'watch'
        ? '点击“重播笔顺”观察每一笔的书写方向。'
        : `听写模式：请听读音，默写出“${activeItem.dictationPrompt} (${activeItem.pinyin})”中的汉字！`
    );

    const charJson = ALL_HANZI_DATA[activeItem.char];
    setStrokeCount(charJson?.strokes?.length || null);

    const writer = HanziWriter.create(svgHostRef.current, activeItem.char, {
      width: 260,
      height: 260,
      padding: 18,
      showOutline: writerMode === 'watch',
      showCharacter: writerMode === 'watch',
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 240,
      strokeColor: '#1f2a24',
      radicalColor: '#2b6751',
      outlineColor: '#d9d0c1',
      drawingColor: '#2b6751',
      drawingWidth: 16,
      showHintAfterMisses: 2,
      highlightOnComplete: true,
      charDataLoader: (char, onComplete, onError) => {
        const localData = ALL_HANZI_DATA[char];
        if (localData) {
          onComplete(localData);
        } else {
          onError?.(new Error(`Missing stroke data for ${char}`));
        }
      },
    });

    writerRef.current = writer;

    if (writerMode === 'watch') {
      writer.animateCharacter();
    } else {
      writer.quiz({
        onMistake: () => {
          setQuizStatus('这一笔的方向或顺序有点偏差，再试一次（错两次会自动提示笔顺）！');
        },
        onCorrectStroke: (data) => {
          setQuizStatus(
            `写得真稳！已完成 ${data.strokeNum + 1} 笔，还剩 ${data.strokesRemaining} 笔。`
          );
        },
        onComplete: (summary) => {
          const perfect = summary.totalMistakes === 0;
          setSessionSolved((prev) => ({ ...prev, [activeItem.char]: true }));
          setQuizStatus(
            perfect
              ? `满分通关！“${activeItem.char}”（${activeItem.word}）一气呵成，零失误！`
              : `完成啦！“${activeItem.char}”（${activeItem.word}）一共只小失误了 ${summary.totalMistakes} 次，越来越熟练！`
          );
          onMarkCharMastered(activeItem.char);
          playAudioKey(activeItem.audioKey, { fallbackText: `${activeItem.char}，${activeItem.word}` });
        },
      });
    }

    return () => {
      writerRef.current = null;
    };
  }, [activeTab, activeItem, writerMode, onMarkCharMastered]);

  const handleReplay = () => {
    if (!writerRef.current || !activeItem) return;
    if (writerMode === 'watch') {
      writerRef.current.animateCharacter();
    } else {
      setSessionSolved((prev) => {
        const next = { ...prev };
        delete next[activeItem.char];
        return next;
      });
      writerRef.current.quiz({
        onMistake: () => setQuizStatus('注意起笔位置与方向，再试一次哦！'),
        onCorrectStroke: (data) =>
          setQuizStatus(`已完成 ${data.strokeNum + 1} 笔，还剩 ${data.strokesRemaining} 笔。`),
        onComplete: (summary) => {
          setSessionSolved((prev) => ({ ...prev, [activeItem.char]: true }));
          setQuizStatus(
            summary.totalMistakes === 0
              ? `满分通关！“${activeItem.char}”（${activeItem.word}）写得非常端正！`
              : `写完啦！“${activeItem.char}”（${activeItem.word}）失误 ${summary.totalMistakes} 次，继续加油！`
          );
          onMarkCharMastered(activeItem.char);
        },
      });
      setQuizStatus(`已重置田字格，请重新听写“${activeItem.dictationPrompt} (${activeItem.pinyin})”！`);
    }
  };

  const handleDictationPeek = () => {
    if (!writerRef.current) return;
    writerRef.current.showOutline();
    setTimeout(() => {
      if (writerMode === 'dictation') {
        writerRef.current?.hideOutline();
      }
    }, 1400);
  };

  // --- Part B: Guided Mini-Writing State ---
  const studio = lesson.writingStudio;
  const [selectedPlace, setSelectedPlace] = useState(studio.places[0]);
  const [selectedTime, setSelectedTime] = useState(studio.times[1]);
  const [draft, setDraft] = useState('');
  const [showSample, setShowSample] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const insertBoostChip = (chipText) => {
    const clean = chipText.replace(/……/g, '');
    setDraft((prev) => (prev ? `${prev}${clean}` : `${selectedTime.replace(/……/g, '')}，${selectedPlace}${clean}`));
  };

  const handleSaveEntry = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSaveJournalEntry({
      id: `entry-${Date.now()}`,
      place: selectedPlace,
      time: selectedTime,
      text: trimmed,
      date: new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }),
    });
    setDraft('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  };

  return (
    <section className="stage-panel" aria-label="写字与小练笔">
      <div className="section-heading">
        <div>
          <h2>
            {hasWritingChars ? '写字与小练笔 · 田字格听写 + 创意表达' : '小练笔 · 读后创意表达'}
          </h2>
          <p>
            {hasWritingChars
              ? `听读音、看拼音默写本课全部 ${lesson.writingChars.length} 个一类字（写对后自动揭晓汉字），再用学过的好词写一段小短文。`
              : '本课是略读课文，不用写一类字，直接用学到的好词好句来写一段属于自己的小故事吧！'}
            {showEnglish &&
              (hasWritingChars
                ? ` — Dictation practice for all ${lesson.writingChars.length} required writing characters (hidden until written) plus creative writing.`
                : ' — Extensive-reading lesson: jump straight into creative writing with your new expressions!')}
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="subtab-row">
        {hasWritingChars && (
          <button
            id="writing-tab-hanzi"
            className={`btn-secondary ${activeTab === 'hanzi' ? 'active' : ''}`}
            onClick={() => setActiveTab('hanzi')}
          >
            <PenTool size={15} /> 田字格听写 ({masteredChars.length}/{lesson.writingChars.length})
          </button>
        )}
        <button
          id="writing-tab-composition"
          className={`btn-secondary ${activeTab === 'composition' ? 'active' : ''}`}
          onClick={() => setActiveTab('composition')}
        >
          <BookOpen size={15} /> {studio.tabTitleZh || '小练笔：我的学校'} ({journalEntries.length} 篇习作)
        </button>
      </div>

      {/* PART A: Tianzige Hanzi Dictation Studio */}
      {activeTab === 'hanzi' && hasWritingChars && activeItem && (
        <div className="challenge-card">
          {/* Numbered-only progress strip (1..N) — ZERO characters or pinyin shown above! */}
          <div
            id="writing-progress-dots"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 16,
            }}
            role="tablist"
            aria-label="本课听写进度"
          >
            {lesson.writingChars.map((item, idx) => {
              const isDone = masteredChars.includes(item.char);
              const isCurrent = selectedIdx === idx;
              return (
                <button
                  key={item.char}
                  role="tab"
                  aria-selected={isCurrent}
                  className={`select-chip ${isCurrent ? 'active' : ''}`}
                  style={{
                    minWidth: 40,
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: 13,
                    background: isCurrent
                      ? 'var(--brand-green)'
                      : isDone
                        ? '#e7f5ec'
                        : 'var(--bg-surface)',
                    color: isCurrent
                      ? '#fff'
                      : isDone
                        ? '#166534'
                        : 'var(--ink-secondary)',
                    borderColor: isCurrent
                      ? 'var(--brand-green)'
                      : isDone
                        ? '#86cb9f'
                        : 'var(--border-subtle)',
                  }}
                  title={isDone ? `第 ${idx + 1} 字：已掌握` : `第 ${idx + 1} 字：待听写`}
                  onClick={() => setSelectedIdx(idx)}
                >
                  {isDone ? `✓ ${idx + 1}` : `${idx + 1}`}
                </button>
              );
            })}
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginLeft: 4 }}>
              已掌握 {masteredChars.length} / {lesson.writingChars.length} 字
            </span>
          </div>

          <div className="hanzi-studio-grid">
            {/* Left: Interactive Tianzige Canvas */}
            <div className="tianzige-wrapper">
              <div className="mode-pills">
                <button
                  id="hanzi-mode-dictation"
                  className={`btn-secondary ${writerMode === 'dictation' ? 'active' : ''}`}
                  style={{ padding: '7px 14px', fontSize: 12.5 }}
                  onClick={() => {
                    setWriterMode('dictation');
                    playAudioKey(activeItem.audioKey, { fallbackText: activeItem.word });
                  }}
                >
                  <HelpCircle size={13} /> 听写挑战
                </button>
                <button
                  id="hanzi-mode-watch"
                  className={`btn-secondary ${writerMode === 'watch' ? 'active' : ''}`}
                  style={{ padding: '7px 14px', fontSize: 12.5 }}
                  onClick={() => setWriterMode('watch')}
                >
                  <Play size={13} /> 看笔顺示范
                </button>
              </div>

              <div className="tianzige-box" aria-label="田字格手写区">
                <div ref={svgHostRef} className="tianzige-svg-host" />
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button className="btn-secondary" style={{ padding: '7px 13px', fontSize: 12.5 }} onClick={handleReplay}>
                  <RotateCcw size={13} /> {writerMode === 'watch' ? '重播笔顺' : '重写一遍'}
                </button>
              </div>

              <div
                className={`status-toast ${
                  quizStatus.includes('满分') || quizStatus.includes('完成啦') || quizStatus.includes('写完啦')
                    ? 'success'
                    : 'info'
                }`}
                style={{ width: '100%' }}
              >
                {quizStatus}
              </div>
            </div>

            {/* Right: Dictation Prompt (No spelling spoilers until written!) */}
            <div className="char-detail-panel">
              <div className="char-detail-head">
                <div className="char-big-meta">
                  <span className="char-big-word">
                    {activeRevealed ? activeItem.char : activeItem.dictationPrompt}
                  </span>
                  <span className="char-big-py">{activeItem.pinyin}</span>
                  {showEnglish && (
                    <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}>
                      {activeItem.en}
                    </span>
                  )}
                </div>
                <button
                  id="writing-play-audio-btn"
                  className="btn-secondary"
                  onClick={() =>
                    playAudioKey(activeItem.audioKey, {
                      fallbackText: `${activeItem.char}，${activeItem.word}`,
                    })
                  }
                >
                  <Volume2 size={15} /> 听读音
                </button>
              </div>

              <div className="char-props">
                {activeRevealed && (
                  <span className="char-prop-pill">
                    部首：<strong>{activeItem.radical}</strong>
                  </span>
                )}
                <span className="char-prop-pill">
                  结构：<strong>{activeItem.structure}</strong>
                </span>
                {strokeCount && (
                  <span className="char-prop-pill">
                    总笔画：<strong>{strokeCount} 画</strong>
                  </span>
                )}
                <span className="char-prop-pill">
                  {activeRevealed ? (
                    <>
                      课文组词：<strong>{activeItem.word}</strong>
                    </>
                  ) : (
                    <>
                      词语提示：<strong>{activeItem.dictationPrompt}</strong>
                    </>
                  )}
                </span>
              </div>

              {activeRevealed && activeItem.tipZh && (
                <div
                  style={{
                    marginTop: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-surface)',
                    fontSize: 13,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  💡 书写要点：{activeItem.tipZh}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 10,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <button
                  className="btn-secondary"
                  disabled={selectedIdx === 0}
                  onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
                >
                  上一个字
                </button>
                <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                  第 {selectedIdx + 1} / {lesson.writingChars.length} 个一类字
                </span>
                <button
                  className="btn-primary"
                  onClick={() =>
                    setSelectedIdx((i) => (i + 1) % lesson.writingChars.length)
                  }
                >
                  下一个字
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PART B: Guided Mini-Writing Studio */}
      {activeTab === 'composition' && (
        <div className="challenge-card writing-builder">
          <div>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif-cn)', fontSize: 21 }}>
              {studio.promptTitleZh}
              {showEnglish && (
                <span style={{ fontSize: 14, color: 'var(--ink-muted)', marginLeft: 10, fontFamily: 'var(--font-sans)' }}>
                  {studio.promptTitleEn}
                </span>
              )}
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-secondary)' }}>
              {studio.instructionZh}
            </p>
            {showEnglish && (
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                {studio.instructionEn}
              </p>
            )}
          </div>

          {/* Scene & Time Pickers */}
          <div>
            <div className="chip-group-label">
              {studio.placeLabelZh || '1. 选择一个你熟悉的场景'}
            </div>
            <div className="chip-row">
              {studio.places.map((p) => (
                <button
                  key={p}
                  className={`select-chip ${selectedPlace === p ? 'active' : ''}`}
                  onClick={() => setSelectedPlace(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="chip-group-label">
              {studio.timeLabelZh || '2. 选择一个时刻'}
            </div>
            <div className="chip-row">
              {studio.times.map((t) => (
                <button
                  key={t}
                  className={`select-chip ${selectedTime === t ? 'active' : ''}`}
                  onClick={() => setSelectedTime(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Literary Boost Chips */}
          <div>
            <div className="chip-group-label">
              3. 点一点“新鲜感词句加速器”，把本课好词好句放进你的段落里：
            </div>
            <div className="chip-row">
              {(studio.boostChips || []).map((chip) => {
                const chipText = typeof chip === 'string' ? chip : chip.text;
                const chipHint = typeof chip === 'string' ? '' : chip.hint;
                const keyText = chipText.replace(/……/g, '');
                const isUsed = draft.includes(keyText);
                return (
                  <button
                    key={chipText}
                    className={`boost-chip ${isUsed ? 'used' : ''}`}
                    onClick={() => insertBoostChip(chipText)}
                    title={chipHint}
                  >
                    {isUsed ? <Check size={13} /> : <Sparkles size={12} />}
                    {chipText}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editor */}
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <span className="chip-group-label" style={{ marginBottom: 0 }}>
                4. 写下你的小片段（当前场景：{selectedTime} · {selectedPlace}）
              </span>
              <button
                className="btn-secondary"
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={() => setShowSample((s) => !s)}
              >
                <Eye size={13} /> {showSample ? '收起范例' : '看一看小范例'}
              </button>
            </div>

            {showSample && (
              <div
                className="exam-tip-box"
                style={{ marginBottom: 12, background: 'var(--bg-sage-tint)', borderLeftColor: 'var(--brand-green)' }}
              >
                <div className="exam-tip-title" style={{ color: 'var(--brand-green)' }}>
                  小范例参考
                </div>
                <p style={{ margin: 0, fontFamily: 'var(--font-serif-cn)', fontSize: 15.5 }}>
                  {studio.modelSampleZh || studio.sampleZh}
                </p>
                {showEnglish && (studio.modelSampleEn || studio.sampleEn) && (
                  <p style={{ margin: '5px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    {studio.modelSampleEn || studio.sampleEn}
                  </p>
                )}
              </div>
            )}

            <textarea
              id="mini-writing-input"
              className="writing-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`例如：${selectedTime.replace(/……/g, '')}，${selectedPlace}……`}
            />

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 10,
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                已写 <strong>{draft.trim().length}</strong> 字
                {savedNotice && (
                  <span style={{ color: 'var(--brand-green)', marginLeft: 10, fontWeight: 600 }}>
                    ✓ 已保存到我的习作本！
                  </span>
                )}
              </span>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn-secondary"
                  disabled={!draft.trim()}
                  onClick={() => speakChinese(draft.trim(), { rate: 0.9 })}
                >
                  <Volume2 size={15} /> 听一听我写的
                </button>
                <button
                  id="save-writing-btn"
                  className="btn-primary"
                  disabled={!draft.trim()}
                  onClick={handleSaveEntry}
                >
                  <Save size={15} /> 保存到习作本
                </button>
              </div>
            </div>
          </div>

          {/* Saved Journal Entries */}
          {journalEntries.length > 0 && (
            <div className="journal-list">
              <h4 style={{ margin: '8px 0 0', fontFamily: 'var(--font-serif-cn)', fontSize: 17 }}>
                我的习作本 ({journalEntries.length})
              </h4>
              {journalEntries.map((entry) => (
                <div key={entry.id} className="journal-entry">
                  <div className="journal-entry-head">
                    <span>
                      <strong>{entry.place}</strong> · {entry.time} · {entry.date}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        title="朗读习作"
                        onClick={() => speakChinese(entry.text, { rate: 0.9 })}
                      >
                        <Volume2 size={13} />
                      </button>
                      <button
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        title="删除"
                        onClick={() => onDeleteJournalEntry(entry.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p className="journal-entry-text">{entry.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
