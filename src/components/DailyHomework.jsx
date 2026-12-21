import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  CalendarCheck,
  BarChart3,
  Shuffle,
  Volume2,
  Check,
  CheckCircle2,
  Mic,
  Timer,
  Trophy,
  Trash2,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { COURSE_UNITS, LESSONS_BY_ID, READY_LESSON_IDS } from '../data/lessonsIndex';
import { ALL_HANZI_DATA } from '../data/hanziRegistry';
import {
  generateDailyHomework,
  getTodayKey,
  detectLearnedLessonIds,
} from '../utils/dailyHomeworkGen';
import { playAudioKey, stopSpeaking, speakChinese } from '../utils/speech';
import {
  alignSpokenToTarget,
  extractHanzi,
  pickBestAlternative,
} from '../utils/readingAlign';
import { buildReadingMissedEntries, getCharPinyin } from '../utils/autoNotebook';
import {
  gradeDailyScore,
  inspectRecordScores,
  computeWeightedDailyScore,
  TASK_WEIGHTS,
} from '../utils/rewardsEngine';
import FreehandDictationPad from './FreehandDictationPad';

const TASK_META = [
  { id: 't1', num: '1', short: '认字', weight: TASK_WEIGHTS.t1, title: '认字听音关', desc: '10 字拼音组词（含生词本）' },
  { id: 't2', num: '2', short: '词义', weight: TASK_WEIGHTS.t2, title: '词义小测验', desc: '多课重点词解释（最多 8 题）' },
  { id: 't3', num: '3', short: '闯关', weight: TASK_WEIGHTS.t3, title: '趣味小游戏', desc: '辨字形与品读妙句（最多 8 题）' },
  { id: 't4', num: '4', short: '听写', weight: TASK_WEIGHTS.t4, title: '整字听写', desc: '10 字整字默写完后统一批改' },
  { id: 't5', num: '5', short: '朗读', weight: TASK_WEIGHTS.t5, title: '限时朗读抽查', desc: '3 段课文/古诗红绿打分' },
];

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function calcQuizScore(items, answersMap) {
  if (!items.length) return null;
  const solvedCount = items.filter((it) => answersMap[it.id]?.solved).length;
  if (solvedCount < items.length) return null;
  const pts = items.reduce((sum, it) => {
    const rec = answersMap[it.id];
    if (!rec?.solved) return sum;
    return sum + (rec.firstRight ? 1 : 0.5);
  }, 0);
  return Math.round((pts / items.length) * 100);
}

function scoreColorClass(score) {
  if (score === null || score === undefined) return 'pending';
  if (score >= 90) return 'great';
  if (score >= 75) return 'good';
  return 'practice';
}

const DAILY_DRAFT_STORAGE_KEY = 'yuwen_studio_daily_draft_v1';
const TASK_IDS = ['t1', 't2', 't3', 't4', 't5'];

function hasAnyDraftWork(draft) {
  if (!draft) return false;
  return (
    Object.keys(draft.t1Ans || {}).length > 0 ||
    Object.keys(draft.t2Ans || {}).length > 0 ||
    Object.keys(draft.t3Ans || {}).length > 0 ||
    Object.keys(draft.t4Scores || {}).length > 0 ||
    Object.keys(draft.t5Results || {}).length > 0 ||
    Boolean(draft.t5Result) ||
    Object.values(draft.importedScores || {}).some((v) => v !== null && v !== undefined)
  );
}

function mergeRecordScoresForSet(dailyRecords, dateKey, variant) {
  const merged = { t1: null, t2: null, t3: null, t4: null, t5: null };
  const matching = (dailyRecords || []).filter(
    (r) => r.dateKey === dateKey && (r.variant ?? 0) === (variant ?? 0)
  );
  // Iterate oldest -> newest so latest non-null score wins
  for (const rec of matching.slice().reverse()) {
    for (const k of TASK_IDS) {
      const val = rec?.scores?.[k];
      if (val !== null && val !== undefined) merged[k] = val;
    }
  }
  return merged;
}

function firstUnfinishedTask(scoresMap) {
  for (const k of TASK_IDS) {
    if (scoresMap[k] === null || scoresMap[k] === undefined) return k;
  }
  return 't1';
}

