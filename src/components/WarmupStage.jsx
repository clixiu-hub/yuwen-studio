import { useState } from 'react';
import {
  Volume2,
  Bookmark,
  Check,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { playAudioKey } from '../utils/speech';

export default function WarmupStage({
  lesson,
  showEnglish,
  masteredChars,
  onToggleMastered,
  savedWords,
  onToggleSaveWord,
  onNextStage,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingKey, setPlayingKey] = useState(null);
  const [activeCultureId, setActiveCultureId] = useState(lesson.culturalCards[0]?.id || null);

  const chars = lesson.newCharacters;
  const current = chars[activeIndex];
  const isMastered = masteredChars.includes(current.id);
  const isSaved = savedWords.some((w) => w.word === current.word);
  const activeCulture = lesson.culturalCards.find((c) => c.id === activeCultureId);

  const handlePlay = (audioKey, fallbackText) => {
    playAudioKey(audioKey, {
      fallbackText,
      onStart: () => setPlayingKey(audioKey),
      onEnd: () => setPlayingKey((k) => (k === audioKey ? null : k)),
    });
  };

  const handleKnowAndNext = () => {
    if (!isMastered) {
      onToggleMastered(current.id);
    }
    if (activeIndex < chars.length - 1) {
      const next = chars[activeIndex + 1];
      setActiveIndex(activeIndex + 1);
      handlePlay(next.audioKey, `${next.char}，${next.word}`);
    }
  };

  const allDone = masteredChars.length === chars.length;

  return (
    <section className="stage-panel" aria-label="先认生字">
      <div className="section-heading">
        <div>
          <h2>
            先认 {chars.length} 个新字 · {lesson.isPoetry ? '读音、诗意组词，再去品古诗' : '听读音、看组词，再去读课文'}
          </h2>
          <p>
            一次只看一个字，配释义和常见组词，点击词语就能听读音，熟悉后再读课文轻松很多。
            {showEnglish && ' — Meet each new character with clear meanings, word pairs, and audio.'}
          </p>
        </div>
        <button id="warmup-next-btn" className="btn-primary" onClick={onNextStage}>
          {lesson.isPoetry ? '去品读古诗' : '去读课文'} <ArrowRight size={16} />
        </button>
      </div>

      {/* Compact Character Pill Strip */}
      <div className="char-selector-strip" role="tablist" aria-label={`本课 ${chars.length} 个生字`}>
        {chars.map((item, idx) => {
          const done = masteredChars.includes(item.id);
          return (
            <button
              key={item.id}
              id={`warmup-char-${idx}`}
              role="tab"
              aria-selected={activeIndex === idx}
              className={`char-tile ${activeIndex === idx ? 'active' : ''}`}
              onClick={() => {
                setActiveIndex(idx);
                handlePlay(item.audioKey, `${item.char}，${item.word}`);
              }}
            >
              <span className="char-tile-hanzi">{item.char}</span>
              <span className="char-tile-py">{item.pinyin}</span>
              {done && (
                <span className="char-tile-check" title="已认识">
                  <Check size={11} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Single Calm Spotlight Card with Visual Illustration OR Rice-Paper Calligraphy Card */}
      <article className="warmup-focus-card warmup-focus-visual">
        <div className="warmup-visual-col">
          {current.image ? (
            <>
              <div className="warmup-visual-frame">
                <img
                  src={current.image}
                  alt={`${current.word} 插画：${current.imageCaption}`}
                />
                <div className="warmup-char-overlay">
                  <span className="warmup-overlay-hanzi">{current.char}</span>
                  <span className="warmup-overlay-py">{current.pinyin}</span>
                </div>
              </div>
              <p className="warmup-visual-caption">{current.imageCaption}</p>
            </>
          ) : (
            <div className="warmup-calligraphy-card">
              <div className="warmup-calligraphy-py">{current.pinyin}</div>
              <div className="warmup-calligraphy-grid">
                <span className="warmup-calligraphy-hanzi">{current.char}</span>
              </div>
              <div className="warmup-calligraphy-word">课文词：{current.word}</div>
            </div>
          )}
        </div>

        {/* Right: Audio, Meaning, 常见组词 & Textbook Line */}
        <div className="warmup-char-info">
          <div className="warmup-word-header">
            <div>
              <span className="unit-tag">课文词语</span>
              <div className="warmup-word-title">
                {current.word}
                <span className="warmup-word-py">{current.wordPinyin}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                id="warmup-play-btn"
                className={`btn-primary ${playingKey === current.audioKey ? 'is-playing' : ''}`}
                style={{ padding: '8px 15px', fontSize: 13.5 }}
                onClick={() => handlePlay(current.audioKey, `${current.char}，${current.word}`)}
              >
                <Volume2 size={16} />
                {playingKey === current.audioKey ? '正在朗读…' : `听读音`}
              </button>

              <button
                id="warmup-bookmark-btn"
                className={`btn-icon ${isSaved ? 'saved' : ''}`}
                title={isSaved ? '已加入生词本' : '收藏到生词本'}
                aria-label={`收藏 ${current.word}`}
                onClick={() =>
                  onToggleSaveWord({
                    word: current.word,
                    pinyin: current.wordPinyin,
                    audioKey: current.audioKey,
                    zh: current.meaningZh,
                    en: current.meaningEn,
                  })
                }
              >
                <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          <p className="warmup-meaning-zh">{current.meaningZh}</p>
          {showEnglish && <p className="warmup-meaning-en">{current.meaningEn}</p>}

          {/* Clickable 常见组词 Chips */}
          {current.relatedWords && current.relatedWords.length > 0 && (
            <div className="zuci-block">
              <div className="zuci-label">常见组词（点一点听读音）：</div>
              <div className="chip-row">
                {current.relatedWords.map((rw) => {
                  const isChipPlaying = playingKey === rw.audioKey;
                  return (
                    <button
                      key={rw.text}
                      className={`zuci-chip ${rw.fromText ? 'from-text' : ''} ${
                        isChipPlaying ? 'playing' : ''
                      }`}
                      onClick={() => handlePlay(rw.audioKey, rw.text)}
                    >
                      <Volume2 size={13} />
                      <span className="zuci-word">{rw.text}</span>
                      <span className="zuci-py">{rw.pinyin}</span>
                      {rw.fromText && <span className="zuci-tag">课文词</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="warmup-snippet">
            <Sparkles size={13} color="var(--brand-amber)" style={{ flexShrink: 0 }} />
            <span>课文原句：“{current.snippet}”</span>
          </div>

          <div className="warmup-card-actions">
            <button
              className="btn-secondary"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={15} /> 上一个
            </button>

            <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              {activeIndex + 1} / {chars.length}
            </span>

            {activeIndex < chars.length - 1 ? (
              <button
                id="warmup-know-next-btn"
                className="btn-primary"
                onClick={handleKnowAndNext}
              >
                <Check size={15} /> 认识了，下一个 <ChevronRight size={15} />
              </button>
            ) : (
              <button
                id="warmup-finish-btn"
                className="btn-primary"
                onClick={() => {
                  if (!isMastered) onToggleMastered(current.id);
                  onNextStage();
                }}
              >
                <Check size={15} /> {allDone ? '开始读课文' : '全部认识，去读课文'} <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      </article>

      {/* Compact Cultural Peek (资料袋) */}
      {lesson.culturalCards && lesson.culturalCards.length > 0 && (
      <div className="culture-compact">
        <div className="culture-compact-art">
          <img
            src={lesson.cultureImage || lesson.heroImage}
            alt={`${lesson.title} 课前文化小百科插画`}
          />
        </div>

        <div className="culture-compact-body">
          <span className="unit-tag" style={{ alignSelf: 'flex-start' }}>
            {lesson.cultureBadgeZh || '课前小百科 · 云南民族伙伴'}
          </span>
          <h3 style={{ margin: '6px 0 10px', fontFamily: 'var(--font-serif-cn)', fontSize: 19 }}>
            {lesson.cultureTitleZh || '点一点，认识课文第一段里的 4 个民族'}
          </h3>

          <div className="chip-row">
            {lesson.culturalCards.map((card) => (
              <button
                key={card.id}
                className={`select-chip ${activeCultureId === card.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveCultureId(card.id);
                  handlePlay(card.audioKey, `${card.name}。${card.descZh}`);
                }}
              >
                {card.name} · {card.highlight}
              </button>
            ))}
          </div>

          {activeCulture && (
            <div className="culture-peek-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <strong style={{ fontFamily: 'var(--font-serif-cn)', fontSize: 17, color: activeCulture.accent }}>
                    {activeCulture.name}
                  </strong>
                  <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginLeft: 8 }}>
                    {activeCulture.pinyin}
                    {showEnglish ? ` · ${activeCulture.en}` : ''}
                  </span>
                </div>
                <button
                  className="btn-icon"
                  style={{ width: 30, height: 30 }}
                  aria-label={`朗读 ${activeCulture.name}`}
                  onClick={() => handlePlay(activeCulture.audioKey, activeCulture.descZh)}
                >
                  <Volume2 size={14} />
                </button>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--ink-primary)' }}>
                {activeCulture.descZh}
              </p>
              {showEnglish && (
                <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  {activeCulture.descEn}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
