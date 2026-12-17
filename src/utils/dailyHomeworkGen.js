import { LESSONS_BY_ID, READY_LESSON_IDS } from '../data/lessonsIndex';
import { extractHanzi } from './readingAlign';

// Deterministic seeded PRNG so today's homework stays stable across refreshes
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isLessonAutoCompleted(lesson, prog) {
  if (!lesson || !prog) return false;
  const totalNew = lesson.newCharacters?.length || 0;
  const newDone = (prog.masteredNewChars?.length || 0) >= totalNew;

  const gamesDone = Object.values(prog.challengeStats || {}).filter(Boolean).length >= 4;

  const totalWrite = lesson.writingChars?.length || 0;
  const writeDone =
    totalWrite > 0
      ? (prog.masteredChars?.length || 0) >= totalWrite
      : true;

  return newDone && gamesDone && writeDone;
}

export function isLessonCompleted(lesson, prog) {
  if (!lesson || !prog) return false;
  return Boolean(prog.markedCompleted) || isLessonAutoCompleted(lesson, prog);
}

export function detectLearnedLessonIds(progressByLesson) {
  const learned = READY_LESSON_IDS.filter((id) => {
    const p = progressByLesson?.[id];
    const lesson = LESSONS_BY_ID[id];
    if (!p) return false;
    return (
      Boolean(p.markedCompleted) ||
      isLessonCompleted(lesson, p) ||
      (p.masteredNewChars?.length || 0) > 0 ||
      (p.masteredChars?.length || 0) > 0 ||
      (p.bestReadScore !== null && p.bestReadScore !== undefined) ||
      Object.values(p.challengeStats || {}).some(Boolean) ||
      (p.journalEntries?.length || 0) > 0
    );
  });
  return learned.length > 0 ? learned : [READY_LESSON_IDS[0]];
}

/**
 * Balanced round-robin sampler across lessons so multi-lesson homework
 * genuinely mixes questions from several classes rather than clustering in one.
 */
function pickBalancedAcrossLessons(items, count, rng, keyFn = (x) => x.id || x.char) {
  const byLesson = new Map();
  for (const item of items) {
    const lid = item.lessonId || 'other';
    if (!byLesson.has(lid)) byLesson.set(lid, []);
    byLesson.get(lid).push(item);
  }
  const buckets = shuffleWithRng([...byLesson.values()], rng).map((list) =>
    shuffleWithRng(list, rng)
  );
  const picked = [];
  const seen = new Set();
  let progressed = true;
  while (picked.length < count && progressed) {
    progressed = false;
    for (const bucket of buckets) {
      while (bucket.length > 0) {
        const candidate = bucket.shift();
        const key = keyFn(candidate);
        if (!seen.has(key)) {
          seen.add(key);
          picked.push(candidate);
          progressed = true;
          break;
        }
      }
      if (picked.length >= count) break;
    }
  }
  return shuffleWithRng(picked, rng);
}

function buildMaskPrompt(word, targetChar) {
  if (!word || !word.includes(targetChar)) return '___';
  return word.replace(targetChar, ' ___ ').replace(/\s+/g, ' ').trim();
}

/**
 * Generates a richer, ~20-minute 5-task Daily Review & Homework set combining multiple learned classes
 * plus characters/words from the child's Unknown Notebook (我的生词本):
 *  Task 1: Character Recognition (10 items — prioritizes 生词本 + mixed across classes)
 *  Task 2: Word Meaning Quiz (8 items — prioritizes 生词本 + mixed across classes)
 *  Task 3: Mixed Mini-Game Review (4 lookAlikes + 4 comprehension = 8 items)
 *  Task 4: Tianzige Dictation Spelling Test (10 chars — prioritizes 生词本 + mixed across classes)
 *  Task 5: Timed Reading Aloud (3 paragraphs/poems mixed across classes)
 */
