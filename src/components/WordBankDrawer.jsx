import { X, Volume2, Trash2, Bookmark } from 'lucide-react';
import { playAudioKey } from '../utils/speech';

export default function WordBankDrawer({ isOpen, onClose, savedWords, showEnglish, onRemoveWord }) {
  if (!isOpen) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="我的生词本">
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bookmark size={18} color="var(--brand-terracotta)" />
            <h2 style={{ margin: 0, fontFamily: 'var(--font-serif-cn)', fontSize: 20 }}>
              我的生词本 ({savedWords.length})
            </h2>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="关闭生词本">
            <X size={16} />
          </button>
        </div>

        {savedWords.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--ink-muted)' }}>
            <p style={{ margin: '0 0 6px', fontSize: 15, color: 'var(--ink-secondary)' }}>
              生词本还是空的哦
            </p>
            <p style={{ margin: 0, fontSize: 13 }}>
              在“先认生字”或“课文精读”里点击书签图标，把想复习的优美词语收藏到这里。
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {savedWords.map((item) => (
              <div key={item.word} className="drawer-word-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span
                      style={{
                        fontFamily: 'var(--font-serif-cn)',
                        fontSize: 20,
                        fontWeight: 700,
                        marginRight: 8,
                      }}
                    >
                      {item.word}
                    </span>
                    <span style={{ fontSize: 13, color: 'var(--brand-terracotta)', fontWeight: 600 }}>
                      {item.pinyin}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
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
                      style={{ width: 28, height: 28 }}
                      title="移出生词本"
                      onClick={() => onRemoveWord(item.word)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--ink-primary)' }}>{item.zh}</div>
                {showEnglish && item.en && (
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{item.en}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
