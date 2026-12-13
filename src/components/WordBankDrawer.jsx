import { useState, useMemo } from 'react';
import { X, Volume2, Trash2, Bookmark, Sparkles, Check } from 'lucide-react';
import { playAudioKey } from '../utils/speech';

const SOURCE_META = {
  reading: { label: '📖 朗读易错', bg: '#fce8e4', color: '#9e3320' },
  game: { label: '🎮 游戏错题', bg: '#fef3d8', color: '#8a5808' },
  homework: { label: '📅 作业错题', bg: '#e8effc', color: '#274b8c' },
  manual: { label: '🔖 手动收藏', bg: '#e6f2ec', color: '#1f5742' },
};

export default function WordBankDrawer({
  isOpen,
  onClose,
  savedWords,
  showEnglish,
  onRemoveWord,
  onClearAll,
}) {
  const [filter, setFilter] = useState('all'); // 'all' | 'reading' | 'quiz' | 'manual'
  const [confirmClear, setConfirmClear] = useState(false);

  const counts = useMemo(() => {
    let reading = 0;
    let quiz = 0;
    let manual = 0;
    for (const w of savedWords) {
      const src = w.source || 'manual';
      if (src === 'reading') reading += 1;
      else if (src === 'game' || src === 'homework') quiz += 1;
      else manual += 1;
    }
    return { all: savedWords.length, reading, quiz, manual };
  }, [savedWords]);

  const filtered = useMemo(() => {
    return savedWords.filter((w) => {
      const src = w.source || 'manual';
      if (filter === 'all') return true;
      if (filter === 'reading') return src === 'reading';
      if (filter === 'quiz') return src === 'game' || src === 'homework';
      return src === 'manual';
    });
  }, [savedWords, filter]);

  if (!isOpen) return null;

  return (
    <div
      className="drawer-backdrop"
      onClick={() => {
        setConfirmClear(false);
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="我的生词本"
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bookmark size={18} color="var(--brand-terracotta)" />
            <h2 style={{ margin: 0, fontFamily: 'var(--font-serif-cn)', fontSize: 20 }}>
              我的生词本 ({savedWords.length})
            </h2>
          </div>
          <button
            className="btn-icon"
            onClick={() => {
              setConfirmClear(false);
              onClose();
            }}
            aria-label="关闭生词本"
          >
            <X size={16} />
          </button>
        </div>

        {/* Auto-collect explanation banner */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            padding: '9px 12px',
            marginBottom: 12,
            borderRadius: 10,
            background: '#fdf7ea',
            border: '1px solid rgba(184, 122, 30, 0.25)',
            fontSize: 12.5,
            color: '#6b4a12',
            lineHeight: 1.5,
          }}
        >
          <Sparkles size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            已开启<strong>智能自动收录</strong>：在<strong>朗读打分</strong>中标红的易错字、<strong>词句小游戏</strong>和<strong>每日小作业</strong>中答错的词，都会自动记到这里；学会后点「✓」就能移出！
          </span>
        </div>

        {/* Filter Tabs */}
        {savedWords.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: `全部 (${counts.all})` },
                { id: 'reading', label: `📖 朗读 (${counts.reading})` },
                { id: 'quiz', label: `🎮 游戏/作业 (${counts.quiz})` },
                { id: 'manual', label: `🔖 收藏 (${counts.manual})` },
              ].map((t) => (
                <button
                  key={t.id}
                  className={`select-chip ${filter === t.id ? 'active' : ''}`}
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={() => setFilter(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {onClearAll && (
              confirmClear ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="select-chip"
                    style={{ fontSize: 11.5, color: '#a52a2a', borderColor: '#d98a8a' }}
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                  >
                    确认清空
                  </button>
                  <button
                    className="select-chip"
                    style={{ fontSize: 11.5 }}
                    onClick={() => setConfirmClear(false)}
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  className="select-chip"
                  style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}
                  onClick={() => setConfirmClear(true)}
                >
                  清空全部
                </button>
              )
            )}
          </div>
        )}

        {savedWords.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--ink-muted)' }}>
            <p style={{ margin: '0 0 6px', fontSize: 15, color: 'var(--ink-secondary)', fontWeight: 600 }}>
              生词本还是空的哦！
            </p>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6 }}>
              在朗读打分、词句小游戏或每日小作业中遇到读错或答错的字词，都会自动收入这里；也可以随时点 🔖 书签手动收藏喜欢的词语。
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--ink-muted)', fontSize: 13.5 }}>
            这个分类里还没有生词哦，点“全部”看看吧！
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((item) => {
              const meta = SOURCE_META[item.source || 'manual'] || SOURCE_META.manual;
              return (
                <div key={item.word} className="drawer-word-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
                      <span
                        style={{
                          fontFamily: 'var(--font-serif-cn)',
                          fontSize: 20,
                          fontWeight: 700,
                        }}
                      >
                        {item.word}
                      </span>
                      {item.pinyin && (
                        <span style={{ fontSize: 13, color: 'var(--brand-terracotta)', fontWeight: 600 }}>
                          {item.pinyin}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        title="听读音"
                        onClick={() => playAudioKey(item.audioKey, { fallbackText: item.word })}
                      >
                        <Volume2 size={13} />
                      </button>
                      <button
                        className="btn-icon"
                        style={{ width: 28, height: 28, color: 'var(--brand-green)' }}
                        title="我学会了，移出生词本"
                        onClick={() => onRemoveWord(item.word)}
                      >
                        <Check size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Source badge + Lesson tag + Miss count */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 2 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: meta.bg,
                        color: meta.color,
                      }}
                    >
                      {meta.label}
                    </span>
                    {item.lessonLabel && (
                      <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{item.lessonLabel}</span>
                    )}
                    {item.missCount > 1 && (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: 999,
                          background: '#fde8e8',
                          color: '#a32828',
                        }}
                      >
                        易错 ×{item.missCount}
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: 13.5, color: 'var(--ink-primary)', marginTop: 2 }}>{item.zh}</div>
                  {showEnglish && item.en && (
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{item.en}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
