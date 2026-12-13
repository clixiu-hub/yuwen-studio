import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Volume2,
  Square,
  Sparkles,
  Bookmark,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  X,
  BookOpen,
  Layers,
  ArrowRight,
  Timer,
  Mic,
  Check,
  RotateCcw,
} from 'lucide-react';
import { playAudioKey, playAudioSequence, stopSpeaking, speakChinese } from '../utils/speech';
import { alignSpokenToTarget, extractHanzi, pickBestAlternative } from '../utils/readingAlign';
import { buildReadingMissedEntries } from '../utils/autoNotebook';

// Tokenizes a Chinese sentence into clickable glossary terms + plain text segments
function tokenizeSentence(text, glossaryKeys) {
  const tokens = [];
  let i = 0;

  while (i < text.length) {
    let matched = null;
    for (const term of glossaryKeys) {
      if (text.startsWith(term, i)) {
        matched = term;
        break;
      }
    }
    if (matched) {
      tokens.push({ text: matched, isGlossary: true });
      i += matched.length;
    } else {
      tokens.push({ text: text[i], isGlossary: false });
      i += 1;
    }
  }
  return tokens;
}

// Renders text with inline <ruby> pinyin ONLY for complex/textbook-marked characters
function renderWithComplexPinyin(str, complexPinyinMap, showComplexPinyin) {
  if (!showComplexPinyin) return str;
  return Array.from(str).map((ch, idx) => {
    const py = complexPinyinMap[ch];
    if (py) {
      return (
        <ruby key={idx} className="complex-ruby">
          {ch}
          <rt>{py}</rt>
        </ruby>
      );
    }
    return <span key={idx}>{ch}</span>;
  });
}

function computeTimedLimitSeconds(lesson, scope) {
  const sents =
    scope === 'full'
      ? lesson.paragraphs.flatMap((p) => p.sentences)
      : (lesson.paragraphs.find((x) => x.id === scope) || lesson.paragraphs[0])?.sentences || [];
  const count = extractHanzi(sents.map((s) => s.text).join('')).length;
  if (scope === 'full') {
    if (lesson.isPoetry) return Math.max(75, Math.ceil(count / 1.0 / 5) * 5);
    return Math.max(90, Math.ceil((count / 1.35) / 10) * 10);
  }
  if (lesson.isPoetry) return 35;
  return Math.max(35, Math.ceil((count / 1.2) / 5) * 5);
}