function loadTodayDraftFromStorage(todayKey) {
  try {
    const raw = localStorage.getItem(DAILY_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.dateKey !== todayKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

function normalizeTaskVariants(raw, fallback = 0) {
  const f = typeof fallback === 'number' ? fallback : 0;
  return {
    t1: typeof raw?.t1 === 'number' ? raw.t1 : f,
    t2: typeof raw?.t2 === 'number' ? raw.t2 : f,
    t3: typeof raw?.t3 === 'number' ? raw.t3 : f,
    t4: typeof raw?.t4 === 'number' ? raw.t4 : f,
    t5: typeof raw?.t5 === 'number' ? raw.t5 : f,
  };
}

function bootDailyHomework(todayKey, propDraft, dailyRecords, progressByLesson) {
  const storageDraft = loadTodayDraftFromStorage(todayKey);
  const validPropDraft = propDraft && propDraft.dateKey === todayKey ? propDraft : null;

  let draft = validPropDraft;
  if (
    storageDraft &&
    (!draft || (storageDraft.updatedAt || 0) >= (draft.updatedAt || 0))
  ) {
    draft = storageDraft;
  }

  const todayRecords = (dailyRecords || []).filter((r) => r.dateKey === todayKey);
  const latestTodayRecord = todayRecords[0] || null;

  // Case A: We have a draft with real progress for today
  if (draft && hasAnyDraftWork(draft)) {
    const variant = typeof draft.variant === 'number' ? draft.variant : 0;
    const taskVariants = normalizeTaskVariants(draft.taskVariants, variant);
    const savedIds = (draft.selectedLessonIds || []).filter((id) => Boolean(LESSONS_BY_ID[id]));
    const recScores = mergeRecordScoresForSet(dailyRecords, todayKey, variant);
    const importedScores = { t1: null, t2: null, t3: null, t4: null, t5: null };
    for (const k of TASK_IDS) {
      const fromDraft = draft.importedScores?.[k];
      const fromRec = recScores[k];
      if (fromDraft !== null && fromDraft !== undefined) importedScores[k] = fromDraft;
      else if (fromRec !== null && fromRec !== undefined && taskVariants[k] === variant) {
        importedScores[k] = fromRec;
      }
    }
    return {
      selectedLessonIds: savedIds.length > 0 ? savedIds : detectLearnedLessonIds(progressByLesson),
      variant,
      taskVariants,
      activeTask: draft.activeTask || 't1',
      t1Ans: draft.t1Ans || {},
      t2Ans: draft.t2Ans || {},
      t3Ans: draft.t3Ans || {},
      t4Idx: typeof draft.t4Idx === 'number' ? draft.t4Idx : 0,
      t4Scores: draft.t4Scores || {},
      t4Skipped: draft.t4Skipped || {},
      t5Idx: typeof draft.t5Idx === 'number' ? draft.t5Idx : 0,
      t5Results: draft.t5Results || {},
      importedScores,
      restoredFromRecord: false,
    };
  }

  // Case B: No live draft yet (e.g., upgraded from an earlier version), but today already has a saved record!
  if (latestTodayRecord) {
    const variant = typeof latestTodayRecord.variant === 'number' ? latestTodayRecord.variant : 0;
    const snap = latestTodayRecord.draftSnapshot || null;
    const taskVariants = normalizeTaskVariants(snap?.taskVariants, variant);
    const recIds = (snap?.selectedLessonIds || latestTodayRecord.lessonIds || []).filter((id) =>
      Boolean(LESSONS_BY_ID[id])
    );
    const mergedScores = mergeRecordScoresForSet(dailyRecords, todayKey, variant);
    return {
      selectedLessonIds: recIds.length > 0 ? recIds : detectLearnedLessonIds(progressByLesson),
      variant,
      taskVariants,
      activeTask: snap?.activeTask || firstUnfinishedTask(mergedScores),
      t1Ans: snap?.t1Ans || {},
      t2Ans: snap?.t2Ans || {},
      t3Ans: snap?.t3Ans || {},
      t4Idx: typeof snap?.t4Idx === 'number' ? snap.t4Idx : 0,
      t4Scores: snap?.t4Scores || {},
      t4Skipped: snap?.t4Skipped || {},
      t5Idx: typeof snap?.t5Idx === 'number' ? snap.t5Idx : 0,
      t5Results: snap?.t5Results || {},
      importedScores: mergedScores,
      restoredFromRecord: true,
    };
  }

  // Case C: Fresh day or empty draft — always merge newly learned/completed lessons into scope!
  const learnedNow = detectLearnedLessonIds(progressByLesson);
  const draftIds = (draft?.selectedLessonIds || []).filter((id) => Boolean(LESSONS_BY_ID[id]));
  const mergedScopeIds = Array.from(new Set([...draftIds, ...learnedNow]));
  const initVar = typeof draft?.variant === 'number' ? draft.variant : 0;
  return {
    selectedLessonIds: mergedScopeIds.length > 0 ? mergedScopeIds : learnedNow,
    variant: initVar,
    taskVariants: normalizeTaskVariants(draft?.taskVariants, initVar),
    activeTask: draft?.activeTask || 't1',
    t1Ans: {},
    t2Ans: {},
    t3Ans: {},
    t4Idx: 0,
    t4Scores: {},
    t4Skipped: {},
    t5Idx: 0,
    t5Results: {},
    importedScores: { t1: null, t2: null, t3: null, t4: null, t5: null },
    restoredFromRecord: false,
  };
}

export default function DailyHomework({
  showEnglish,
  progressByLesson,
  savedWords = [],
  dailyRecords,
  dailyDraft,
  appVersion = 'v18',
  onUpdateDailyDraft,
  onSaveDailyRecord,
  onDeleteDailyRecord,
  onAutoSaveWords,
  onBackToIndex,
  onOpenRewards,
}) {
  const todayKey = getTodayKey();
  const initialBoot = useMemo(
    () => bootDailyHomework(todayKey, dailyDraft, dailyRecords, progressByLesson),
    // Intentionally boot once per mount/day so live edits stay controlled locally
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayKey]
  );

  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'history'
  const [activeTask, setActiveTask] = useState(() => initialBoot.activeTask);

  // Learned lessons selection (restores today's draft/record if present, else defaults to learned lessons or Lesson 1)
  const [selectedLessonIds, setSelectedLessonIds] = useState(() => initialBoot.selectedLessonIds);
  const [variant, setVariant] = useState(() => initialBoot.variant);
  const [taskVariants, setTaskVariants] = useState(() => initialBoot.taskVariants);
  const [scopeExpanded, setScopeExpanded] = useState(false);
  const [savedToast, setSavedToast] = useState(() =>
    initialBoot.restoredFromRecord ? '✓ 已自动恢复今日未完成的作业进度！' : ''
  );

  // Snapshot savedWords on mount/scope change so auto-adding missed words mid-homework never reshuffles current questions!
  const [notebookSnapshot, setNotebookSnapshot] = useState(() => savedWords || []);

  // Scores restored from today's previously saved record (e.g. from older build before draft answers existed)
  const [importedScores, setImportedScores] = useState(() => initialBoot.importedScores);
  const hasLiveInteractionRef = useRef(false);
  const lastAutoSavedSigRef = useRef('');

  const hw = useMemo(
    () =>
      generateDailyHomework({
        lessonIds: selectedLessonIds,
        savedWords: notebookSnapshot,
        dateKey: todayKey,
        variant,
        taskVariants,
      }),
    [selectedLessonIds, notebookSnapshot, todayKey, variant, taskVariants]
  );

  // --- Task 1, 2, 3 answer states: { [itemId]: { picked, solved, firstRight } } ---
  const [t1Ans, setT1Ans] = useState(() => initialBoot.t1Ans);
  const [t2Ans, setT2Ans] = useState(() => initialBoot.t2Ans);
  const [t3Ans, setT3Ans] = useState(() => initialBoot.t3Ans);

  // --- Task 4: Whole-Character Freehand Dictation (10 chars, NO peek, NO top spoilers) ---
  const [t4Idx, setT4Idx] = useState(() => initialBoot.t4Idx);
  const [t4Scores, setT4Scores] = useState(() => initialBoot.t4Scores); // { [char]: score0to100 }
  const [t4Skipped, setT4Skipped] = useState(() => initialBoot.t4Skipped || {}); // { [char]: true }

  // --- Task 5: Timed Reading Aloud (3 paragraphs / poems) ---
  const task5List = hw.task5List || (hw.task5 ? [hw.task5] : []);
  const [t5Idx, setT5Idx] = useState(() =>
    Math.min(initialBoot.t5Idx || 0, Math.max(0, task5List.length - 1))
  );
  const activeT5 = task5List[t5Idx] || task5List[0] || null;
  const [t5Running, setT5Running] = useState(false);
  const [t5SecondsLeft, setT5SecondsLeft] = useState(activeT5?.limitSeconds || 60);
  const [t5MicStatus, setT5MicStatus] = useState('idle');
  const [t5Transcript, setT5Transcript] = useState('');
  const [t5CharMarks, setT5CharMarks] = useState({});
  const [t5SentResets, setT5SentResets] = useState({});
  const [t5Results, setT5Results] = useState(() => initialBoot.t5Results || {}); // { [passageId]: result }
  const activeT5Result = activeT5 ? t5Results[activeT5.id] || null : null;

  // Auto-persist today's live homework progress synchronously to both mirror key & App store
  useEffect(() => {
    const payload = {
      dateKey: todayKey,
      selectedLessonIds,
      variant,
      taskVariants,
      activeTask,
      t1Ans,
      t2Ans,
      t3Ans,
      t4Idx,
      t4Scores,
      t4Skipped,
      t5Idx,
      t5Results,
      importedScores,
      updatedAt: Date.now(),
    };
    try {
      localStorage.setItem(DAILY_DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
    onUpdateDailyDraft?.(payload);
  }, [
    todayKey,
    selectedLessonIds,
    variant,
    taskVariants,
    activeTask,
    t1Ans,
    t2Ans,
    t3Ans,
    t4Idx,
    t4Scores,
    t4Skipped,
    t5Idx,
    t5Results,
    importedScores,
    onUpdateDailyDraft,
  ]);

  const t5TimerRef = useRef(null);
  const t5RecRef = useRef(null);
  const t5RunningRef = useRef(false);
  const t5StartedAtRef = useRef(null);
  const t5LimitRef = useRef(activeT5?.limitSeconds || 60);
  const t5CommittedRef = useRef('');
  const t5LatestTranscriptRef = useRef('');
  const t5LatestMarksRef = useRef({});
  const t5LatestResetsRef = useRef({});

  const stopT5Hardware = useCallback(() => {
    t5RunningRef.current = false;
    if (t5TimerRef.current) {
      clearInterval(t5TimerRef.current);
      t5TimerRef.current = null;
    }
    if (t5RecRef.current) {
      try {
        t5RecRef.current.onend = null;
        t5RecRef.current.onresult = null;
        t5RecRef.current.onerror = null;
        t5RecRef.current.stop();
      } catch {
        // Ignore cleanup errors
      }
      t5RecRef.current = null;
    }
  }, []);

  // Reset task answers cleanly when homework set changes (lessons toggled or reshuffled)
  const resetHomeworkState = useCallback(
    (nextLimit) => {
      stopSpeaking();
      stopT5Hardware();
      hasLiveInteractionRef.current = false;
      lastAutoSavedSigRef.current = '';
      setT1Ans({});
      setT2Ans({});
      setT3Ans({});
      setT4Idx(0);
      setT4Scores({});
      setT4Skipped({});
      setT5Idx(0);
      setT5Running(false);
      setT5SecondsLeft(nextLimit || 60);
      setT5MicStatus('idle');
      setT5Transcript('');
      setT5CharMarks({});
      setT5SentResets({});
      setT5Results({});
      setImportedScores({ t1: null, t2: null, t3: null, t4: null, t5: null });
      t5LatestTranscriptRef.current = '';
      t5LatestMarksRef.current = {};
      t5LatestResetsRef.current = {};
      setSavedToast('');
    },
    [stopT5Hardware]
  );

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopT5Hardware();
    };
  }, [stopT5Hardware]);

  // --- Task 4 Whole-Character Dictation Handlers ---
  const activeWriteItem = hw.task4[Math.min(t4Idx, Math.max(0, hw.task4.length - 1))];

  const handleT4Evaluated = useCallback(
    (res) => {
      if (!activeWriteItem) return;
      hasLiveInteractionRef.current = true;
      setT4Skipped((prev) => {
        if (!prev[activeWriteItem.char]) return prev;
        const next = { ...prev };
        delete next[activeWriteItem.char];
        return next;
      });
      setT4Scores((prev) => ({
        ...prev,
        [activeWriteItem.char]: Math.max(prev[activeWriteItem.char] || 0, res.score),
      }));
      if (!res.passed && onAutoSaveWords) {
        onAutoSaveWords({
          word: activeWriteItem.word || activeWriteItem.char,
          pinyin: activeWriteItem.pinyin || getCharPinyin(activeWriteItem.char),
          audioKey: activeWriteItem.audioKey || null,
          zh: activeWriteItem.tipZh || `听写易错字“${activeWriteItem.char}”：${activeWriteItem.word}`,
          en: activeWriteItem.en || '',
          source: 'homework',
          lessonLabel: activeWriteItem.lessonLabel || '',
        });
      }
      playAudioKey(activeWriteItem.audioKey, {
        fallbackText: `${activeWriteItem.char}，${activeWriteItem.word}`,
      });
    },
    [activeWriteItem, onAutoSaveWords]
  );

  const handleT4ManualConfirm = useCallback(
    (res) => {
      if (!activeWriteItem) return;
      hasLiveInteractionRef.current = true;
      setT4Skipped((prev) => {
        if (!prev[activeWriteItem.char]) return prev;
        const next = { ...prev };
        delete next[activeWriteItem.char];
        return next;
      });
      setT4Scores((prev) => ({
        ...prev,
        [activeWriteItem.char]: Math.max(prev[activeWriteItem.char] || 0, res.score),
      }));
    },
    [activeWriteItem]
  );

  const handleSkipT4Char = () => {
    if (!activeWriteItem) return;
    hasLiveInteractionRef.current = true;
    setT4Skipped((prev) => ({ ...prev, [activeWriteItem.char]: true }));
    setT4Scores((prev) => ({ ...prev, [activeWriteItem.char]: prev[activeWriteItem.char] ?? 0 }));
    if (onAutoSaveWords) {
      onAutoSaveWords({
        word: activeWriteItem.word || activeWriteItem.char,
        pinyin: activeWriteItem.pinyin || getCharPinyin(activeWriteItem.char),
        audioKey: activeWriteItem.audioKey || null,
        zh: activeWriteItem.tipZh || `听写跳过字“${activeWriteItem.char}”：${activeWriteItem.word}`,
        en: activeWriteItem.en || '',
        source: 'homework',
        lessonLabel: activeWriteItem.lessonLabel || '',
      });
    }
    playAudioKey(activeWriteItem.audioKey, {
      fallbackText: `${activeWriteItem.char}，${activeWriteItem.word}`,
    });
  };

  // --- Task 5 Tracking Helper ---
  const computeT5Tracking = useCallback((task5Data, transcript, charMarks, sentResets = {}) => {
    const sents = task5Data?.para?.sentences || [];
    const fullText = sents.map((s) => s.text).join('');
    const targetHanzi = extractHanzi(fullText);
    const total = targetHanzi.length;
    const micAlign = transcript ? alignSpokenToTarget(fullText, transcript) : null;

    const sentMeta = [];
    let runningOffset = 0;
    for (const s of sents) {
      const sHz = extractHanzi(s.text);
      const resetAt = sentResets[s.id];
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
      if (charMarks[i]) st = charMarks[i];
      statuses[i] = st;
      if (st === 'ok') okCount += 1;
      else if (st === 'err') {
        errCount += 1;
        const ch = targetHanzi[i];
        if (!missedChars.includes(ch)) missedChars.push(ch);
      }
    }

    let cursorIdx = -1;
    for (let i = 0; i < total; i += 1) {
      if (statuses[i] === null) {
        cursorIdx = i;
        break;
      }
    }

    return {
      sents,
      total,
      statuses,
      okCount,
      errCount,
      unreadCount: total - okCount - errCount,
      cursorIdx,
      missedChars,
      usedMic,
    };
  }, []);

  const t5Tracking = useMemo(
    () => computeT5Tracking(activeT5, t5Transcript, t5CharMarks, t5SentResets),
    [computeT5Tracking, activeT5, t5Transcript, t5CharMarks, t5SentResets]
  );

  const handleSelectT5Passage = (nextIdx) => {
    stopSpeaking();
    stopT5Hardware();
    const target = task5List[nextIdx] || task5List[0];
    setT5Idx(nextIdx);
    setT5Running(false);
    setT5MicStatus('idle');
    setT5SecondsLeft(target?.limitSeconds || 60);
    setT5Transcript('');
    setT5CharMarks({});
    setT5SentResets({});
    t5CommittedRef.current = '';
    t5LatestTranscriptRef.current = '';
    t5LatestMarksRef.current = {};
    t5LatestResetsRef.current = {};
  };

  const finishT5 = useCallback(
    (ranOutOfTime) => {
      stopT5Hardware();
      if (!activeT5) return;
      const track = computeT5Tracking(
        activeT5,
        t5LatestTranscriptRef.current,
        t5LatestMarksRef.current,
        t5LatestResetsRef.current
      );
      const elapsed = ranOutOfTime
        ? t5LimitRef.current
        : Math.max(1, Math.round((Date.now() - (t5StartedAtRef.current || Date.now())) / 1000));
      const attempted = track.okCount + track.errCount;
      const completionRatio = track.total > 0 ? attempted / track.total : 0;
      const accuracyCoverage = track.total > 0 ? Math.round((track.okCount / track.total) * 85) : 0;
      const paceMax = ranOutOfTime ? 8 : 15;
      const paceScore = attempted > 0 ? Math.round(paceMax * completionRatio) : 0;
      const score = Math.max(0, Math.min(100, accuracyCoverage + paceScore));

      if (track.missedChars.length > 0 && onAutoSaveWords && activeT5.lessonId) {
        const srcLesson = LESSONS_BY_ID[activeT5.lessonId];
        if (srcLesson) {
          const missedEntries = buildReadingMissedEntries(srcLesson, track.missedChars, 'homework', 8);
          if (missedEntries.length > 0) {
            onAutoSaveWords(missedEntries);
          }
        }
      }

      hasLiveInteractionRef.current = true;
      setT5Running(false);
      setT5MicStatus('idle');
      setT5Results((prev) => ({
        ...prev,
        [activeT5.id]: {
          score,
          okCount: track.okCount,
          errCount: track.errCount,
          unreadCount: track.unreadCount,
          totalChars: track.total,
          missedChars: track.missedChars.slice(0, 12),
          elapsed,
          attempted,
        },
      }));
    },
    [computeT5Tracking, activeT5, onAutoSaveWords, stopT5Hardware]
  );

  const startT5 = () => {
    if (!activeT5) return;
    stopSpeaking();
    stopT5Hardware();
    const limit = activeT5.limitSeconds || 60;
    t5LimitRef.current = limit;
    t5StartedAtRef.current = Date.now();
    t5CommittedRef.current = '';
    t5LatestTranscriptRef.current = '';
    t5LatestMarksRef.current = {};
    t5LatestResetsRef.current = {};
    t5RunningRef.current = true;

    setT5SecondsLeft(limit);
    setT5Running(true);
    setT5Results((prev) => {
      if (!prev[activeT5.id]) return prev;
      const next = { ...prev };
      delete next[activeT5.id];
      return next;
    });
    setT5Transcript('');
    setT5CharMarks({});
    setT5SentResets({});
    setT5MicStatus('idle');

    const sessionTargetHanzi = extractHanzi(
      (activeT5.para?.sentences || []).map((s) => s.text).join('')
    );

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const startLoop = () => {
        if (!t5RunningRef.current) return;
        try {
          const rec = new SR();
          rec.lang = 'zh-CN';
          rec.continuous = true;
          rec.interimResults = true;
          rec.maxAlternatives = 5;
          let segFull = '';

          rec.onstart = () => {
            if (t5RunningRef.current) setT5MicStatus('listening');
          };
          rec.onresult = (ev) => {
            if (!t5RunningRef.current) return;
            let fin = '';
            let inter = '';
            for (let i = 0; i < ev.results.length; i += 1) {
              const piece = pickBestAlternative(ev.results[i], sessionTargetHanzi);
              if (ev.results[i].isFinal) fin += piece;
              else inter += piece;
            }
            segFull = fin + inter;
            const combined = t5CommittedRef.current + segFull;
            t5LatestTranscriptRef.current = combined;
            setT5Transcript(combined);
          };
          rec.onerror = (ev) => {
            const err = ev?.error || 'blocked';
            if (err === 'no-speech' || err === 'aborted') return;
            setT5MicStatus('blocked');
          };
          rec.onend = () => {
            t5CommittedRef.current += segFull;
            segFull = '';
            if (t5RunningRef.current) {
              setTimeout(() => {
                if (t5RunningRef.current) startLoop();
              }, 10);
            }
          };
          t5RecRef.current = rec;
          rec.start();
        } catch {
          setT5MicStatus('blocked');
        }
      };
      startLoop();
    } else {
      setT5MicStatus('unsupported');
    }

    t5TimerRef.current = setInterval(() => {
      if (!t5RunningRef.current) return;
      const elapsed = Math.floor((Date.now() - t5StartedAtRef.current) / 1000);
      const left = Math.max(0, t5LimitRef.current - elapsed);
      setT5SecondsLeft(left);
      if (left <= 0) finishT5(true);
    }, 250);
  };

  // --- Computed Scores for All 5 Tasks (0–100 each) ---
  const liveT1Score = useMemo(() => calcQuizScore(hw.task1, t1Ans), [hw.task1, t1Ans]);
  const liveT2Score = useMemo(() => calcQuizScore(hw.task2, t2Ans), [hw.task2, t2Ans]);
  const liveT3Score = useMemo(() => calcQuizScore(hw.task3, t3Ans), [hw.task3, t3Ans]);
  const liveT4Score = useMemo(() => {
    if (!hw.task4.length) return null;
    const done = hw.task4.filter((item) => t4Scores[item.char] !== undefined);
    if (done.length < hw.task4.length) return null;
    const avg = done.reduce((sum, item) => sum + t4Scores[item.char], 0) / done.length;
    return Math.round(avg);
  }, [hw.task4, t4Scores]);
  const liveT5Score = useMemo(() => {
    if (!task5List.length) return null;
    const done = task5List.filter((p) => t5Results[p.id]?.score !== undefined);
    if (done.length < task5List.length) return null;
    const avg = done.reduce((sum, p) => sum + t5Results[p.id].score, 0) / done.length;
    return Math.round(avg);
  }, [task5List, t5Results]);

  const t1Score = liveT1Score !== null ? liveT1Score : (importedScores.t1 ?? null);
  const t2Score = liveT2Score !== null ? liveT2Score : (importedScores.t2 ?? null);
  const t3Score = liveT3Score !== null ? liveT3Score : (importedScores.t3 ?? null);
  const t4Score = liveT4Score !== null ? liveT4Score : (importedScores.t4 ?? null);
  const t5Score = liveT5Score !== null ? liveT5Score : (importedScores.t5 ?? null);

  const liveTaskScores = {
    t1: liveT1Score,
    t2: liveT2Score,
    t3: liveT3Score,
    t4: liveT4Score,
    t5: liveT5Score,
  };

  const taskScores = {
    t1: t1Score,
    t2: t2Score,
    t3: t3Score,
    t4: t4Score,
    t5: t5Score,
  };

  // Partial progress labels for in-progress tasks
  const t1Solved = hw.task1.filter((it) => t1Ans[it.id]?.solved).length;
  const t2Solved = hw.task2.filter((it) => t2Ans[it.id]?.solved).length;
  const t3Solved = hw.task3.filter((it) => t3Ans[it.id]?.solved).length;
  const t4Solved = hw.task4.filter((it) => t4Scores[it.char] !== undefined).length;
  const t5Solved = task5List.filter((p) => t5Results[p.id]?.score !== undefined).length;
  const partialLabels = {
    t1: t1Solved > 0 && t1Solved < hw.task1.length ? `${t1Solved}/${hw.task1.length} 题` : null,
    t2: t2Solved > 0 && t2Solved < hw.task2.length ? `${t2Solved}/${hw.task2.length} 题` : null,
    t3: t3Solved > 0 && t3Solved < hw.task3.length ? `${t3Solved}/${hw.task3.length} 题` : null,
    t4: t4Solved > 0 && t4Solved < hw.task4.length ? `${t4Solved}/${hw.task4.length} 字` : null,
    t5: t5Solved > 0 && t5Solved < task5List.length ? `${t5Solved}/${task5List.length} 段` : null,
  };

  const completedTaskValues = Object.values(taskScores).filter((v) => v !== null);
  const completedCount = completedTaskValues.length;
  const overallScore = computeWeightedDailyScore(taskScores);

  const buildTodayRecord = useCallback(() => {
    const now = new Date();
    return {
      id: `hw-${Date.now()}`,
      dateKey: todayKey,
      variant,
      timeLabel: now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      lessonIds: hw.lessonIds,
      lessonNames: hw.lessonNames,
      completedCount,
      overallScore,
      scores: {
        t1: t1Score,
        t2: t2Score,
        t3: t3Score,
        t4: t4Score,
        t5: t5Score,
      },
      draftSnapshot: {
        dateKey: todayKey,
        selectedLessonIds,
        variant,
        taskVariants,
        activeTask,
        t1Ans,
        t2Ans,
        t3Ans,
        t4Idx,
        t4Scores,
        t4Skipped,
        t5Idx,
        t5Results,
        importedScores,
      },
    };
  }, [
    todayKey,
    variant,
    taskVariants,
    hw.lessonIds,
    hw.lessonNames,
    completedCount,
    overallScore,
    t1Score,
    t2Score,
    t3Score,
    t4Score,
    t5Score,
    selectedLessonIds,
    activeTask,
    t1Ans,
    t2Ans,
    t3Ans,
    t4Idx,
    t4Scores,
    t4Skipped,
    t5Idx,
    t5Results,
    importedScores,
  ]);

  // Automatically sync completed tasks to dailyRecords whenever the user completes a task live
  useEffect(() => {
    if (!hasLiveInteractionRef.current || completedCount === 0) return;
    const sig = `${todayKey}|v${variant}|${t1Score}|${t2Score}|${t3Score}|${t4Score}|${t5Score}`;
    if (sig === lastAutoSavedSigRef.current) return;
    lastAutoSavedSigRef.current = sig;
    onSaveDailyRecord(buildTodayRecord());
    setSavedToast(`✓ 已自动保存进度（${completedCount}/5 项 · 综合 ${overallScore} 分）`);
  }, [
    todayKey,
    variant,
    completedCount,
    overallScore,
    t1Score,
    t2Score,
    t3Score,
    t4Score,
    t5Score,
    buildTodayRecord,
    onSaveDailyRecord,
  ]);

  const learnedIdsNow = useMemo(
    () => detectLearnedLessonIds(progressByLesson),
    [progressByLesson]
  );
  const missingLearnedCount = learnedIdsNow.filter((id) => !selectedLessonIds.includes(id)).length;

  const handleToggleLessonScope = (lessonId) => {
    setNotebookSnapshot(savedWords || []);
    setSelectedLessonIds((prev) => {
      const exists = prev.includes(lessonId);
      if (exists && prev.length === 1) return prev; // Always keep at least 1 lesson
      const next = exists ? prev.filter((id) => id !== lessonId) : [...prev, lessonId];
      const nextTaskVars = normalizeTaskVariants(null, variant);
      setTaskVariants(nextTaskVars);
      const nextHw = generateDailyHomework({
        lessonIds: next,
        savedWords: savedWords || [],
        dateKey: todayKey,
        variant,
        taskVariants: nextTaskVars,
      });
      resetHomeworkState(nextHw.task5List?.[0]?.limitSeconds);
      return next;
    });
  };

  const handleToggleUnitScope = (unit) => {
    const unitIds = unit.lessons.filter((l) => l.ready).map((l) => l.id);
    if (unitIds.length === 0) return;
    setNotebookSnapshot(savedWords || []);
    setSelectedLessonIds((prev) => {
      const allSelected = unitIds.every((id) => prev.includes(id));
      let next;
      if (allSelected) {
        next = prev.filter((id) => !unitIds.includes(id));
        if (next.length === 0) next = [unitIds[0]];
      } else {
        next = Array.from(new Set([...prev, ...unitIds]));
      }
      const nextTaskVars = normalizeTaskVariants(null, variant);
      setTaskVariants(nextTaskVars);
      const nextHw = generateDailyHomework({
        lessonIds: next,
        savedWords: savedWords || [],
        dateKey: todayKey,
        variant,
        taskVariants: nextTaskVars,
      });
      resetHomeworkState(nextHw.task5List?.[0]?.limitSeconds);
      return next;
    });
  };

  const handleSyncAllLearnedScope = () => {
    const next = Array.from(new Set([...selectedLessonIds, ...learnedIdsNow]));
    setNotebookSnapshot(savedWords || []);
    setSelectedLessonIds(next);
    const nextTaskVars = normalizeTaskVariants(null, variant);
    setTaskVariants(nextTaskVars);
    const nextHw = generateDailyHomework({
      lessonIds: next,
      savedWords: savedWords || [],
      dateKey: todayKey,
      variant,
      taskVariants: nextTaskVars,
    });
    resetHomeworkState(nextHw.task5List?.[0]?.limitSeconds);
  };

  const handleSelectAllScope = () => {
    const next = [...READY_LESSON_IDS];
    setNotebookSnapshot(savedWords || []);
    setSelectedLessonIds(next);
    const nextTaskVars = normalizeTaskVariants(null, variant);
    setTaskVariants(nextTaskVars);
    const nextHw = generateDailyHomework({
      lessonIds: next,
      savedWords: savedWords || [],
      dateKey: todayKey,
      variant,
      taskVariants: nextTaskVars,
    });
    resetHomeworkState(nextHw.task5List?.[0]?.limitSeconds);
  };

  // Reshuffle ONLY the specified section (t1..t5), preserving all other 4 sections' questions, answers, and scores!
  const handleReshuffleTask = (taskId) => {
    const meta = TASK_META.find((m) => m.id === taskId) || TASK_META[0];
    stopSpeaking();
    const nextTaskVars = {
      ...taskVariants,
      [taskId]: (taskVariants[taskId] ?? variant) + 1,
    };
    setTaskVariants(nextTaskVars);
    setImportedScores((prev) => ({ ...prev, [taskId]: null }));
    lastAutoSavedSigRef.current = '';

    if (taskId === 't1') {
      setT1Ans({});
    } else if (taskId === 't2') {
      setT2Ans({});
    } else if (taskId === 't3') {
      setT3Ans({});
    } else if (taskId === 't4') {
      setT4Idx(0);
      setT4Scores({});
      setT4Skipped({});
    } else if (taskId === 't5') {
      stopT5Hardware();
      const nextHw = generateDailyHomework({
        lessonIds: selectedLessonIds,
        savedWords: notebookSnapshot,
        dateKey: todayKey,
        variant,
        taskVariants: nextTaskVars,
      });
      setT5Idx(0);
      setT5Running(false);
      setT5SecondsLeft(nextHw.task5List?.[0]?.limitSeconds || 60);
      setT5MicStatus('idle');
      setT5Transcript('');
      setT5CharMarks({});
      setT5SentResets({});
      setT5Results({});
      t5LatestTranscriptRef.current = '';
      t5LatestMarksRef.current = {};
      t5LatestResetsRef.current = {};
    }
    setActiveTask(taskId);
    setSavedToast(`✓ 已为「任务 ${meta.num} · ${meta.title}」换了一套新题，其他 4 关成绩已保留！`);
  };

  const handleSaveTodayRecord = () => {
    if (completedCount === 0) return;
    lastAutoSavedSigRef.current = `${todayKey}|v${variant}|${t1Score}|${t2Score}|${t3Score}|${t4Score}|${t5Score}`;
    onSaveDailyRecord(buildTodayRecord());
    setSavedToast(`✓ 今日成绩已保存到打卡记录（${completedCount}/5 项 · 综合 ${overallScore} 分）！`);
  };

  const handleResumeRecord = (rec) => {
    stopSpeaking();
    stopT5Hardware();
    const snap = rec.draftSnapshot || null;
    const nextVariant = typeof rec.variant === 'number' ? rec.variant : 0;
    const nextTaskVars = normalizeTaskVariants(snap?.taskVariants, nextVariant);
    const recIds = (snap?.selectedLessonIds || rec.lessonIds || []).filter((id) =>
      Boolean(LESSONS_BY_ID[id])
    );
    const nextIds = recIds.length > 0 ? recIds : detectLearnedLessonIds(progressByLesson);
    const nextScores = {
      t1: rec.scores?.t1 ?? null,
      t2: rec.scores?.t2 ?? null,
      t3: rec.scores?.t3 ?? null,
      t4: rec.scores?.t4 ?? null,
      t5: rec.scores?.t5 ?? null,
    };
    hasLiveInteractionRef.current = false;
    lastAutoSavedSigRef.current = '';
    setSelectedLessonIds(nextIds);
    setVariant(nextVariant);
    setTaskVariants(nextTaskVars);
    setT1Ans(snap?.t1Ans || {});
    setT2Ans(snap?.t2Ans || {});
    setT3Ans(snap?.t3Ans || {});
    setT4Idx(typeof snap?.t4Idx === 'number' ? snap.t4Idx : 0);
    setT4Scores(snap?.t4Scores || {});
    setT4Skipped(snap?.t4Skipped || {});
    setT5Idx(typeof snap?.t5Idx === 'number' ? snap.t5Idx : 0);
    setT5Results(snap?.t5Results || {});
    setImportedScores(nextScores);
    setActiveTask(firstUnfinishedTask(nextScores));
    setActiveTab('today');
    setSavedToast('✓ 已接着上次未完成的作业继续！');
  };

  // --- Parent Report Analytics (History Tab) ---
  const historyStats = useMemo(() => {
    const list = dailyRecords || [];
    const uniqueDays = new Set(list.map((r) => r.dateKey)).size;
    const avgOverall =
      list.length > 0
        ? Math.round(list.reduce((s, r) => s + (r.overallScore || 0), 0) / list.length)
        : null;

    const perSkill = TASK_META.map((m) => {
      const vals = list
        .map((r) => r.scores?.[m.id])
        .filter((v) => v !== null && v !== undefined);
      const avg = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
      return { ...m, avg, count: vals.length };
    });

    const ranked = perSkill.filter((s) => s.avg !== null).sort((a, b) => b.avg - a.avg);
    const strongest = ranked[0] || null;
    const focusNext = ranked.length > 1 ? ranked[ranked.length - 1] : null;

    return { totalRuns: list.length, uniqueDays, avgOverall, perSkill, strongest, focusNext };
  }, [dailyRecords]);

  // --- Quiz Click Helpers ---
  const handlePickT1 = (item, opt) => {
    if (t1Ans[item.id]?.solved) return;
    hasLiveInteractionRef.current = true;
    const isFirstTry = !t1Ans[item.id];
    const solved = Boolean(opt.isCorrect);
    setT1Ans((prev) => ({
      ...prev,
      [item.id]: {
        picked: opt.id,
        solved,
        firstRight: prev[item.id] ? prev[item.id].firstRight : solved && isFirstTry,
      },
    }));
    if (solved) {
      playAudioKey(item.audioKey, { fallbackText: `${item.char}，${item.word}` });
    } else if (onAutoSaveWords) {
      onAutoSaveWords({
        word: item.word || item.char,
        pinyin: item.pinyin || getCharPinyin(item.word || item.char),
        audioKey: item.audioKey || null,
        zh: item.meaningZh || `生字“${item.char}”：${item.word}`,
        en: '',
        source: 'homework',
        lessonLabel: item.lessonLabel || '',
      });
    }
  };

  const handlePickT2 = (q, optId) => {
    if (t2Ans[q.id]?.solved) return;
    hasLiveInteractionRef.current = true;
    const isFirstTry = !t2Ans[q.id];
    const solved = optId === q.answer;
    setT2Ans((prev) => ({
      ...prev,
      [q.id]: {
        picked: optId,
        solved,
        firstRight: prev[q.id] ? prev[q.id].firstRight : solved && isFirstTry,
      },
    }));
    if (solved) {
      playAudioKey(q.audioKey, { fallbackText: q.word });
    } else if (onAutoSaveWords) {
      const correctOpt = (q.options || []).find((o) => o.id === q.answer);
      onAutoSaveWords({
        word: q.word,
        pinyin: q.pinyin || getCharPinyin(q.word),
        audioKey: q.audioKey || null,
        zh: correctOpt ? correctOpt.text : q.feedbackZh || '',
        en: q.feedbackEn || '',
        source: 'homework',
        lessonLabel: q.lessonLabel || '',
      });
    }
  };

  const handlePickT3 = (q, pickedVal) => {
    if (t3Ans[q.id]?.solved) return;
    hasLiveInteractionRef.current = true;
    const isFirstTry = !t3Ans[q.id];
    const solved = pickedVal === q.answer;
    setT3Ans((prev) => ({
      ...prev,
      [q.id]: {
        picked: pickedVal,
        solved,
        firstRight: prev[q.id] ? prev[q.id].firstRight : solved && isFirstTry,
      },
    }));
    if (solved && q.kind === 'lookAlike') {
      playAudioKey(q.audioKey, {
        fallbackText: `${q.sentenceBefore}${q.answer}${q.sentenceAfter}`,
      });
    } else if (!solved && q.kind === 'lookAlike' && onAutoSaveWords) {
      onAutoSaveWords({
        word: q.answer,
        pinyin: getCharPinyin(q.answer),
        audioKey: q.audioKey || null,
        zh: q.explanationZh || `易混字：${q.sentenceBefore}【${q.answer}】${q.sentenceAfter}`,
        en: q.explanationEn || '',
        source: 'homework',
        lessonLabel: q.lessonLabel || '',
      });
    }
  };

  const renderRestoredBanner = (taskId, nextTaskId, nextLabel) => {
    if (liveTaskScores[taskId] !== null || importedScores[taskId] === null || importedScores[taskId] === undefined) {
      return null;
    }
    return (
      <div
        className="feedback-banner ok"
        style={{
          marginBottom: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <span>
          ✓ 本项任务今天已完成并记录成绩（<strong>{importedScores[taskId]} / 100 分</strong>）！你可以直接进入下一项任务，也可以在下方重新练习刷新成绩。
        </span>
        {nextTaskId && (
          <button
            className="btn-primary"
            style={{ padding: '6px 12px', fontSize: 12.5 }}
            onClick={() => setActiveTask(nextTaskId)}
          >
            {nextLabel} <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  };

  return (
    <section className="stage-panel" aria-label="每日小作业与成绩记录">
      {/* Daily Homework Hero */}
      <div className="daily-hero">
        <div>
          <span className="unit-tag">📅 每日小作业 · {todayKey} · {appVersion}</span>
          <h1 className="daily-h1">每天 5 项小复习，轻松巩固学过的课文！</h1>
          <p className="daily-sub">
            从已学课文中随机抽取「认字 · 词义 · 闯关 · 写字 · 朗读」5 项小任务，每项满分 100 分，答题进度会自动保存，刷新页面也能接着做。
            {showEnglish &&
              ' — 5 bite-sized daily review tasks (100 pts each) with auto-saved progress.'}
          </p>
        </div>

        <div className="daily-tab-switch">
          <button
            id="daily-tab-today"
            className={activeTab === 'today' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setActiveTab('today')}
          >
            <CalendarCheck size={16} /> 今日 5 项小作业
          </button>
          <button
            id="daily-tab-history"
            className={activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setActiveTab('history')}
          >
            <BarChart3 size={16} /> 每日打卡记录 ({dailyRecords.length})
          </button>
        </div>
      </div>

      {activeTab === 'today' ? (
        <>
          {/* Learned Lessons Picker (Compact & Unit-Grouped for all 27 lessons) + Reshuffle */}
          <div className="daily-scope-bar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
                  复习范围：已选 {selectedLessonIds.length} / {READY_LESSON_IDS.length} 课
                </span>
                <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  （{selectedLessonIds.slice(0, 4).map((id) => `第${LESSONS_BY_ID[id]?.lessonNumber}课`).join('、')}
                  {selectedLessonIds.length > 4 ? ` 等 ${selectedLessonIds.length} 课` : ''}）
                </span>
                <button
                  id="daily-scope-expand-btn"
                  className="select-chip"
                  onClick={() => setScopeExpanded((v) => !v)}
                >
                  {scopeExpanded ? '收起选课面板 ▲' : '按单元勾选已学课文 ▾'}
                </button>
                {missingLearnedCount > 0 && (
                  <button
                    id="daily-scope-sync-learned-btn"
                    className="select-chip active"
                    onClick={handleSyncAllLearnedScope}
                  >
                    + 加入全部已学课文（共 {learnedIdsNow.length} 课）
                  </button>
                )}
                {selectedLessonIds.length < READY_LESSON_IDS.length && (
                  <button
                    id="daily-scope-all-btn"
                    className="select-chip"
                    onClick={handleSelectAllScope}
                  >
                    全选本册 {READY_LESSON_IDS.length} 课
                  </button>
                )}
              </div>

              {(() => {
                const activeMeta = TASK_META.find((m) => m.id === activeTask) || TASK_META[0];
                return (
                  <button
                    id="daily-reshuffle-btn"
                    className="btn-secondary"
                    style={{ padding: '6px 13px', fontSize: 12.5 }}
                    onClick={() => handleReshuffleTask(activeTask)}
                    title={`只更换「任务 ${activeMeta.num} · ${activeMeta.title}」的题目，其他 4 关的答题记录与成绩全部保留`}
                  >
                    <Shuffle size={14} /> 换一套「{activeMeta.short}」新题
                  </button>
                );
              })()}
            </div>

            {scopeExpanded && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8, borderTop: '1px dashed var(--border-soft)' }}>
                {COURSE_UNITS.map((unit) => {
                  const readyEntries = unit.lessons.filter((l) => l.ready && LESSONS_BY_ID[l.id]);
                  const unitAllChecked = readyEntries.every((l) => selectedLessonIds.includes(l.id));
                  return (
                    <div key={unit.id} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        className={`select-chip ${unitAllChecked ? 'active' : ''}`}
                        style={{ fontWeight: 700, fontSize: 12 }}
                        onClick={() => handleToggleUnitScope(unit)}
                        title={`一键勾选/取消${unit.unitNumber}`}
                      >
                        {unitAllChecked ? '✓ ' : ''}{unit.unitNumber}
                      </button>
                      {readyEntries.map((entry) => {
                        const L = LESSONS_BY_ID[entry.id];
                        const checked = selectedLessonIds.includes(entry.id);
                        return (
                          <button
                            key={entry.id}
                            id={`daily-scope-${entry.id}`}
                            className={`select-chip ${checked ? 'active' : ''}`}
                            style={{ fontSize: 12 }}
                            onClick={() => handleToggleLessonScope(entry.id)}
                          >
                            {checked ? '✓ ' : ''}第{L.lessonNumber}课《{L.title}》
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5-Task Scoreboard & Navigation */}
          <div className="daily-task-grid" role="tablist" aria-label="今日 5 项小作业">
            {TASK_META.map((m) => {
              const sc = taskScores[m.id];
              const partial = partialLabels[m.id];
              const isAct = activeTask === m.id;
              return (
                <button
                  key={m.id}
                  id={`daily-task-tab-${m.id}`}
                  role="tab"
                  aria-selected={isAct}
                  className={`daily-task-pill ${isAct ? 'active' : ''} ${sc !== null ? 'completed' : ''}`}
                  onClick={() => {
                    stopSpeaking();
                    setActiveTask(m.id);
                  }}
                >
                  <div className="daily-task-pill-top">
                    <span className="daily-task-num">
                      任务 {m.num} · 占 {m.weight}%
                    </span>
                    <span className={`daily-score-badge ${scoreColorClass(sc)}`}>
                      {sc !== null ? `${sc} 分` : partial || '待完成'}
                    </span>
                  </div>
                  <div className="daily-task-name">{m.title}</div>
                  <div className="daily-task-desc">{m.desc}</div>
                </button>
              );
            })}
          </div>

          {/* Overall Daily Score & Save Record Bar */}
          <div className="daily-save-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-primary)' }}>
                今日进度：<strong style={{ color: 'var(--brand-green)' }}>{completedCount} / 5</strong> 项已完成
              </span>
              {overallScore !== null && (
                <span className="daily-overall-pill" title="听写占30% · 朗读占25% · 认字/词义/闯关各占15%">
                  <Trophy size={14} /> 加权综合分：<strong>{overallScore} / 100</strong>
                </span>
              )}
              {(() => {
                const todayGrade = gradeDailyScore(overallScore, completedCount === 5);
                return completedCount === 5 ? (
                  <span
                    className={`rewards-inline-grade tone-${todayGrade.tone}`}
                    title={todayGrade.labelZh}
                  >
                    🍯 今日评级 <strong>{todayGrade.grade}</strong> ·{' '}
                    <strong>{todayGrade.total > 0 ? `+${todayGrade.total} 积分` : '0 积分'}</strong>
                    {todayGrade.bonus > 0 ? '（含满分 +5 奖励！）' : ''}
                  </span>
                ) : (
                  <span className="rewards-inline-hint">
                    🍯 完成全部 5 项按 A–F 赢积分（A=10分，满分 A+=15分，&lt;60分/未完成=0分）
                  </span>
                );
              })()}
              {savedToast && (
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--brand-green)' }}>
                  {savedToast}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {onOpenRewards && (
                <button
                  id="daily-open-rewards-btn"
                  className="btn-secondary"
                  style={{ padding: '7px 12px', fontSize: 12.5 }}
                  onClick={onOpenRewards}
                >
                  🎁 礼物兑换屋
                </button>
              )}
              <button
                id="daily-save-record-btn"
                className={completedCount === 5 ? 'btn-primary' : 'btn-secondary'}
                disabled={completedCount === 0}
                onClick={handleSaveTodayRecord}
              >
                <CheckCircle2 size={15} />
                {completedCount === 5 ? '🎉 提交并保存今日打卡' : '保存当前已完成成绩'}
              </button>
            </div>
          </div>

          {/* ================= TASK 1: CHARACTER RECOGNITION ================= */}
          {activeTask === 't1' && (
            <div className="challenge-card">
              <div className="daily-task-head">
                <div>
                  <h3>任务 1 · 认字听音关（{hw.task1.length} 题 · 满分 100 分）</h3>
                  <p>看汉字，选出正确的拼音和课文组词（优先抽查生词本 + 多课混合，一次选对得满分，重试选对得一半分）。</p>
                </div>
                {t1Score !== null && (
                  <span className="daily-big-score">{t1Score} / 100 分</span>
                )}
              </div>

              {renderRestoredBanner('t1', 't2', '进入任务 2：词义小测验')}

              <div className="quiz-list">
                {hw.task1.map((item, idx) => {
                  const rec = t1Ans[item.id];
                  return (
                    <div key={item.id} className="quiz-item">
                      <div className="daily-q-meta">
                        <span>
                          第 {idx + 1} 题 · {item.lessonLabel}
                          {item.fromNotebook && (
                            <span
                              style={{
                                marginLeft: 6,
                                padding: '1px 6px',
                                borderRadius: 99,
                                fontSize: 11,
                                fontWeight: 700,
                                background: '#fde8e4',
                                color: '#b42318',
                              }}
                            >
                              🔖 生词本重点
                            </span>
                          )}
                        </span>
                        {rec?.solved && (
                          <button
                            className="btn-secondary"
                            style={{ padding: '3px 10px', fontSize: 12 }}
                            onClick={() =>
                              playAudioKey(item.audioKey, {
                                fallbackText: `${item.char}，${item.word}`,
                              })
                            }
                          >
                            <Volume2 size={13} /> 听读音
                          </button>
                        )}
                      </div>

                      <div className="daily-char-prompt">
                        <span className="daily-big-hanzi">{item.char}</span>
                        <span style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                          这个字怎么读？最常组成哪个词？
                        </span>
                      </div>

                      <div className="daily-opt-grid">
                        {item.options.map((opt) => {
                          let cls = 'comp-option-btn';
                          if (rec?.picked === opt.id) {
                            cls += opt.isCorrect ? ' correct' : ' wrong';
                          } else if (rec?.solved && opt.isCorrect) {
                            cls += ' correct';
                          }
                          return (
                            <button
                              key={opt.id}
                              className={cls}
                              onClick={() => handlePickT1(item, opt)}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {rec && (
                        <div className={`feedback-banner ${rec.solved ? 'ok' : 'retry'}`}>
                          {rec.solved
                            ? `✓ 认识啦！“${item.char}”读作 ${item.pinyin}（${item.word}）— ${item.meaningZh}`
                            : '再仔细看看字形和偏旁，换一个选项试试！'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {t1Score !== null && (
                <div className="daily-next-footer">
                  <span>任务 1 完成！得分 <strong>{t1Score} / 100</strong></span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {t1Score < 100 && (
                      <button
                        id="daily-t1-reshuffle-footer-btn"
                        className="btn-secondary"
                        onClick={() => handleReshuffleTask('t1')}
                      >
                        <Shuffle size={14} /> 换一套本关新题冲满分
                      </button>
                    )}
                    <button className="btn-primary" onClick={() => setActiveTask('t2')}>
                      进入任务 2：词义小测验 <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TASK 2: WORD MEANING QUIZ ================= */}
          {activeTask === 't2' && (
            <div className="challenge-card">
              <div className="daily-task-head">
                <div>
                  <h3>任务 2 · 词义小测验（{hw.task2.length} 题 · 满分 100 分）</h3>
                  <p>结合课文原句，为每个学过的词语挑出正确的解释！</p>
                </div>
                {t2Score !== null && (
                  <span className="daily-big-score">{t2Score} / 100 分</span>
                )}
              </div>

              {renderRestoredBanner('t2', 't3', '进入任务 3：趣味小游戏')}

              <div className="quiz-list">
                {hw.task2.map((q, idx) => {
                  const rec = t2Ans[q.id];
                  const parts = q.contextZh.split(/【|】/);
                  return (
                    <div key={q.id} className="quiz-item">
                      <div className="daily-q-meta">
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                          <span>第 {idx + 1} 题 · {q.lessonLabel}</span>
                          <strong style={{ fontFamily: 'var(--font-serif-cn)', fontSize: 22, color: 'var(--brand-green)' }}>
                            {q.word}
                          </strong>
                          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--brand-terracotta)' }}>
                            {q.pinyin}
                          </span>
                        </div>
                        <button
                          className="btn-secondary"
                          style={{ padding: '3px 10px', fontSize: 12 }}
                          onClick={() => playAudioKey(q.audioKey, { fallbackText: q.word })}
                        >
                          <Volume2 size={13} /> 听读音
                        </button>
                      </div>

                      <p style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif-cn)', fontSize: 14.5, color: 'var(--ink-secondary)' }}>
                        原句：“
                        {parts.map((part, pIdx) =>
                          pIdx === 1 ? (
                            <strong key={pIdx} style={{ color: 'var(--brand-terracotta)', background: 'var(--bg-terracotta-tint)', padding: '1px 5px', borderRadius: 5 }}>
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
                          if (rec?.picked === opt.id) {
                            cls += opt.id === q.answer ? ' correct' : ' wrong';
                          } else if (rec?.solved && opt.id === q.answer) {
                            cls += ' correct';
                          }
                          return (
                            <button
                              key={opt.id}
                              className={cls}
                              onClick={() => handlePickT2(q, opt.id)}
                            >
                              <strong style={{ marginRight: 8 }}>{opt.id.toUpperCase()}.</strong>
                              {opt.text}
                            </button>
                          );
                        })}
                      </div>

                      {rec && (
                        <div className={`feedback-banner ${rec.solved ? 'ok' : 'retry'}`}>
                          {rec.solved ? q.feedbackZh : `再想想“${q.word}”在句子里的画面，换一个试试！`}
                          {rec.solved && showEnglish && q.feedbackEn && (
                            <div style={{ marginTop: 4, opacity: 0.85 }}>{q.feedbackEn}</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {t2Score !== null && (
                <div className="daily-next-footer">
                  <span>任务 2 完成！得分 <strong>{t2Score} / 100</strong></span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {t2Score < 100 && (
                      <button
                        id="daily-t2-reshuffle-footer-btn"
                        className="btn-secondary"
                        onClick={() => handleReshuffleTask('t2')}
                      >
                        <Shuffle size={14} /> 换一套本关新题冲满分
                      </button>
                    )}
                    <button className="btn-primary" onClick={() => setActiveTask('t3')}>
                      进入任务 3：趣味小游戏 <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TASK 3: MIXED MINI-GAMES ================= */}
          {activeTask === 't3' && (
            <div className="challenge-card">
              <div className="daily-task-head">
                <div>
                  <h3>任务 3 · 趣味闯关混合题（{hw.task3.length} 题 · 满分 100 分）</h3>
                  <p>随机抽取「火眼金睛辨字形」+「品读妙句思考题」，检验灵活运用！</p>
                </div>
                {t3Score !== null && (
                  <span className="daily-big-score">{t3Score} / 100 分</span>
                )}
              </div>

              {renderRestoredBanner('t3', 't4', '进入任务 4：田字格写字')}

              <div className="quiz-list">
                {hw.task3.map((q, idx) => {
                  const rec = t3Ans[q.id];
                  if (q.kind === 'lookAlike') {
                    return (
                      <div key={q.id} className="quiz-item">
                        <div className="daily-q-meta">
                          <span>第 {idx + 1} 题 · 火眼金睛 · {q.lessonLabel}</span>
                          <button
                            className="btn-secondary"
                            style={{ padding: '3px 10px', fontSize: 12 }}
                            onClick={() =>
                              playAudioKey(q.audioKey, {
                                fallbackText: `${q.sentenceBefore}${q.answer}${q.sentenceAfter}`,
                              })
                            }
                          >
                            <Volume2 size={13} /> 听整句
                          </button>
                        </div>

                        <p className="quiz-sentence">
                          {q.sentenceBefore}
                          <span className="blank-slot">{rec?.picked || '？'}</span>
                          {q.sentenceAfter}
                        </p>

                        <div className="option-row">
                          {q.options.map((opt) => {
                            let cls = 'option-chip';
                            if (rec?.picked === opt) {
                              cls += opt === q.answer ? ' correct' : ' wrong';
                            } else if (rec?.solved && opt === q.answer) {
                              cls += ' correct';
                            }
                            return (
                              <button
                                key={opt}
                                className={cls}
                                onClick={() => handlePickT3(q, opt)}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {rec && (
                          <div className={`feedback-banner ${rec.solved ? 'ok' : 'retry'}`}>
                            <strong>{rec.solved ? '答对了！' : '再看看偏旁部首：'}</strong>
                            {q.explanationZh}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={q.id} className="quiz-item">
                      <div className="daily-q-meta">
                        <span>第 {idx + 1} 题 · 品读妙句 · {q.lessonLabel}</span>
                      </div>
                      <p className="quiz-sentence" style={{ fontSize: 17, marginBottom: 10 }}>
                        {q.questionZh}
                      </p>
                      <div className="comp-options">
                        {q.options.map((opt) => {
                          let cls = 'comp-option-btn';
                          if (rec?.picked === opt.id) {
                            cls += opt.id === q.answer ? ' correct' : ' wrong';
                          } else if (rec?.solved && opt.id === q.answer) {
                            cls += ' correct';
                          }
                          return (
                            <button
                              key={opt.id}
                              className={cls}
                              onClick={() => handlePickT3(q, opt.id)}
                            >
                              <strong style={{ marginRight: 8 }}>{opt.id.toUpperCase()}.</strong>
                              {opt.text}
                            </button>
                          );
                        })}
                      </div>
                      {rec && (
                        <div className={`feedback-banner ${rec.solved ? 'ok' : 'retry'}`}>
                          {rec.solved ? q.feedbackZh : '差一点点，再回想一下课文的画面感，重选一次！'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {t3Score !== null && (
                <div className="daily-next-footer">
                  <span>任务 3 完成！得分 <strong>{t3Score} / 100</strong></span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {t3Score < 100 && (
                      <button
                        id="daily-t3-reshuffle-footer-btn"
                        className="btn-secondary"
                        onClick={() => handleReshuffleTask('t3')}
                      >
                        <Shuffle size={14} /> 换一套本关新题冲满分
                      </button>
                    )}
                    <button className="btn-primary" onClick={() => setActiveTask('t4')}>
                      进入任务 4：田字格写字 <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TASK 4: TIANZIGE DICTATION (10 CHARS, NO PEEK, NO TOP SPOILERS) ================= */}
          {activeTask === 't4' && activeWriteItem && (
            <div className="challenge-card">
              <div className="daily-task-head">
                <div>
                  <h3>任务 4 · 田字格听写抽查（{hw.task4.length} 个字 · 满分 100 分）</h3>
                  <p>优先从「我的生词本」与多课一类字中抽取 {hw.task4.length} 个字盲写听写（无提示字表、不可偷看），写完后自动揭晓汉字并记分！</p>
                </div>
                {t4Score !== null && (
                  <span className="daily-big-score">{t4Score} / 100 分</span>
                )}
              </div>

              {renderRestoredBanner('t4', 't5', '进入任务 5：限时朗读抽查')}

              {/* Numbered-only progress bar (1..10) — ZERO characters or pinyin shown above! */}
              <div
                id="daily-t4-progress-dots"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                  marginBottom: 16,
                }}
                role="tablist"
                aria-label="听写进度（共 10 字）"
              >
                {hw.task4.map((item, idx) => {
                  const sc = t4Scores[item.char];
                  const isSkipped = Boolean(t4Skipped[item.char]);
                  const isWrong = isSkipped || (sc !== undefined && sc < 75);
                  const isRight = !isSkipped && sc !== undefined && sc >= 75;
                  const isAct = t4Idx === idx;
                  return (
                    <button
                      key={`dot-${idx}-${item.char}`}
                      id={`daily-t4-dot-${idx}`}
                      role="tab"
                      aria-selected={isAct}
                      className={`select-chip ${isAct ? 'active' : ''}`}
                      style={{
                        minWidth: 42,
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: 13,
                        background: isAct
                          ? 'var(--brand-green)'
                          : isWrong
                            ? '#fde8e4'
                            : isRight
                              ? '#e7f5ec'
                              : 'var(--bg-surface)',
                        color: isAct
                          ? '#fff'
                          : isWrong
                            ? '#b42318'
                            : isRight
                              ? '#166534'
                              : 'var(--ink-secondary)',
                        borderColor: isAct
                          ? 'var(--brand-green)'
                          : isWrong
                            ? '#f1b5aa'
                            : isRight
                              ? '#86cb9f'
                              : 'var(--border-subtle)',
                      }}
                      title={
                        isWrong
                          ? `第 ${idx + 1} 字：未通过（✕ 写错了）`
                          : isRight
                            ? `第 ${idx + 1} 字：已通过（✓ 写对了）`
                            : `第 ${idx + 1} 字：待听写`
                      }
                      onClick={() => setT4Idx(idx)}
                    >
                      {isWrong ? `✕ ${idx + 1}` : isRight ? `✓ ${idx + 1}` : `${idx + 1}`}
                    </button>
                  );
                })}
                <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginLeft: 4 }}>
                  已查 {t4Solved} / {hw.task4.length} 字（写对{' '}
                  {hw.task4.filter((it) => !t4Skipped[it.char] && (t4Scores[it.char] ?? 0) >= 75).length}{' '}
                  字）
                </span>
              </div>

              {(() => {
                const t4SolvedActive = t4Scores[activeWriteItem.char] !== undefined;
                const t4SkippedActive = Boolean(t4Skipped[activeWriteItem.char]);
                const t4RightActive =
                  !t4SkippedActive && t4SolvedActive && (t4Scores[activeWriteItem.char] ?? 0) >= 75;
                const padPrompt = t4SkippedActive
                  ? `已跳过并自动收入生词本：正确汉字为“${activeWriteItem.char}”（${activeWriteItem.word}）。可重写或点「下一个字」继续！`
                  : t4RightActive
                    ? `✓ 本字已写对：“${activeWriteItem.char}”（${activeWriteItem.word}）。可直接点「下一个字」继续！`
                    : t4SolvedActive
                      ? `✕ 本字未通过：“${activeWriteItem.char}”（${activeWriteItem.word}）。可再写一遍，或点「下一个字」继续！`
                      : `听写第 ${t4Idx + 1}/${hw.task4.length} 字：先完整写出整个汉字「${activeWriteItem.dictationPrompt} (${activeWriteItem.pinyin})」，再点「写好了，检查」！`;

                return (
                  <div className="hanzi-studio-grid">
                    <FreehandDictationPad
                      char={activeWriteItem.char}
                      charData={ALL_HANZI_DATA[activeWriteItem.char]}
                      size={256}
                      promptStatus={padPrompt}
                      onEvaluated={handleT4Evaluated}
                      onManualConfirm={handleT4ManualConfirm}
                      extraButtons={
                        <>
                          <button
                            id="daily-t4-audio-btn"
                            className="btn-secondary"
                            style={{ padding: '7px 13px', fontSize: 12.5 }}
                            onClick={() =>
                              playAudioKey(activeWriteItem.audioKey, {
                                fallbackText: `${activeWriteItem.char}，${activeWriteItem.word}`,
                              })
                            }
                          >
                            <Volume2 size={14} /> 听读音
                          </button>
                          {!t4SolvedActive && (
                            <button
                              id="daily-t4-skip-btn"
                              className="btn-secondary"
                              style={{ padding: '7px 12px', fontSize: 12.5 }}
                              onClick={handleSkipT4Char}
                              title="实在想不起来时可跳过（判为错字并自动加入生词本）"
                            >
                              不会写 / 跳过
                            </button>
                          )}
                        </>
                      }
                    />

                    <div className="char-detail-panel">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="unit-tag">
                          第 {t4Idx + 1} / {hw.task4.length} 字 · {activeWriteItem.lessonLabel}
                        </span>
                        {activeWriteItem.fromNotebook && (
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 99,
                              fontSize: 11.5,
                              fontWeight: 700,
                              background: '#fde8e4',
                              color: '#b42318',
                            }}
                          >
                            🔖 来自生词本
                          </span>
                        )}
                      </div>
                      <div className="char-big-meta" style={{ marginTop: 8 }}>
                        <span className="char-big-word">
                          {t4SolvedActive ? activeWriteItem.char : activeWriteItem.dictationPrompt}
                        </span>
                        <span className="char-big-py">{activeWriteItem.pinyin}</span>
                      </div>
                      <div className="char-props">
                        {t4SolvedActive && (
                          <span className="char-prop-pill">部首：<strong>{activeWriteItem.radical}</strong></span>
                        )}
                        <span className="char-prop-pill">结构：<strong>{activeWriteItem.structure}</strong></span>
                        <span className="char-prop-pill">
                          {t4SolvedActive ? (
                            <>组词：<strong>{activeWriteItem.word}</strong></>
                          ) : (
                            <>词语提示：<strong>{activeWriteItem.dictationPrompt}</strong></>
                          )}
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        <button
                          className="btn-secondary"
                          disabled={t4Idx === 0}
                          onClick={() => setT4Idx((i) => Math.max(0, i - 1))}
                        >
                          上一个字
                        </button>
                        {t4Idx < hw.task4.length - 1 && (
                          <button
                            id="daily-t4-next-btn"
                            className="btn-primary"
                            onClick={() => setT4Idx((i) => i + 1)}
                          >
                            下一个字 <ArrowRight size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {t4Score !== null && (
                <div className="daily-next-footer">
                  <span>
                    任务 4 完成！{hw.task4.length} 个字中写对{' '}
                    <strong>
                      {hw.task4.filter((it) => !t4Skipped[it.char] && (t4Scores[it.char] ?? 0) >= 75).length}
                    </strong>{' '}
                    个，得分 <strong>{t4Score} / 100</strong>
                  </span>
                  <button className="btn-primary" onClick={() => setActiveTask('t5')}>
                    进入任务 5：限时朗读抽查 <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ================= TASK 5: TIMED READING ALOUD (3 PASSAGES) ================= */}
          {activeTask === 't5' && activeT5 && (
            <div className="challenge-card">
              <div className="daily-task-head">
                <div>
                  <span className="unit-tag">
                    朗读 {t5Idx + 1}/{task5List.length} · 第 {activeT5.lessonNumber} 课《{activeT5.lessonTitle}》· {activeT5.para.sceneTitle}
                  </span>
                  <h3 style={{ marginTop: 6 }}>任务 5 · 限时朗读抽查（共 {task5List.length} 段 · 满分 100 分）</h3>
                  <p>依次朗读下面 {task5List.length} 段课文或古诗，读对变绿、漏读或读错变红，完成后按 {task5List.length} 段平均分记分！</p>
                </div>
                <div
                  className={`clock-pill ${
                    t5Running
                      ? t5SecondsLeft <= 10
                        ? 'urgent'
                        : t5SecondsLeft <= 20
                          ? 'warn'
                          : ''
                      : ''
                  }`}
                >
                  <Timer size={20} />
                  {formatClock(t5Running ? t5SecondsLeft : activeT5.limitSeconds)}
                </div>
              </div>

              {renderRestoredBanner('t5', null, '')}

              {/* Multi-Passage Switcher (3 Readings) */}
              <div
                id="daily-t5-passage-tabs"
                style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}
                role="tablist"
                aria-label="今日朗读段落列表"
              >
                {task5List.map((pItem, pIdx) => {
                  const pRes = t5Results[pItem.id];
                  const isAct = pIdx === t5Idx;
                  return (
                    <button
                      key={pItem.id}
                      id={`daily-t5-tab-${pIdx}`}
                      role="tab"
                      aria-selected={isAct}
                      className={`select-chip ${isAct ? 'active' : ''}`}
                      style={{
                        padding: '6px 12px',
                        fontSize: 12.5,
                        fontWeight: 700,
                        background: isAct
                          ? 'var(--brand-green)'
                          : pRes
                            ? '#e7f5ec'
                            : 'var(--bg-surface)',
                        color: isAct ? '#fff' : pRes ? '#166534' : 'var(--ink-secondary)',
                        borderColor: isAct
                          ? 'var(--brand-green)'
                          : pRes
                            ? '#86cb9f'
                            : 'var(--border-subtle)',
                      }}
                      onClick={() => handleSelectT5Passage(pIdx)}
                    >
                      朗读 {pIdx + 1} · 第{pItem.lessonNumber}课
                      {pRes ? `（✓ ${pRes.score}分）` : '（待读）'}
                    </button>
                  );
                })}
              </div>

              {!t5Running ? (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '12px 0 16px', flexWrap: 'wrap' }}>
                  <button id="daily-t5-start-btn" className="btn-primary" onClick={startT5}>
                    <Mic size={16} /> {activeT5Result ? `重读本段（朗读 ${t5Idx + 1}）` : `开始朗读第 ${t5Idx + 1} 段`}
                  </button>
                  {activeT5Result && (
                    <span className="daily-big-score">本段得分：{activeT5Result.score} / 100 分</span>
                  )}
                  {t5Score !== null && (
                    <span className="daily-score-badge great" style={{ fontSize: 13, padding: '5px 12px' }}>
                      🎉 全部 {task5List.length} 段均分：{t5Score} / 100 分
                    </span>
                  )}
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '10px 0' }}>
                    <div className="live-counts">
                      <span className="c-ok">✅ 读对 {t5Tracking.okCount} 字</span>
                      <span className="c-err">❌ 读错/漏读 {t5Tracking.errCount} 字</span>
                      <span className="c-left">⏳ 未读 {t5Tracking.unreadCount}/{t5Tracking.total} 字</span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className="btn-secondary"
                        onClick={() => {
                          stopT5Hardware();
                          setT5Running(false);
                          setT5MicStatus('idle');
                        }}
                      >
                        取消
                      </button>
                      <button
                        id="daily-t5-finish-btn"
                        className="btn-coral"
                        onClick={() => finishT5(false)}
                      >
                        <Check size={15} /> 读完了，立即打分
                      </button>
                    </div>
                  </div>

                  <div className={`mic-live-box ${t5MicStatus === 'listening' ? 'active' : t5MicStatus === 'blocked' || t5MicStatus === 'unsupported' ? 'blocked' : ''}`}>
                    {t5MicStatus === 'listening' ? (
                      <>
                        <strong>🎤 麦克风实时追踪中（按普通话拼音比对）：</strong>
                        {t5Transcript ? `「${t5Transcript.slice(-45)}」` : '请大声开始朗读……'}
                      </>
                    ) : t5MicStatus === 'blocked' || t5MicStatus === 'unsupported' ? (
                      <>
                        <strong>⚠️ 未开启麦克风权限：</strong>可点右侧「✓ 整句读对」或点任意字手动标绿/标红！
                      </>
                    ) : (
                      <><strong>🎤 正在启动麦克风…</strong></>
                    )}
                  </div>
                </>
              )}

              {/* Paragraph Sentences with Live Green/Red Character Tracking */}
              <div style={{ marginTop: 14 }}>
                {(() => {
                  let offset = 0;
                  return t5Tracking.sents.map((s, sIdx) => {
                    const startOff = offset;
                    let sOk = 0;
                    let sErr = 0;
                    let sTot = 0;

                    const rendered = Array.from(s.text).map((ch, cIdx) => {
                      const isHz = /[\u4e00-\u9fff]/.test(ch);
                      const py = activeT5.complexPinyinMap[ch];
                      const inner = py ? (
                        <ruby className="complex-ruby">
                          {ch}
                          <rt>{py}</rt>
                        </ruby>
                      ) : (
                        ch
                      );
                      if (!isHz) return <span key={cIdx}>{inner}</span>;

                      const cur = offset;
                      offset += 1;
                      sTot += 1;
                      const st = t5Tracking.statuses[cur];
                      if (st === 'ok') sOk += 1;
                      else if (st === 'err') sErr += 1;

                      const cls = [
                        'ch-btn',
                        t5Running ? 'interactive' : '',
                        st === 'ok' ? 'ch-ok' : '',
                        st === 'err' ? 'ch-err' : '',
                        t5Running && cur === t5Tracking.cursorIdx ? 'ch-cur' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');

                      return (
                        <span
                          key={cIdx}
                          className={cls}
                          onClick={() => {
                            if (!t5Running) return;
                            setT5CharMarks((prev) => {
                              const next = { ...prev };
                              next[cur] = st === 'ok' ? 'err' : 'ok';
                              t5LatestMarksRef.current = next;
                              return next;
                            });
                          }}
                        >
                          {inner}
                        </span>
                      );
                    });

                    const endOff = offset - 1;
                    return (
                      <div
                        key={s.id}
                        className={`timed-sent-row ${sTot > 0 && sOk === sTot ? 'read' : sErr > 0 ? 'stumble' : ''}`}
                      >
                        <span className="timed-sent-num">{sIdx + 1}.</span>
                        <div className="timed-sent-text">{rendered}</div>
                        {t5Running && (
                          <div className="timed-sent-btns">
                            <button
                              className={sOk === sTot ? 'btn-primary' : 'btn-secondary'}
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              onClick={() => {
                                setT5CharMarks((prev) => {
                                  const next = { ...prev };
                                  for (let i = startOff; i <= endOff; i += 1) next[i] = 'ok';
                                  t5LatestMarksRef.current = next;
                                  return next;
                                });
                              }}
                            >
                              <Check size={12} /> 整句读对
                            </button>
                            {(sOk > 0 || sErr > 0) && (
                              <button
                                className="btn-secondary"
                                style={{ padding: '4px 10px', fontSize: 12 }}
                                onClick={() => {
                                  setT5CharMarks((prev) => {
                                    const next = { ...prev };
                                    for (let i = startOff; i <= endOff; i += 1) delete next[i];
                                    t5LatestMarksRef.current = next;
                                    return next;
                                  });
                                  setT5SentResets((prev) => {
                                    const next = { ...prev, [s.id]: t5LatestTranscriptRef.current.length };
                                    t5LatestResetsRef.current = next;
                                    return next;
                                  });
                                }}
                              >
                                ↺ 重置本句
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>

              {activeT5Result && (
                <div className="score-card" style={{ marginTop: 14 }}>
                  <div className="score-circle">
                    <span className="score-num">{activeT5Result.score}</span>
                    <span className="score-den">/ 100 分</span>
                  </div>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif-cn)', fontSize: 18 }}>
                      {activeT5Result.score >= 90
                        ? '🏆 读得又准又流利！'
                        : activeT5Result.score >= 75
                          ? '🌟 很棒！再把标红的字巩固一下！'
                          : '🌱 继续加油，点红字听读音后再来一遍！'}
                    </h4>
                    <div className="score-metrics">
                      <span className="metric-pill">读对：<strong style={{ color: '#165b36' }}>{activeT5Result.okCount}/{activeT5Result.totalChars}</strong></span>
                      <span className="metric-pill">读错/漏读：<strong style={{ color: '#b42318' }}>{activeT5Result.errCount}</strong></span>
                      <span className="metric-pill">用时：<strong>{activeT5Result.elapsed} 秒</strong></span>
                    </div>
                    {activeT5Result.missedChars.length > 0 && (
                      <div className="chip-row" style={{ marginTop: 8 }}>
                        {activeT5Result.missedChars.map((ch) => (
                          <button
                            key={ch}
                            className="btn-secondary"
                            style={{ padding: '3px 10px', fontSize: 12.5, borderColor: '#c93b2b', color: '#b42318' }}
                            onClick={() => speakChinese(ch, { rate: 0.85 })}
                          >
                            <Volume2 size={12} /> {ch}
                          </button>
                        ))}
                      </div>
                    )}
                    {t5Idx < task5List.length - 1 && (
                      <div style={{ marginTop: 12 }}>
                        <button
                          id="daily-t5-next-passage-btn"
                          className="btn-primary"
                          onClick={() => handleSelectT5Passage(t5Idx + 1)}
                        >
                          进入下一段朗读（朗读 {t5Idx + 2}/{task5List.length}） <ArrowRight size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* ================= TAB 2: PARENT & KID PROGRESS LOG ================= */
        <div className="history-panel">
          <div className="history-kpi-grid">
            <div className="history-kpi-card">
              <span className="history-kpi-label">累计完成作业</span>
              <span className="history-kpi-val">{historyStats.totalRuns} 次</span>
            </div>
            <div className="history-kpi-card">
              <span className="history-kpi-label">累计打卡天数</span>
              <span className="history-kpi-val">{historyStats.uniqueDays} 天</span>
            </div>
            <div className="history-kpi-card">
              <span className="history-kpi-label">历史平均总分</span>
              <span className="history-kpi-val" style={{ color: 'var(--brand-green)' }}>
                {historyStats.avgOverall !== null ? `${historyStats.avgOverall} 分` : '—'}
              </span>
            </div>
            <div className="history-kpi-card">
              <span className="history-kpi-label">家长小观察</span>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-primary)' }}>
                {historyStats.strongest
                  ? `最擅长：${historyStats.strongest.short} (${historyStats.strongest.avg}分)`
                  : '完成首次打卡后自动生成'}
              </span>
              {historyStats.focusNext && (
                <span style={{ fontSize: 12, color: 'var(--brand-terracotta)' }}>
                  可多练习：{historyStats.focusNext.short} ({historyStats.focusNext.avg}分)
                </span>
              )}
            </div>
          </div>

          {/* 5-Skill Average Progress Bars */}
          <div className="challenge-card">
            <h3 style={{ margin: '0 0 12px', fontFamily: 'var(--font-serif-cn)', fontSize: 19 }}>
              5 项语文能力平均分（满分为 100 分）
            </h3>
            <div className="skill-bars-list">
              {historyStats.perSkill.map((sk) => (
                <div key={sk.id} className="skill-bar-row">
                  <span className="skill-bar-label">
                    任务 {sk.num} · {sk.short}
                  </span>
                  <div className="skill-bar-track">
                    <div
                      className={`skill-bar-fill ${scoreColorClass(sk.avg)}`}
                      style={{ width: `${sk.avg ?? 0}%` }}
                    />
                  </div>
                  <span className="skill-bar-score">
                    {sk.avg !== null ? `${sk.avg} 分` : '暂无'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Daily Record Cards */}
          <div className="challenge-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-serif-cn)', fontSize: 19 }}>
                每日打卡成绩档案（家长与孩子共览）
              </h3>
              <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: 12.5 }} onClick={() => setActiveTab('today')}>
                <Sparkles size={13} /> 去做今日小作业
              </button>
            </div>

            {dailyRecords.length === 0 ? (
              <div className="empty-history-box">
                <p style={{ margin: '0 0 10px', fontSize: 15 }}>还没有保存过每日小作业打卡记录哦！</p>
                <button className="btn-primary" onClick={() => setActiveTab('today')}>
                  开始今天的第 1 次打卡 <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <div className="record-cards-list">
                {dailyRecords.map((rec) => {
                  const { doneCount, allFiveDone, avg } = inspectRecordScores(rec);
                  const doneNum = rec.completedCount ?? doneCount;
                  const graded = gradeDailyScore(avg ?? rec.overallScore, allFiveDone);
                  const canResume = rec.dateKey === todayKey && doneNum < 5;
                  return (
                    <article key={rec.id} className="record-card">
                      <div className="record-card-head">
                        <div>
                          <strong style={{ fontSize: 16, color: 'var(--ink-primary)' }}>
                            📅 {rec.dateKey}
                          </strong>
                          <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginLeft: 8 }}>
                            {rec.timeLabel} · 已完成 {doneNum}/5 项 · 复习范围：{(rec.lessonNames || []).slice(0, 4).join('、')}
                            {(rec.lessonNames || []).length > 4 ? ` 等 ${rec.lessonNames.length} 课` : ''}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {canResume && (
                            <button
                              id="resume-daily-record-btn"
                              className="btn-primary"
                              style={{ padding: '5px 12px', fontSize: 12.5 }}
                              onClick={() => handleResumeRecord(rec)}
                            >
                              ▶ 继续完成
                            </button>
                          )}
                          <span
                            className={`rewards-inline-grade tone-${graded.tone}`}
                            title={graded.labelZh}
                          >
                            {allFiveDone ? `${graded.grade} · 🍯 +${graded.total} 分` : '未完成 · 0 分'}
                          </span>
                          <span className={`daily-score-badge large ${scoreColorClass(avg ?? rec.overallScore)}`}>
                            综合 {avg ?? rec.overallScore} / 100
                          </span>
                          <button
                            className="btn-icon"
                            style={{ width: 28, height: 28 }}
                            title="删除此条记录"
                            onClick={() => onDeleteDailyRecord(rec.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="record-pills-row">
                        {TASK_META.map((m) => {
                          const val = rec.scores?.[m.id];
                          return (
                            <span key={m.id} className={`record-task-chip ${scoreColorClass(val)}`}>
                              {m.short}：{val !== null && val !== undefined ? `${val}分` : '未做'}
                            </span>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-start' }}>
        <button className="btn-secondary" onClick={onBackToIndex}>
          ← 返回课文目录
        </button>
      </div>
    </section>
  );
}