export function generateDailyHomework({
  lessonIds,
  savedWords = [],
  dateKey = getTodayKey(),
  variant = 0,
}) {
  const validIds = (lessonIds || []).filter((id) => Boolean(LESSONS_BY_ID[id]));
  const activeIds = validIds.length > 0 ? validIds : [READY_LESSON_IDS[0]];
  const lessons = activeIds.map((id) => LESSONS_BY_ID[id]);

  // Extract normalized notebook words & Hanzi chars (most-missed / newest first)
  const sortedNotebook = [...(savedWords || [])].sort(
    (a, b) => (b.missCount || 1) - (a.missCount || 1) || (b.lastMissedAt || b.addedAt || 0) - (a.lastMissedAt || a.addedAt || 0)
  );
  const notebookWordsSet = new Set(sortedNotebook.map((w) => w.word).filter(Boolean));
  const notebookCharsOrdered = [];
  const notebookCharMeta = new Map();
  for (const entry of sortedNotebook) {
    const chars = extractHanzi(entry.word || '');
    for (const ch of chars) {
      if (!notebookCharMeta.has(ch)) {
        notebookCharsOrdered.push(ch);
        notebookCharMeta.set(ch, entry);
      }
    }
  }

  // Keep seed deterministic for today's lesson scope + variant
  const seedStr = `${dateKey}|${activeIds.slice().sort().join(',')}|v${variant}`;
  const rng = mulberry32(hashString(seedStr));

  // Global lookup registries across all 27 lessons (for notebook character enrichment & fallback distractors)
  const globalNewCharByChar = new Map();
  const globalWriteCharByChar = new Map();
  const globalCharPool = [];
  for (const lid of READY_LESSON_IDS) {
    const L = LESSONS_BY_ID[lid];
    const lbl = `第 ${L.lessonNumber} 课《${L.title}》`;
    for (const nc of L.newCharacters || []) {
      const enriched = { ...nc, lessonId: L.id, lessonLabel: lbl };
      globalCharPool.push(enriched);
      if (!globalNewCharByChar.has(nc.char)) globalNewCharByChar.set(nc.char, enriched);
    }
    for (const wc of L.writingChars || []) {
      if (!globalWriteCharByChar.has(wc.char)) {
        globalWriteCharByChar.set(wc.char, { ...wc, lessonId: L.id, lessonLabel: lbl });
      }
    }
  }

  // --- Task 1: Character Recognition (10 items; up to 4 from 生词本 + balanced across lessons) ---
  const selectedNewChars = lessons.flatMap((L) =>
    (L.newCharacters || []).map((nc) => ({
      ...nc,
      lessonId: L.id,
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
      fromNotebook: false,
    }))
  );
  const t1NotebookCandidates = [];
  for (const ch of notebookCharsOrdered) {
    const found = globalNewCharByChar.get(ch);
    if (found) {
      t1NotebookCandidates.push({
        ...found,
        lessonLabel: `生词本 · ${found.lessonLabel}`,
        fromNotebook: true,
      });
    }
    if (t1NotebookCandidates.length >= 4) break;
  }
  const t1Picked = [];
  const t1SeenChars = new Set();
  for (const item of t1NotebookCandidates) {
    if (!t1SeenChars.has(item.char)) {
      t1SeenChars.add(item.char);
      t1Picked.push(item);
    }
  }
  const t1Rest = pickBalancedAcrossLessons(
    selectedNewChars.filter((c) => !t1SeenChars.has(c.char)),
    Math.max(0, 10 - t1Picked.length),
    rng,
    (c) => c.char
  );
  for (const item of t1Rest) {
    t1SeenChars.add(item.char);
    t1Picked.push(item);
  }
  // If only 1 short lesson was selected and total < 10, top up from global pool? Keep within selected lessons + notebook cleanly unless < 5
  if (t1Picked.length < 10) {
    const extraNew = pickBalancedAcrossLessons(
      globalCharPool.filter((c) => !t1SeenChars.has(c.char)),
      10 - t1Picked.length,
      rng,
      (c) => c.char
    );
    for (const item of extraNew) {
      t1SeenChars.add(item.char);
      t1Picked.push({ ...item, fromNotebook: false });
    }
  }

  const task1Items = t1Picked.slice(0, 10).map((item, idx) => {
    const distractors = shuffleWithRng(
      globalCharPool.filter((c) => c.char !== item.char && c.pinyin !== item.pinyin),
      rng
    ).slice(0, 3);
    const options = shuffleWithRng(
      [
        { id: 'ans', label: `${item.pinyin} · ${item.word}`, isCorrect: true },
        ...distractors.map((d, dIdx) => ({
          id: `d${dIdx}`,
          label: `${d.pinyin} · ${d.word}`,
          isCorrect: false,
        })),
      ],
      rng
    );
    return {
      id: `t1-${idx}-${item.char}`,
      char: item.char,
      pinyin: item.pinyin,
      word: item.word,
      audioKey: item.audioKey,
      meaningZh: item.meaningZh,
      lessonLabel: item.lessonLabel,
      fromNotebook: Boolean(item.fromNotebook),
      options,
    };
  });

  // --- Task 2: Word Meaning Quiz (8 items; prioritizes 生词本 + balanced across lessons) ---
  const allWordMeanings = lessons.flatMap((L) =>
    (L.challenges?.wordMeanings || []).map((wm) => ({
      ...wm,
      id: `${L.id}-${wm.id}`,
      lessonId: L.id,
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
      fromNotebook: notebookWordsSet.has(wm.word),
    }))
  );
  const t2NotebookFirst = allWordMeanings.filter((q) => q.fromNotebook).slice(0, 3);
  const t2Seen = new Set(t2NotebookFirst.map((q) => q.id));
  const t2Balanced = pickBalancedAcrossLessons(
    allWordMeanings.filter((q) => !t2Seen.has(q.id)),
    Math.max(0, 8 - t2NotebookFirst.length),
    rng,
    (q) => q.id
  );
  const task2Items = [...t2NotebookFirst, ...t2Balanced].slice(0, 8);

  // --- Task 3: Mixed Mini-Games (4 lookAlikes + 4 comprehension = 8 items, balanced across lessons) ---
  const allLookAlikes = lessons.flatMap((L) =>
    (L.challenges?.lookAlikes || []).map((q) => ({
      ...q,
      id: `${L.id}-${q.id}`,
      lessonId: L.id,
      kind: 'lookAlike',
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
    }))
  );
  const allComps = lessons.flatMap((L) =>
    (L.challenges?.comprehension || []).map((q) => ({
      ...q,
      id: `${L.id}-${q.id}`,
      lessonId: L.id,
      kind: 'comprehension',
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
    }))
  );
  const pickedLA = pickBalancedAcrossLessons(allLookAlikes, 4, rng, (q) => q.id);
  const pickedComp = pickBalancedAcrossLessons(allComps, 4, rng, (q) => q.id);
  const task3Items = [...pickedLA, ...pickedComp];

  // --- Task 4: Tianzige Dictation Spelling Test (ALWAYS 10 chars; prioritizes 生词本 + mixed across classes) ---
  const t4Picked = [];
  const t4Seen = new Set();

  // 1) Pull up to 5 writable characters from 我的生词本 (unknown character notebook) first!
  for (const ch of notebookCharsOrdered) {
    if (t4Picked.length >= 5) break;
    const matchedWrite = globalWriteCharByChar.get(ch);
    if (matchedWrite && !t4Seen.has(ch)) {
      const nbEntry = notebookCharMeta.get(ch);
      const cleanPrompt =
        matchedWrite.dictationPrompt || buildMaskPrompt(nbEntry?.word || matchedWrite.word, ch);
      t4Seen.add(ch);
      t4Picked.push({
        ...matchedWrite,
        dictationPrompt: cleanPrompt,
        lessonLabel: `生词本 · ${matchedWrite.lessonLabel}`,
        fromNotebook: true,
      });
    }
  }

  // 2) Fill remaining slots up to 10 balanced across selected lessons' writingChars
  const selectedWritingPool = lessons.flatMap((L) =>
    (L.writingChars || []).map((wc) => ({
      ...wc,
      lessonId: L.id,
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
      fromNotebook: false,
    }))
  );
  const t4Balanced = pickBalancedAcrossLessons(
    selectedWritingPool.filter((w) => !t4Seen.has(w.char)),
    Math.max(0, 10 - t4Picked.length),
    rng,
    (w) => w.char
  );
  for (const item of t4Balanced) {
    t4Seen.add(item.char);
    t4Picked.push(item);
  }

  // 3) If still < 10 (e.g. only 略读 lessons were selected), top up from global writing registry cleanly
  if (t4Picked.length < 10) {
    const globalWriteList = [...globalWriteCharByChar.values()].filter((w) => !t4Seen.has(w.char));
    const extras = pickBalancedAcrossLessons(
      globalWriteList,
      10 - t4Picked.length,
      rng,
      (w) => w.char
    );
    for (const item of extras) {
      t4Seen.add(item.char);
      t4Picked.push({ ...item, fromNotebook: false });
    }
  }
  const task4Items = shuffleWithRng(t4Picked.slice(0, 10), rng);

  // --- Task 5: Timed Reading Aloud (3 paragraphs/poems mixed across classes!) ---
  const buildParaEntry = (L, p, pIdx) => {
    const text = p.sentences.map((s) => s.text).join('');
    const charCount = extractHanzi(text).length;
    return {
      id: `${L.id}-${p.id || pIdx}`,
      lessonId: L.id,
      lessonTitle: L.title,
      lessonNumber: L.lessonNumber,
      isPoetry: Boolean(L.isPoetry),
      complexPinyinMap: L.complexPinyinMap || {},
      newCharacters: L.newCharacters || [],
      writingChars: L.writingChars || [],
      para: p,
      charCount,
      limitSeconds: L.isPoetry
        ? 35
        : Math.max(40, Math.ceil(charCount / 1.2 / 5) * 5),
    };
  };

  const longParaPool = lessons.flatMap((L) =>
    (L.paragraphs || [])
      .map((p, idx) => buildParaEntry(L, p, idx))
      .filter((item) => item.charCount >= 20)
  );
  const allParaPool = lessons.flatMap((L) =>
    (L.paragraphs || [])
      .map((p, idx) => buildParaEntry(L, p, idx))
      .filter((item) => item.charCount >= 10)
  );
  const sourceParaPool = longParaPool.length >= 3 ? longParaPool : allParaPool;
  const task5List = pickBalancedAcrossLessons(sourceParaPool, 3, rng, (p) => p.id);

  return {
    id: `${dateKey}-v${variant}`,
    dateKey,
    variant,
    lessonIds: activeIds,
    lessonNames: lessons.map((L) => `第${L.lessonNumber}课《${L.title}》`),
    task1: task1Items,
    task2: task2Items,
    task3: task3Items,
    task4: task4Items,
    task5List,
    task5: task5List[0] || null, // Keep backwards-compatible alias
  };
}
