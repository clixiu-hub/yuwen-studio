import { useState, useMemo } from 'react';
import { CheckCircle2, RotateCcw, Sparkles, Volume2, ArrowRight, Trophy } from 'lucide-react';
import { playAudioKey } from '../utils/speech';
import { getCharPinyin } from '../utils/autoNotebook';

export default function ChallengeStage({
  lesson,
  showEnglish,
  challengeStats,
  onUpdateChallengeStats,
  onAutoSaveWords,
  onNextStage,
}) {
  const [activeSubtab, setActiveSubtab] = useState('wordMeaning');
  const lessonLabel = `第${lesson.lessonNumber}课《${lesson.title}》`;

  // --- Subtab 0: Word Meaning Quiz (词义猜猜猜) ---
  const wordMeanings = lesson.challenges.wordMeanings || [];
  const [wordMeaningAnswers, setWordMeaningAnswers] = useState({});

  const handleWordMeaningPick = (q, optId) => {
    const next = { ...wordMeaningAnswers, [q.id]: optId };
    setWordMeaningAnswers(next);
    if (optId === q.answer) {
      playAudioKey(q.audioKey, { fallbackText: q.word });
    } else if (onAutoSaveWords) {
      const correctOpt = (q.options || []).find((o) => o.id === q.answer);
      onAutoSaveWords({
        word: q.word,
        pinyin: q.pinyin || getCharPinyin(q.word),
        audioKey: q.audioKey || null,
        zh: correctOpt ? correctOpt.text : q.feedbackZh || '',
        en: q.feedbackEn || '',
        source: 'game',
        lessonLabel,
      });
    }
    const allCorrect =
      wordMeanings.length > 0 && wordMeanings.every((item) => next[item.id] === item.answer);
    if (allCorrect) {
      onUpdateChallengeStats('wordMeaning', true);
    }
  };

  const resetWordMeanings = () => {
    setWordMeaningAnswers({});
  };

  // --- Subtab 1: Collocation / Poetry Line Matching ---
  const rightChoices = useMemo(() => {
    const items = [...lesson.challenges.collocations];
    if (items.length === 6) {
      return [items[2], items[5], items[0], items[4], items[1], items[3]];
    }
    // Generic deterministic reorder so left and right never align trivially
    const half = Math.ceil(items.length / 2);
    return [...items.slice(half), ...items.slice(0, half).reverse()];
  }, [lesson]);

  const [selectedLeft, setSelectedLeft] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [wrongPair, setWrongPair] = useState(null);

  const handleLeftClick = (item) => {
    if (matchedIds.includes(item.id)) return;
    setSelectedLeft(item.id);
    setWrongPair(null);
  };

  const handleRightClick = (rightItem) => {
    if (matchedIds.includes(rightItem.id) || !selectedLeft) return;
    if (selectedLeft === rightItem.id) {
      const next = [...matchedIds, rightItem.id];
      setMatchedIds(next);
      setSelectedLeft(null);
      setWrongPair(null);
      playAudioKey(rightItem.audioKey, {
        fallbackText: `${rightItem.left}${rightItem.right}`,
      });
      if (next.length === lesson.challenges.collocations.length) {
        onUpdateChallengeStats('collocations', true);
      }
    } else {
      setWrongPair({ left: selectedLeft, right: rightItem.id });
      const targetPair = lesson.challenges.collocations.find((c) => c.id === selectedLeft);
      if (targetPair && onAutoSaveWords) {
        const phrase = `${targetPair.left}${targetPair.right}`;
        onAutoSaveWords({
          word: phrase,
          pinyin: getCharPinyin(phrase),
          audioKey: targetPair.audioKey || null,
          zh: `正确搭配：${targetPair.left} + ${targetPair.right}`,
          en: '',
          source: 'game',
          lessonLabel,
        });
      }
      setTimeout(() => setWrongPair(null), 500);
    }
  };

  const resetCollocations = () => {
    setSelectedLeft(null);
    setMatchedIds([]);
    setWrongPair(null);
  };

  // --- Subtab 2: Look-Alike Character Traps (形近字) ---
  const [lookAlikeAnswers, setLookAlikeAnswers] = useState({});

  const handleLookAlikePick = (q, opt) => {
    const next = { ...lookAlikeAnswers, [q.id]: opt };
    setLookAlikeAnswers(next);
    if (opt === q.answer) {
      playAudioKey(q.audioKey, {
        fallbackText: `${q.sentenceBefore}${opt}${q.sentenceAfter}`,
      });
    } else if (onAutoSaveWords) {
      onAutoSaveWords({
        word: q.answer,
        pinyin: getCharPinyin(q.answer),
        audioKey: q.audioKey || null,
        zh: q.explanationZh || `易混字：${q.sentenceBefore}【${q.answer}】${q.sentenceAfter}`,
        en: q.explanationEn || '',
        source: 'game',
        lessonLabel,
      });
    }
    const allCorrect = lesson.challenges.lookAlikes.every(
      (item) => next[item.id] === item.answer
    );
    if (allCorrect) {
      onUpdateChallengeStats('lookAlikes', true);
    }
  };

  // --- Subtab 3: Author's Craft & Comprehension ---
  const [compAnswers, setCompAnswers] = useState({});

  const handleCompPick = (q, optId) => {
    const next = { ...compAnswers, [q.id]: optId };
    setCompAnswers(next);
    const allCorrect = lesson.challenges.comprehension.every(
      (item) => next[item.id] === item.answer
    );
    if (allCorrect) {
      onUpdateChallengeStats('comprehension', true);
    }
  };

  const wordMeaningScore = wordMeanings.filter(
    (q) => wordMeaningAnswers[q.id] === q.answer
  ).length;
  const lookAlikeScore = lesson.challenges.lookAlikes.filter(
    (q) => lookAlikeAnswers[q.id] === q.answer
  ).length;
  const compScore = lesson.challenges.comprehension.filter(
    (q) => compAnswers[q.id] === q.answer
  ).length;

  return (
    <section className="stage-panel" aria-label="词句小游戏">
      <div className="section-heading">
        <div>
          <h2>词句小游戏 · 边玩边回味课文</h2>
          <p>
            通过词义猜猜猜、词语搭配、火眼金睛辨字形、品读妙句四个小游戏，加深对课文词句的理解。
            {showEnglish && ' — Play with word meanings, vivid collocations, look-alike characters, and story craft.'}
          </p>
        </div>
        <button id="challenge-next-btn" className="btn-primary" onClick={onNextStage}>
          去写字与练笔 <ArrowRight size={16} />
        </button>
      </div>

      {/* Sub-Challenge Tabs */}
      <div className="subtab-row">
        <button
          id="subtab-wordmeaning"
          className={`btn-secondary ${activeSubtab === 'wordMeaning' ? 'active' : ''}`}
          onClick={() => setActiveSubtab('wordMeaning')}
        >
          {challengeStats.wordMeaning ? <CheckCircle2 size={15} /> : <Sparkles size={15} />}
          词义猜猜猜 ({wordMeaningScore}/{wordMeanings.length})
        </button>
        <button
          id="subtab-collocations"
          className={`btn-secondary ${activeSubtab === 'collocations' ? 'active' : ''}`}
          onClick={() => setActiveSubtab('collocations')}
        >
          {challengeStats.collocations ? <CheckCircle2 size={15} /> : <Sparkles size={15} />}
          {lesson.isPoetry ? '诗句连一连' : '词语搭配'} ({matchedIds.length}/{lesson.challenges.collocations.length})
        </button>
        <button
          id="subtab-lookalikes"
          className={`btn-secondary ${activeSubtab === 'lookAlikes' ? 'active' : ''}`}
          onClick={() => setActiveSubtab('lookAlikes')}
        >
          {challengeStats.lookAlikes ? <CheckCircle2 size={15} /> : <Sparkles size={15} />}
          火眼金睛 ({lookAlikeScore}/{lesson.challenges.lookAlikes.length})
        </button>
        <button
          id="subtab-comprehension"
          className={`btn-secondary ${activeSubtab === 'comprehension' ? 'active' : ''}`}
          onClick={() => setActiveSubtab('comprehension')}
        >
          {challengeStats.comprehension ? <CheckCircle2 size={15} /> : <Sparkles size={15} />}
          品读妙句 ({compScore}/{lesson.challenges.comprehension.length})
        </button>
      </div>

      {/* Subtab 0: Word Meaning Quiz (词义猜猜猜) */}
      {activeSubtab === 'wordMeaning' && (
        <div className="challenge-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 16,
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-serif-cn)', fontSize: 20 }}>
                词义猜猜猜 · 选出词语的正确意思
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                根据刚学过的课文和原句线索，为每个词语挑出最准确的解释！
                {showEnglish && ' — Pick the right explanation for each vocabulary word from the lesson.'}
              </p>
            </div>
            <button className="btn-secondary" onClick={resetWordMeanings}>
              <RotateCcw size={14} /> 重新玩
            </button>
          </div>

          <div className="quiz-list">
            {wordMeanings.map((q, idx) => {
              const picked = wordMeaningAnswers[q.id];
              const isCorrect = picked === q.answer;
              const parts = q.contextZh.split(/【|】/);

              return (
                <div key={q.id} className="quiz-item">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      marginBottom: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
                        第 {idx + 1} 题
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-serif-cn)',
                          fontSize: 24,
                          fontWeight: 700,
                          color: 'var(--brand-green)',
                        }}
                      >
                        {q.word}
                      </span>
                      <span
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--brand-terracotta)',
                        }}
                      >
                        {q.pinyin}
                      </span>
                    </div>

                    <button
                      className="btn-secondary"
                      style={{ padding: '4px 11px', fontSize: 12.5 }}
                      title={`听“${q.word}”的读音`}
                      onClick={() => playAudioKey(q.audioKey, { fallbackText: q.word })}
                    >
                      <Volume2 size={13} /> 听读音
                    </button>
                  </div>

                  <p
                    style={{
                      margin: '0 0 12px',
                      fontSize: 14.5,
                      color: 'var(--ink-secondary)',
                      fontFamily: 'var(--font-serif-cn)',
                    }}
                  >
                    课文原句：“
                    {parts.map((part, pIdx) =>
                      pIdx === 1 ? (
                        <strong
                          key={pIdx}
                          style={{
                            color: 'var(--brand-terracotta)',
                            background: 'var(--bg-terracotta-tint)',
                            padding: '1px 5px',
                            borderRadius: 5,
                          }}
                        >
                          {part}
                        </strong>
                      ) : (
                        <span key={pIdx}>{part}</span>
                      )
                    )}
                    ”
                  </p>

                  <div className="comp-options">
                    {q.options.map((opt) => {
                      let cls = 'comp-option-btn';
                      if (picked === opt.id) {
                        cls += opt.id === q.answer ? ' correct' : ' wrong';
                      }
                      return (
                        <button
                          key={opt.id}
                          className={cls}
                          onClick={() => handleWordMeaningPick(q, opt.id)}
                        >
                          <strong style={{ marginRight: 8 }}>{opt.id.toUpperCase()}.</strong>
                          {opt.text}
                        </button>
                      );
                    })}
                  </div>

                  {picked && (
                    <div className={`feedback-banner ${isCorrect ? 'ok' : 'retry'}`}>
                      {isCorrect
                        ? q.feedbackZh
                        : `再想想课文里“${q.word}”出现的画面，换一个选项试试看！`}
                      {isCorrect && showEnglish && (
                        <div style={{ marginTop: 4, opacity: 0.85 }}>{q.feedbackEn}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {wordMeanings.length > 0 && wordMeaningScore === wordMeanings.length && (
            <div
              className="feedback-banner ok"
              style={{
                marginTop: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <span>
                <Trophy size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                太棒了！本课 8 个重点词语的意思全部理解透彻啦！
              </span>
              <button
                className="btn-primary"
                style={{ padding: '7px 14px', fontSize: 13 }}
                onClick={() => setActiveSubtab('collocations')}
              >
                玩下一个游戏 <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Subtab 1: Collocations */}
      {activeSubtab === 'collocations' && (
        <div className="challenge-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-serif-cn)', fontSize: 20 }}>
                词语搭配连一连
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                先点左边一个修饰词，再点右边对应的事物，把课文里的优美短语配对成功！
              </p>
            </div>
            <button className="btn-secondary" onClick={resetCollocations}>
              <RotateCcw size={14} /> 重新玩
            </button>
          </div>

          <div className="match-columns">
            <div className="match-col">
              {lesson.challenges.collocations.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                const isSelected = selectedLeft === item.id;
                const isWrong = wrongPair?.left === item.id;
                return (
                  <button
                    key={item.id}
                    disabled={isMatched}
                    className={[
                      'match-item',
                      isMatched ? 'matched' : '',
                      isSelected ? 'selected' : '',
                      isWrong ? 'wrong' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleLeftClick(item)}
                  >
                    {item.left} {isMatched ? `✓ ${item.right}` : ''}
                  </button>
                );
              })}
            </div>

            <div className="match-col">
              {rightChoices.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                const isWrong = wrongPair?.right === item.id;
                return (
                  <button
                    key={item.id}
                    disabled={isMatched}
                    className={[
                      'match-item',
                      isMatched ? 'matched' : '',
                      isWrong ? 'wrong' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleRightClick(item)}
                  >
                    {item.right}
                  </button>
                );
              })}
            </div>
          </div>

          {matchedIds.length === lesson.challenges.collocations.length && (
            <div className="feedback-banner ok" style={{ marginTop: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span>
                <Trophy size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                全部配对成功！这些优美的短语也可以用到自己的小故事里哦。
              </span>
              <button
                className="btn-primary"
                style={{ padding: '7px 14px', fontSize: 13 }}
                onClick={() => setActiveSubtab('lookAlikes')}
              >
                玩下一个游戏 <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Subtab 2: Look-alike Characters */}
      {activeSubtab === 'lookAlikes' && (
        <div className="challenge-card">
          <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif-cn)', fontSize: 20 }}>
            火眼金睛 · 找找双胞胎汉字
          </h3>
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            看偏旁部首的小线索，挑出最合适的一个字放进句子里。
            {showEnglish && ' — Use the radical clue to pick the right character.'}
          </p>

          <div className="quiz-list">
            {lesson.challenges.lookAlikes.map((q, idx) => {
              const picked = lookAlikeAnswers[q.id];
              const isCorrect = picked === q.answer;
              return (
                <div key={q.id} className="quiz-item">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
                      第 {idx + 1} 题
                    </span>
                    <button
                      className="btn-icon"
                      style={{ width: 28, height: 28 }}
                      title="听整句读音"
                      onClick={() =>
                        playAudioKey(q.audioKey, {
                          fallbackText: `${q.sentenceBefore}${q.answer}${q.sentenceAfter}`,
                        })
                      }
                    >
                      <Volume2 size={13} />
                    </button>
                  </div>

                  <p className="quiz-sentence">
                    {q.sentenceBefore}
                    <span className="blank-slot">{picked || '？'}</span>
                    {q.sentenceAfter}
                  </p>

                  <div className="option-row">
                    {q.options.map((opt) => {
                      let cls = 'option-chip';
                      if (picked === opt) {
                        cls += opt === q.answer ? ' correct' : ' wrong';
                      }
                      return (
                        <button
                          key={opt}
                          className={cls}
                          onClick={() => handleLookAlikePick(q, opt)}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {picked && (
                    <div className={`feedback-banner ${isCorrect ? 'ok' : 'retry'}`}>
                      <strong>{isCorrect ? '答对了！' : '再看一看偏旁哦：'}</strong>
                      {q.explanationZh}
                      {showEnglish && (
                        <div style={{ marginTop: 4, opacity: 0.85 }}>{q.explanationEn}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtab 3: Author's Craft & Reading Comprehension */}
      {activeSubtab === 'comprehension' && (
        <div className="challenge-card">
          <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif-cn)', fontSize: 20 }}>
            品读妙句 · 发现作者的小巧思
          </h3>
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            不只读懂故事，更来一起欣赏作者把画面写活的秘密！
            {showEnglish && ' — Unpack the author’s literary craft behind the story.'}
          </p>

          <div className="quiz-list">
            {lesson.challenges.comprehension.map((q, idx) => {
              const picked = compAnswers[q.id];
              const isCorrect = picked === q.answer;
              return (
                <div key={q.id} className="quiz-item">
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}>
                    思考题 {idx + 1}
                  </div>
                  <p className="quiz-sentence" style={{ fontSize: 17.5, marginBottom: showEnglish ? 4 : 12 }}>
                    {q.questionZh}
                  </p>
                  {showEnglish && (
                    <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
                      {q.questionEn}
                    </p>
                  )}

                  <div className="comp-options">
                    {q.options.map((opt) => {
                      let cls = 'comp-option-btn';
                      if (picked === opt.id) {
                        cls += opt.id === q.answer ? ' correct' : ' wrong';
                      }
                      return (
                        <button
                          key={opt.id}
                          className={cls}
                          onClick={() => handleCompPick(q, opt.id)}
                        >
                          <strong style={{ marginRight: 8 }}>{opt.id.toUpperCase()}.</strong>
                          {opt.text}
                        </button>
                      );
                    })}
                  </div>

                  {picked && (
                    <div className={`feedback-banner ${isCorrect ? 'ok' : 'retry'}`}>
                      {isCorrect ? q.feedbackZh : '差一点点！再回想一下作者描写这些细节时的画面感，试着重选一次。'}
                      {isCorrect && showEnglish && (
                        <div style={{ marginTop: 4, opacity: 0.85 }}>{q.feedbackEn}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