function formatScopeDuration(sec) {
  if (sec >= 120 && sec % 60 === 0) return `${sec / 60}分钟`;
  return `${sec}秒`;
}

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function ReaderStage({
  lesson,
  showEnglish,
  savedWords,
  onToggleSaveWord,
  onAutoSaveWords,
  bestReadScore,
  onUpdateBestReadScore,
  onNextStage,
}) {
  const defaultLimit = useMemo(() => computeTimedLimitSeconds(lesson, 'full'), [lesson]);

  // 'paragraph' | 'full' | 'timed'
  const [viewMode, setViewMode] = useState('paragraph');
  const [paraIdx, setParaIdx] = useState(0);

  // Complex-word pinyin ONLY by default
  const [showComplexPinyin, setShowComplexPinyin] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [speakingId, setSpeakingId] = useState(null);
  const [isPlayingSequence, setIsPlayingSequence] = useState(false);

  // Integrated inline drawers: open ONLY when the child taps a sentence's ✨ 赏析 or a word
  const [openSpotlightByPara, setOpenSpotlightByPara] = useState({});
  const [selectedWordByPara, setSelectedWordByPara] = useState({});

  // Timed Reading Aloud Challenge state
  const [timedScope, setTimedScope] = useState('full');
  const [timedRunning, setTimedRunning] = useState(false);
  const [timedTotalSeconds, setTimedTotalSeconds] = useState(defaultLimit);
  const [timedSecondsLeft, setTimedSecondsLeft] = useState(defaultLimit);
  const [timedMicStatus, setTimedMicStatus] = useState('idle'); // 'idle' | 'listening' | 'blocked' | 'unsupported'
  const [timedTranscript, setTimedTranscript] = useState('');
  const [timedCharMarks, setTimedCharMarks] = useState({});
  const [timedSentenceResets, setTimedSentenceResets] = useState({}); // sentId -> transcript length at reset
  const [timedResult, setTimedResult] = useState(null);

  // Refs for clean timers & SpeechRecognition lifecycle across restarts
  const timerRef = useRef(null);
  const recognitionRef = useRef(null);
  const runningRef = useRef(false);
  const startedAtRef = useRef(null);
  const totalSecRef = useRef(defaultLimit);
  const committedTranscriptRef = useRef('');
  const latestTranscriptRef = useRef('');
  const latestMarksRef = useRef({});
  const latestSentenceResetsRef = useRef({});
  const scopeRef = useRef('full');

  const sortedGlossaryKeys = useMemo(
    () => Object.keys(lesson.glossary).sort((a, b) => b.length - a.length),
    [lesson]
  );

  const visibleParagraphs = useMemo(
    () => (viewMode === 'paragraph' ? [lesson.paragraphs[paraIdx]] : lesson.paragraphs),
    [viewMode, paraIdx, lesson.paragraphs]
  );

  const fullArticleHanziCount = useMemo(
    () =>
      extractHanzi(
        lesson.paragraphs.flatMap((p) => p.sentences).map((s) => s.text).join('')
      ).length,
    [lesson]
  );

  const getTimedSentencesForScope = useCallback(
    (scope) => {
      if (scope === 'full') return lesson.paragraphs.flatMap((p) => p.sentences);
      const p = lesson.paragraphs.find((x) => x.id === scope) || lesson.paragraphs[0];
      return p.sentences;
    },
    [lesson]
  );

  const computeTracking = useCallback(
    (scope, transcript, charMarks, sentenceResets = {}) => {
      const sents = getTimedSentencesForScope(scope);
      const fullText = sents.map((s) => s.text).join('');
      const targetHanzi = extractHanzi(fullText);
      const total = targetHanzi.length;
      const micAlign = transcript ? alignSpokenToTarget(fullText, transcript) : null;

      // Map each global Hanzi index to its owning sentence & local index
      const sentMeta = [];
      let runningOffset = 0;
      for (const s of sents) {
        const sHz = extractHanzi(s.text);
        const resetAt = sentenceResets[s.id];
        const reAlign =
          resetAt !== undefined && transcript && transcript.length > resetAt
            ? alignSpokenToTarget(s.text, transcript.slice(resetAt))
            : null;
        sentMeta.push({
          id: s.id,
          start: runningOffset,
          end: runningOffset + sHz.length - 1,
          hasReset: resetAt !== undefined,
          reAlign,
        });
        runningOffset += sHz.length;
      }

      const statuses = new Array(total).fill(null);
      let okCount = 0;
      let errCount = 0;
      let usedMic = Boolean(micAlign && micAlign.okSet.size + micAlign.errSet.size > 0);
      const missedChars = [];

      let metaIdx = 0;
      for (let i = 0; i < total; i += 1) {
        while (metaIdx < sentMeta.length - 1 && i > sentMeta[metaIdx].end) {
          metaIdx += 1;
        }
        const meta = sentMeta[metaIdx];
        let st = null;

        if (meta?.hasReset) {
          // Sentence was reset: ignore pre-reset mic transcript and only match new voice after reset
          if (meta.reAlign) {
            const localIdx = i - meta.start;
            if (meta.reAlign.okSet.has(localIdx)) {
              st = 'ok';
              usedMic = true;
            } else if (meta.reAlign.errSet.has(localIdx)) {
              st = 'err';
              usedMic = true;
            }
          }
        } else if (micAlign) {
          if (micAlign.okSet.has(i)) st = 'ok';
          else if (micAlign.errSet.has(i)) st = 'err';
        }

        if (charMarks[i]) {
          st = charMarks[i];
        }
        statuses[i] = st;
        if (st === 'ok') okCount += 1;
        else if (st === 'err') {
          errCount += 1;
          const ch = targetHanzi[i];
          if (!missedChars.includes(ch)) missedChars.push(ch);
        }
      }

      const unreadCount = total - okCount - errCount;
      let cursorIdx = -1;
      for (let i = 0; i < total; i += 1) {
        if (statuses[i] === null) {
          cursorIdx = i;
          break;
        }
      }

      return {
        sents,
        targetHanzi,
        total,
        statuses,
        okCount,
        errCount,
        unreadCount,
        cursorIdx,
        missedChars,
        usedMic,
      };
    },
    [getTimedSentencesForScope]
  );

  const timedTracking = useMemo(
    () => computeTracking(timedScope, timedTranscript, timedCharMarks, timedSentenceResets),
    [computeTracking, timedScope, timedTranscript, timedCharMarks, timedSentenceResets]
  );

  const stopTimedHardware = useCallback(() => {
    runningRef.current = false;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopTimedHardware();
    };
  }, [stopTimedHardware]);

  const handleStopAudio = () => {
    stopSpeaking();
    setSpeakingId(null);
    setIsPlayingSequence(false);
  };

  const handleSpeakSentence = (sentence) => {
    setIsPlayingSequence(false);
    if (speakingId === sentence.id) {
      handleStopAudio();
      return;
    }
    playAudioKey(sentence.audioKey, {
      rate: speechRate,
      fallbackText: sentence.text,
      onStart: () => setSpeakingId(sentence.id),
      onEnd: () => setSpeakingId((curr) => (curr === sentence.id ? null : curr)),
    });
  };

  // Plays either the current paragraph OR the entire article cleanly sentence by sentence
  const handlePlayVisible = () => {
    if (isPlayingSequence) {
      handleStopAudio();
      return;
    }

    const sentencesToPlay = visibleParagraphs.flatMap((p) => p.sentences);
    setIsPlayingSequence(true);

    playAudioSequence(sentencesToPlay, {
      rate: speechRate,
      pauseMs: 280,
      onItemStart: (id) => {
        setSpeakingId(id);
        const el = document.getElementById(`sentence-${id}`);
        if (el && viewMode === 'full') {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      },
      onComplete: () => {
        setSpeakingId(null);
        setIsPlayingSequence(false);
      },
    });
  };

  const handleTapWord = (paraId, word) => {
    const info = lesson.glossary[word];
    if (!info) return;

    playAudioKey(info.audioKey, { fallbackText: word });

    setSelectedWordByPara((prev) => ({
      ...prev,
      [paraId]: prev[paraId] === word ? null : word,
    }));
  };

  // Quietly expands/collapses ✨ 赏析 without robotic or auto-playing voice
  const handleToggleSpotlight = (paraId, spotlightId) => {
    setOpenSpotlightByPara((prev) => ({
      ...prev,
      [paraId]: prev[paraId] === spotlightId ? null : spotlightId,
    }));
  };

  const switchParagraph = (nextIdx) => {
    handleStopAudio();
    setParaIdx(nextIdx);
  };

  const switchViewMode = (nextMode) => {
    handleStopAudio();
    if (nextMode !== 'timed') {
      stopTimedHardware();
      setTimedRunning(false);
      setTimedMicStatus('idle');
    }
    setViewMode(nextMode);
  };

  const finishTimedChallenge = useCallback(
    (ranOutOfTime) => {
      stopTimedHardware();
      const track = computeTracking(
        scopeRef.current,
        latestTranscriptRef.current,
        latestMarksRef.current,
        latestSentenceResetsRef.current
      );
      const elapsed = ranOutOfTime
        ? totalSecRef.current
        : Math.max(1, Math.round((Date.now() - (startedAtRef.current || Date.now())) / 1000));

      const attempted = track.okCount + track.errCount;
      const completionRatio = track.total > 0 ? attempted / track.total : 0;
      const accuracyCoverage = track.total > 0 ? Math.round((track.okCount / track.total) * 85) : 0;

      const cpm = attempted > 0 ? Math.round((attempted / Math.max(elapsed, 1)) * 60) : 0;
      let paceScore = 0;
      if (attempted > 0) {
        const paceMax = ranOutOfTime ? 8 : cpm > 360 ? 12 : 15;
        paceScore = Math.round(paceMax * completionRatio);
      }

      const totalScore = Math.max(0, Math.min(100, accuracyCoverage + paceScore));
      let title = '';
      if (attempted === 0) {
        title = '还没有记录到朗读进度哦';
      } else if (totalScore >= 92) {
        title = '🏆 金牌小播音员！又准又流利！';
      } else if (totalScore >= 80) {
        title = '🌟 朗读小达人！大部分字都读得很棒！';
      } else if (totalScore >= 60) {
        title = '👍 已经读过半啦，把标红和未读的字再练一遍！';
      } else {
        title = '🌱 刚刚起步！读完更多句子分数就会立刻上升哦！';
      }

      if (attempted > 0 && onUpdateBestReadScore) {
        onUpdateBestReadScore(totalScore);
      }

      let autoSavedCount = 0;
      if (track.missedChars.length > 0 && onAutoSaveWords) {
        const missedEntries = buildReadingMissedEntries(lesson, track.missedChars, 'reading', 8);
        if (missedEntries.length > 0) {
          onAutoSaveWords(missedEntries);
          autoSavedCount = missedEntries.length;
        }
      }

      setTimedRunning(false);
      setTimedMicStatus('idle');
      setTimedResult({
        score: totalScore,
        accuracyCoverage,
        paceScore,
        okCount: track.okCount,
        errCount: track.errCount,
        unreadCount: track.unreadCount,
        totalChars: track.total,
        missedChars: track.missedChars.slice(0, 18),
        autoSavedCount,
        elapsed,
        cpm,
        ranOutOfTime: Boolean(ranOutOfTime),
        usedMic: track.usedMic,
        attempted,
        title,
      });
    },
    [computeTracking, lesson, onAutoSaveWords, onUpdateBestReadScore, stopTimedHardware]
  );

  const startTimedChallenge = () => {
    handleStopAudio();
    stopTimedHardware();

    const limit = computeTimedLimitSeconds(lesson, timedScope);
    scopeRef.current = timedScope;
    totalSecRef.current = limit;
    startedAtRef.current = Date.now();
    committedTranscriptRef.current = '';
    latestTranscriptRef.current = '';
    latestMarksRef.current = {};
    latestSentenceResetsRef.current = {};
    runningRef.current = true;

    setTimedTotalSeconds(limit);
    setTimedSecondsLeft(limit);
    setTimedRunning(true);
    setTimedResult(null);
    setTimedTranscript('');
    setTimedCharMarks({});
    setTimedSentenceResets({});
    setTimedMicStatus('idle');

    const sessionTargetHanzi = extractHanzi(
      getTimedSentencesForScope(timedScope)
        .map((s) => s.text)
        .join('')
    );

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const startRecognitionLoop = () => {
        if (!runningRef.current) return;
        try {
          const rec = new SR();
          rec.lang = 'zh-CN';
          rec.continuous = true;
          rec.interimResults = true;
          rec.maxAlternatives = 5;
          let segmentFull = '';

          rec.onstart = () => {
            if (runningRef.current) {
              setTimedMicStatus('listening');
            }
          };

          rec.onresult = (ev) => {
            if (!runningRef.current) return;
            let rebuiltFinal = '';
            let interim = '';
            for (let i = 0; i < ev.results.length; i += 1) {
              const piece = pickBestAlternative(ev.results[i], sessionTargetHanzi);
              if (ev.results[i].isFinal) rebuiltFinal += piece;
              else interim += piece;
            }
            segmentFull = rebuiltFinal + interim;
            const combined = committedTranscriptRef.current + segmentFull;
            latestTranscriptRef.current = combined;
            setTimedTranscript(combined);
          };

          rec.onerror = (ev) => {
            const err = ev?.error || 'blocked';
            if (err === 'no-speech' || err === 'aborted') return;
            setTimedMicStatus('blocked');
          };

          rec.onend = () => {
            committedTranscriptRef.current += segmentFull;
            segmentFull = '';
            if (runningRef.current) {
              setTimeout(() => {
                if (runningRef.current) startRecognitionLoop();
              }, 10);
            }
          };

          recognitionRef.current = rec;
          rec.start();
        } catch {
          setTimedMicStatus('blocked');
        }
      };

      startRecognitionLoop();
    } else {
      setTimedMicStatus('unsupported');
    }

    timerRef.current = setInterval(() => {
      if (!runningRef.current) return;
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      const left = Math.max(0, totalSecRef.current - elapsed);
      setTimedSecondsLeft(left);
      if (left <= 0) {
        finishTimedChallenge(true);
      }
    }, 250);
  };

  const cancelTimedChallenge = () => {
    stopTimedHardware();
    setTimedRunning(false);
    setTimedMicStatus('idle');
    setTimedTranscript('');
    setTimedCharMarks({});
    setTimedSentenceResets({});
    latestTranscriptRef.current = '';
    latestMarksRef.current = {};
    latestSentenceResetsRef.current = {};
  };

  const handleToggleCharMark = (globalIdx) => {
    if (!timedRunning) return;
    const currentStatus = timedTracking.statuses[globalIdx];
    setTimedCharMarks((prev) => {
      const next = { ...prev };
      // Single click turns unread/red -> green, green -> red (no dead clicks on mic-marked chars)
      if (currentStatus === 'ok') next[globalIdx] = 'err';
      else next[globalIdx] = 'ok';
      latestMarksRef.current = next;
      return next;
    });
  };

  const handleMarkSentenceOk = (startOffset, endOffset) => {
    if (!timedRunning) return;
    setTimedCharMarks((prev) => {
      const next = { ...prev };
      for (let i = startOffset; i <= endOffset; i += 1) {
        next[i] = 'ok';
      }
      latestMarksRef.current = next;
      return next;
    });
  };

  const handleClearSentenceMarks = (sentId, startOffset, endOffset) => {
    if (!timedRunning) return;
    // Clear any manual marks on this sentence
    setTimedCharMarks((prev) => {
      const next = { ...prev };
      for (let i = startOffset; i <= endOffset; i += 1) {
        delete next[i];
      }
      latestMarksRef.current = next;
      return next;
    });
    // Snapshot current mic transcript length so old mic marks vanish immediately,
    // and re-reading this sentence aloud will live-track fresh!
    setTimedSentenceResets((prev) => {
      const next = { ...prev, [sentId]: latestTranscriptRef.current.length };
      latestSentenceResetsRef.current = next;
      return next;
    });
  };

  const handleSpeakMissedChar = (ch) => {
    const nc = lesson.newCharacters.find((item) => item.char === ch);
    if (nc?.audioKey) {
      playAudioKey(nc.audioKey, { fallbackText: ch });
      return;
    }
    const wc = lesson.writingChars.find((item) => item.char === ch);
    if (wc?.audioKey) {
      playAudioKey(wc.audioKey, { fallbackText: ch });
      return;
    }
    speakChinese(ch, { rate: 0.85 });
  };

  const renderTimedMode = () => {
    const limitSec = computeTimedLimitSeconds(lesson, timedScope);
    const fullLimitSec = computeTimedLimitSeconds(lesson, 'full');
    const scopeOptions = [
      [
        'full',
        `${lesson.isPoetry ? '三首连背' : '全文挑战'} (${fullArticleHanziCount}字 · ${formatScopeDuration(fullLimitSec)})`,
      ],
      ...lesson.paragraphs.map((p) => {
        const shortLabel = p.poemTitle
          ? `《${p.poemTitle.replace(/\s+/g, '')}》`
          : p.sceneTitle.split('·')[0].trim();
        const sec = computeTimedLimitSeconds(lesson, p.id);
        return [p.id, `${shortLabel} (${formatScopeDuration(sec)})`];
      }),
    ];

    const pct = timedRunning
      ? Math.max(0, Math.min(100, (timedSecondsLeft / timedTotalSeconds) * 100))
      : 100;
    const urgency = timedRunning
      ? timedSecondsLeft <= 15
        ? 'urgent'
        : timedSecondsLeft <= 30
          ? 'warn'
          : ''
      : '';

    let globalHanziOffset = 0;

    return (
      <>
        <div className="timed-banner">
          <div className="timed-banner-header">
            <div>
              <span className="unit-tag">
                ⏱ {lesson.isPoetry ? '限时诵读打分' : '限时朗读打分'} · 逐字变色追踪（满分 100 分）
              </span>
              <h3 style={{ margin: '6px 0 4px', fontFamily: 'var(--font-serif-cn)', fontSize: 21 }}>
                大声读出{lesson.isPoetry ? '古诗' : '课文'}，读对变绿、读错变红！
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                严格按实际读对的字数与时间节奏打分（读多少算多少，绝不给虚高分）。
                {showEnglish &&
                  ' — Live green/red character tracking with honest 0–100 scoring.'}
              </p>
            </div>
            <div id="timed-clock" className={`clock-pill ${urgency}`}>
              <Timer size={22} />
              {formatClock(timedRunning ? timedSecondsLeft : limitSec)}
            </div>
          </div>

          <div className="timer-bar-track">
            <div
              id="timed-bar"
              className={`timer-bar-fill ${urgency}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {!timedRunning ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
              <div className="chip-row" style={{ alignItems: 'center' }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-muted)' }}>
                  朗读范围：
                </span>
                {scopeOptions.map(([id, lbl]) => (
                  <button
                    key={id}
                    className={`btn-secondary ${timedScope === id ? 'active' : ''}`}
                    style={{ padding: '5px 12px', fontSize: 12.5 }}
                    onClick={() => {
                      setTimedScope(id);
                      setTimedResult(null);
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                <button id="timed-start-btn" className="btn-primary" onClick={startTimedChallenge}>
                  <Mic size={16} /> 开始限时朗读
                </button>
                {bestReadScore !== null && (
                  <span style={{ fontSize: 13.5, color: 'var(--brand-green)', fontWeight: 700 }}>
                    🏆 历史最高分：{bestReadScore} / 100
                  </span>
                )}
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginTop: 8,
                }}
              >
                <div className="live-counts">
                  <span className="c-ok">✅ 读对 {timedTracking.okCount} 字</span>
                  <span className="c-err">❌ 读错/漏读 {timedTracking.errCount} 字</span>
                  <span className="c-left">
                    ⏳ 未读 {timedTracking.unreadCount} / {timedTracking.total} 字
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn-secondary" onClick={cancelTimedChallenge}>
                    取消
                  </button>
                  <button
                    id="timed-finish-btn"
                    className="btn-coral"
                    onClick={() => finishTimedChallenge(false)}
                  >
                    <Check size={15} /> 读完了，立即打分
                  </button>
                </div>
              </div>

              <div
                className={`mic-live-box ${
                  timedMicStatus === 'listening'
                    ? 'active'
                    : timedMicStatus === 'blocked' || timedMicStatus === 'unsupported'
                      ? 'blocked'
                      : ''
                }`}
              >
                {timedMicStatus === 'listening' ? (
                  <>
                    <strong>🎤 麦克风实时追踪中（按普通话读音/拼音比对）：</strong>
                    读音正确自动变<strong style={{ color: '#165b36' }}>绿色</strong>（同音字均算对），漏读或读错变
                    <strong style={{ color: '#b42318' }}>红色</strong>；也可随时点字手动微调。
                    <div style={{ marginTop: 4, fontFamily: 'var(--font-serif-cn)' }}>
                      {timedTranscript
                        ? `实时听到：「${timedTranscript.slice(-40)}」`
                        : '请大声开始朗读第一句……'}
                    </div>
                  </>
                ) : timedMicStatus === 'blocked' || timedMicStatus === 'unsupported' ? (
                  <>
                    <strong>⚠️ 浏览器暂未开启麦克风权限</strong>
                    （请在浏览器地址栏点击麦克风图标选择“允许”，或使用 Chrome / Safari 打开本页）。
                    <br />
                    👉 <strong>也可以手动陪读追踪：</strong>点每句右侧「✓ 整句读对」标绿，遇到卡壳或读错的字直接点一下标红！
                  </>
                ) : (
                  <>
                    <strong>🎤 正在启动麦克风语音识别…</strong>{' '}
                    如果浏览器弹出麦克风授权请点“允许”；也可随时点任意字手动标绿/标红。
                  </>
                )}
              </div>
            </>
          )}

          {timedResult && (
            <div className="score-card" id="timed-score-card">
              <div className="score-circle">
                <span className="score-num">{timedResult.score}</span>
                <span className="score-den">/ 100 分</span>
              </div>
              <div>
                <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--font-serif-cn)', fontSize: 20 }}>
                  {timedResult.title}
                </h3>
                <div className="score-metrics">
                  <span className="metric-pill">
                    读对：<strong style={{ color: '#165b36' }}>{timedResult.okCount}/{timedResult.totalChars} 字</strong>
                  </span>
                  <span className="metric-pill">
                    读错/漏读：<strong style={{ color: '#b42318' }}>{timedResult.errCount} 字</strong>
                  </span>
                  <span className="metric-pill">
                    未读：<strong>{timedResult.unreadCount} 字</strong>
                  </span>
                  <span className="metric-pill">
                    用时：<strong>{timedResult.elapsed} 秒</strong>
                  </span>
                  <span className="metric-pill">
                    准确与进度：<strong>{timedResult.accuracyCoverage}/85</strong>
                  </span>
                  <span className="metric-pill">
                    节奏分：<strong>{timedResult.paceScore}/15</strong>
                  </span>
                </div>

                {timedResult.attempted === 0 ? (
                  <p style={{ margin: '6px 0 10px', fontSize: 13.5, color: '#b42318', fontWeight: 600 }}>
                    本次未检测到任何已读字（0 分）。请确认已允许浏览器麦克风权限，大声朗读后点击“读完了，立即打分”！
                  </p>
                ) : (
                  <p style={{ margin: '4px 0 8px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    语速：约 <strong>{timedResult.cpm}</strong> 字/分钟 ·{' '}
                    {timedResult.usedMic ? '🎤 麦克风语音识别 + 逐字统计' : '👆 逐字陪读统计'}
                    {timedResult.ranOutOfTime ? ' · 时间到啦，再练一遍会更从容！' : ''}
                  </p>
                )}

                {timedResult.missedChars.length > 0 && (
                  <div style={{ margin: '8px 0 12px' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#b42318', marginBottom: 6 }}>
                      标红的字（点一点听标准读音复习）
                      {timedResult.autoSavedCount > 0 && (
                        <span style={{ marginLeft: 8, color: 'var(--brand-green)', fontWeight: 600 }}>
                          · ✓ 已自动记入「我的生词本」({timedResult.autoSavedCount} 条)
                        </span>
                      )}
                    </div>
                    <div className="chip-row">
                      {timedResult.missedChars.map((ch) => (
                        <button
                          key={ch}
                          className="btn-secondary"
                          style={{
                            padding: '4px 11px',
                            fontSize: 13,
                            borderColor: '#c93b2b',
                            color: '#b42318',
                          }}
                          onClick={() => handleSpeakMissedChar(ch)}
                        >
                          <Volume2 size={13} /> {ch}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button className="btn-primary" style={{ padding: '7px 15px', fontSize: 13 }} onClick={startTimedChallenge}>
                  <RotateCcw size={14} /> 再挑战一次
                </button>
              </div>
            </div>
          )}
        </div>

        <article className="book-page book-page-centered">
          <header className="book-page-header">
            <h2 className="book-page-title">{lesson.title} · 逐字追踪文本</h2>
            <p className="reader-gentle-hint">
              {timedRunning
                ? '朗读时文字会实时变色；也可点击任意汉字手动切换 🟢绿(读对) / 🔴红(读错) / 还原。'
                : `共 ${timedTracking.total} 字，点上方“开始限时朗读”启动倒计时与逐字颜色追踪！`}
            </p>
          </header>

          {timedTracking.sents.map((s, idx) => {
            const startOffset = globalHanziOffset;
            let sentOk = 0;
            let sentErr = 0;
            let sentTotal = 0;

            const charsRendered = Array.from(s.text).map((ch, cIdx) => {
              const isHz = /[\u4e00-\u9fff]/.test(ch);
              const py = showComplexPinyin ? lesson.complexPinyinMap[ch] : null;
              const inner = py ? (
                <ruby className="complex-ruby">
                  {ch}
                  <rt>{py}</rt>
                </ruby>
              ) : (
                ch
              );

              if (!isHz) {
                return <span key={cIdx}>{inner}</span>;
              }

              const curIdx = globalHanziOffset;
              globalHanziOffset += 1;
              sentTotal += 1;
              const st = timedTracking.statuses[curIdx];
              if (st === 'ok') sentOk += 1;
              else if (st === 'err') sentErr += 1;

              const isCursor = timedRunning && curIdx === timedTracking.cursorIdx;
              const cls = [
                'ch-btn',
                timedRunning ? 'interactive' : '',
                st === 'ok' ? 'ch-ok' : '',
                st === 'err' ? 'ch-err' : '',
                isCursor ? 'ch-cur' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <span
                  key={cIdx}
                  className={cls}
                  onClick={() => handleToggleCharMark(curIdx)}
                  title={timedRunning ? '点一下切换 绿(读对) / 红(读错)' : undefined}
                >
                  {inner}
                </span>
              );
            });

            const endOffset = globalHanziOffset - 1;
            const rowClass =
              sentTotal > 0 && sentOk === sentTotal
                ? 'read'
                : sentErr > 0
                  ? 'stumble'
                  : '';

            return (
              <div key={s.id} className={`timed-sent-row ${rowClass}`}>
                <span className="timed-sent-num">{idx + 1}.</span>
                <div className="timed-sent-text">{charsRendered}</div>
                {timedRunning && (
                  <div className="timed-sent-btns">
                    <button
                      className={sentOk === sentTotal ? 'btn-primary' : 'btn-secondary'}
                      style={{ padding: '5px 11px', fontSize: 12 }}
                      onClick={() => handleMarkSentenceOk(startOffset, endOffset)}
                    >
                      <Check size={13} /> 整句读对
                    </button>
                    {(sentOk > 0 || sentErr > 0) && (
                      <button
                        className="btn-secondary"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => handleClearSentenceMarks(s.id, startOffset, endOffset)}
                      >
                        ↺ 重置本句
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </article>
      </>
    );
  };

  return (
    <section className="stage-panel" aria-label="课文精读与赏析">
      {/* Clean Reader Toolbar */}
      <div className="reader-toolbar">
        <div className="toolbar-group">
          {viewMode !== 'timed' && (
            <>
              <button
                id="reader-play-all"
                className="btn-primary"
                onClick={handlePlayVisible}
              >
                {isPlayingSequence ? <Square size={15} /> : <Volume2 size={16} />}
                {isPlayingSequence
                  ? '停止朗读'
                  : viewMode === 'paragraph'
                    ? '朗读这一段'
                    : '全文连读'}
              </button>

              <button
                id="reader-speed-toggle"
                className={`btn-secondary ${speechRate < 0.9 ? 'active' : ''}`}
                onClick={() => setSpeechRate((r) => (r < 0.9 ? 1.0 : 0.82))}
              >
                {speechRate < 0.9 ? '慢速跟读 0.8x' : '正常语速 1.0x'}
              </button>
            </>
          )}
        </div>

        <div className="toolbar-group">
          <button
            id="reader-mode-paragraph"
            className={`btn-secondary ${viewMode === 'paragraph' ? 'active' : ''}`}
            onClick={() => switchViewMode('paragraph')}
          >
            <Layers size={15} /> 分段精读
          </button>

          <button
            id="reader-mode-full"
            className={`btn-secondary ${viewMode === 'full' ? 'active' : ''}`}
            onClick={() => switchViewMode('full')}
          >
            <BookOpen size={15} /> 全文阅读
          </button>

          <button
            id="reader-mode-timed"
            className={viewMode === 'timed' ? 'btn-primary' : 'btn-secondary'}
            style={viewMode === 'timed' ? { padding: '7px 14px', fontSize: 13 } : undefined}
            onClick={() => switchViewMode('timed')}
          >
            <Timer size={15} /> 限时朗读打分
          </button>

          <button
            id="reader-pinyin-toggle"
            className={`btn-secondary ${showComplexPinyin ? 'active' : ''}`}
            onClick={() => setShowComplexPinyin((v) => !v)}
          >
            {showComplexPinyin ? <Eye size={15} /> : <EyeOff size={15} />}
            {showComplexPinyin ? '生难字注音：开' : '无注音'}
          </button>
        </div>
      </div>

      {viewMode === 'timed' ? (
        renderTimedMode()
      ) : (
        <>
          {/* Paragraph Progress Stepper (when in calm Paragraph-by-Paragraph mode) */}
          {viewMode === 'paragraph' && (
            <div className="scene-stepper" role="tablist" aria-label="选择课文自然段">
              {lesson.paragraphs.map((p, idx) => (
                <button
                  key={p.id}
                  id={`para-step-${idx}`}
                  role="tab"
                  aria-selected={paraIdx === idx}
                  className={`scene-step-pill ${paraIdx === idx ? 'active' : ''}`}
                  onClick={() => switchParagraph(idx)}
                >
                  {p.sceneTitle}
                </button>
              ))}
            </div>
          )}

          {/* Centered, Uncluttered Single-Column Storybook Page */}
          <article className="book-page book-page-centered">
            <header className="book-page-header">
              <h2 className="book-page-title">{lesson.title}</h2>
              <p className="book-page-author">
                {lesson.authorNoteZh}
                {showEnglish && ` · ${lesson.authorNoteEn}`}
              </p>
              <p className="reader-gentle-hint">
                点任意词语听读音、看释义；点句子末尾的 <strong>✨ 赏析</strong> 查看妙句解析！
              </p>
            </header>

            {visibleParagraphs.map((para) => {
              const openSpotId = openSpotlightByPara[para.id];
              const openSpot = openSpotId ? lesson.literarySpotlights[openSpotId] : null;
              const selectedWord = selectedWordByPara[para.id];
              const selectedWordInfo = selectedWord ? lesson.glossary[selectedWord] : null;
              const isWordSaved = selectedWord
                ? savedWords.some((w) => w.word === selectedWord)
                : false;

              return (
                <div key={para.id} className="paragraph-block">
                  {lesson.isPoetry && para.poemTitle ? (
                    <div className="poem-header-block">
                      <h3 className="poem-title-cn">{para.poemTitle}</h3>
                      <p className="poem-author-cn">
                        {para.poemAuthor}
                        {showEnglish && para.sceneEn ? ` · ${para.sceneEn}` : ''}
                      </p>
                    </div>
                  ) : (
                    <div className="scene-label-row">
                      <span className="scene-label">
                        {para.sceneTitle}
                        {showEnglish && ` · ${para.sceneEn}`}
                      </span>
                    </div>
                  )}

                  <p className={`paragraph-body ${lesson.isPoetry ? 'poetry-body' : ''}`}>
                    {para.sentences.map((sentence) => {
                      const hasSpot = Boolean(sentence.spotlightId);
                      const isSpotOpen = hasSpot && openSpotId === sentence.spotlightId;
                      const tokens = tokenizeSentence(sentence.text, sortedGlossaryKeys);

                      return (
                        <span
                          key={sentence.id}
                          id={`sentence-${sentence.id}`}
                          className={[
                            'sentence-span',
                            speakingId === sentence.id ? 'speaking' : '',
                            hasSpot ? 'has-spotlight' : '',
                            isSpotOpen ? 'spotlight-active' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <button
                            className={`sentence-audio-btn ${speakingId === sentence.id ? 'playing' : ''}`}
                            title="朗读这一句"
                            aria-label={`朗读句子：${sentence.text.slice(0, 10)}`}
                            onClick={() => handleSpeakSentence(sentence)}
                          >
                            <Volume2 size={14} />
                          </button>

                          {tokens.map((tok, tIdx) => {
                            const isLastToken = tIdx === tokens.length - 1;
                            const content = tok.isGlossary ? (
                              <span
                                role="button"
                                tabIndex={0}
                                className={`glossary-word ${selectedWord === tok.text ? 'selected' : ''}`}
                                onClick={() => handleTapWord(para.id, tok.text)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleTapWord(para.id, tok.text);
                                  }
                                }}
                              >
                                {renderWithComplexPinyin(
                                  tok.text,
                                  lesson.complexPinyinMap,
                                  showComplexPinyin
                                )}
                              </span>
                            ) : (
                              <span>
                                {renderWithComplexPinyin(
                                  tok.text,
                                  lesson.complexPinyinMap,
                                  showComplexPinyin
                                )}
                              </span>
                            );

                            if (isLastToken && hasSpot) {
                              return (
                                <span key={tIdx} style={{ whiteSpace: 'nowrap' }}>
                                  {content}
                                  <button
                                    className={`spotlight-trigger ${isSpotOpen ? 'active' : ''}`}
                                    onClick={() =>
                                      handleToggleSpotlight(para.id, sentence.spotlightId)
                                    }
                                    title="查看这句话的文学赏析"
                                  >
                                    <Sparkles size={11} /> {isSpotOpen ? '收起' : '赏析'}
                                  </button>
                                </span>
                              );
                            }

                            return <span key={tIdx}>{content}</span>;
                          })}
                        </span>
                      );
                    })}
                  </p>

                  {/* Inline Compact Word Lookup Bubble */}
                  {selectedWord && selectedWordInfo && (
                    <div className="inline-note-card word-note">
                      <div className="inline-note-top">
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                          <span className="inline-word-big">{selectedWord}</span>
                          <span className="inline-word-py">{selectedWordInfo.pinyin}</span>
                          <span className="inline-word-meaning">{selectedWordInfo.zh}</span>
                          {showEnglish && (
                            <span className="inline-word-en">({selectedWordInfo.en})</span>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          <button
                            className="btn-icon"
                            style={{ width: 30, height: 30 }}
                            title="再听一遍"
                            onClick={() =>
                              playAudioKey(selectedWordInfo.audioKey, { fallbackText: selectedWord })
                            }
                          >
                            <Volume2 size={14} />
                          </button>
                          <button
                            className={`btn-icon ${isWordSaved ? 'saved' : ''}`}
                            style={{ width: 30, height: 30 }}
                            title={isWordSaved ? '已收藏到生词本' : '收藏到生词本'}
                            onClick={() =>
                              onToggleSaveWord({
                                word: selectedWord,
                                pinyin: selectedWordInfo.pinyin,
                                audioKey: selectedWordInfo.audioKey,
                                zh: selectedWordInfo.zh,
                                en: selectedWordInfo.en,
                              })
                            }
                          >
                            <Bookmark size={14} fill={isWordSaved ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            className="btn-icon"
                            style={{ width: 30, height: 30 }}
                            title="关闭"
                            onClick={() =>
                              setSelectedWordByPara((prev) => ({ ...prev, [para.id]: null }))
                            }
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Inline Expandable Literary Note (silent & calm) */}
                  {openSpot && (
                    <div className="inline-note-card literary-note">
                      <div className="inline-note-top">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="inspector-badge amber" style={{ marginBottom: 0 }}>
                            <Sparkles size={12} /> {openSpot.technique}
                          </span>
                          <strong style={{ fontFamily: 'var(--font-serif-cn)', fontSize: 16 }}>
                            {openSpot.titleZh}
                          </strong>
                        </div>

                        <button
                          className="btn-icon"
                          style={{ width: 28, height: 28 }}
                          title="收起赏析"
                          onClick={() =>
                            setOpenSpotlightByPara((prev) => ({ ...prev, [para.id]: null }))
                          }
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <p style={{ margin: '8px 0 4px', fontSize: 14.5, color: 'var(--ink-primary)' }}>
                        {openSpot.analysisZh}
                      </p>
                      {showEnglish && (
                        <p style={{ margin: '0 0 6px', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                          {openSpot.analysisEn}
                        </p>
                      )}
                      <div className="inline-note-tip">{openSpot.tipZh}</div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Calm Bottom Paragraph Navigation */}
            <footer className="reader-footer-nav">
              {viewMode === 'paragraph' ? (
                <>
                  <button
                    className="btn-secondary"
                    disabled={paraIdx === 0}
                    onClick={() => switchParagraph(paraIdx - 1)}
                  >
                    <ChevronLeft size={15} /> 上一段
                  </button>

                  {paraIdx < lesson.paragraphs.length - 1 ? (
                    <button
                      id="reader-next-para-btn"
                      className="btn-primary"
                      onClick={() => switchParagraph(paraIdx + 1)}
                    >
                      下一段：{lesson.paragraphs[paraIdx + 1].sceneTitle} <ChevronRight size={15} />
                    </button>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        className="btn-secondary"
                        onClick={() => switchViewMode('timed')}
                      >
                        <Timer size={15} /> 限时朗读打分
                      </button>
                      <button id="reader-next-btn" className="btn-primary" onClick={onNextStage}>
                        去玩词句小游戏 <ArrowRight size={16} />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <button
                    className="btn-secondary"
                    onClick={() => switchViewMode('timed')}
                  >
                    <Timer size={15} /> 去挑战限时朗读打分
                  </button>
                  <button id="reader-next-btn" className="btn-primary" onClick={onNextStage}>
                    去玩词句小游戏 <ArrowRight size={16} />
                  </button>
                </>
              )}
            </footer>
          </article>
        </>
      )}
    </section>
  );
}
