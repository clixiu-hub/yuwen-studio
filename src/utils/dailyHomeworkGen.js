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
 * Generates a balanced 5-task Daily Review & Homework set from the selected learned lessons:
 *  Task 1: Character Recognition (5 new chars -> match char to pinyin & word)
 *  Task 2: Word Meaning Quiz (4 wordMeaning items)
 *  Task 3: Mixed Mini-Game Review (2 lookAlikes + 2 comprehension items)
 *  Task 4: Tianzige Writing Practice (3 writingChars)
 *  Task 5: Timed Reading Aloud Paragraph/Poem (1 paragraph/poem)
 */
export function generateDailyHomework({ lessonIds, dateKey = getTodayKey(), variant = 0 }) {
  const validIds = (lessonIds || []).filter((id) => Boolean(LESSONS_BY_ID[id]));
  const activeIds = validIds.length > 0 ? validIds : [READY_LESSON_IDS[0]];
  const lessons = activeIds.map((id) => LESSONS_BY_ID[id]);

  const seedStr = `${dateKey}|${activeIds.slice().sort().join(',')}|v${variant}`;
  const rng = mulberry32(hashString(seedStr));

  // --- Task 1: Character Recognition (5 items) ---
  const allNewChars = lessons.flatMap((L) =>
    (L.newCharacters || []).map((nc) => ({
      ...nc,
      lessonId: L.id,
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
    }))
  );
  // Fallback distractor pool across all ready lessons so we always have 4 distinct options
  const globalCharPool = READY_LESSON_IDS.flatMap((id) => LESSONS_BY_ID[id].newCharacters || []);

  const pickedChars = shuffleWithRng(allNewChars, rng).slice(0, 5);
  const task1Items = pickedChars.map((item, idx) => {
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
      options,
    };
  });

  // --- Task 2: Word Meaning Quiz (4 items) ---
  const allWordMeanings = lessons.flatMap((L) =>
    (L.challenges?.wordMeanings || []).map((wm) => ({
      ...wm,
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
    }))
  );
  const task2Items = shuffleWithRng(allWordMeanings, rng).slice(0, 4);

  // --- Task 3: Mixed Mini-Games (2 lookAlikes + 2 comprehension) ---
  const allLookAlikes = lessons.flatMap((L) =>
    (L.challenges?.lookAlikes || []).map((q) => ({
      ...q,
      kind: 'lookAlike',
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
    }))
  );
  const allComps = lessons.flatMap((L) =>
    (L.challenges?.comprehension || []).map((q) => ({
      ...q,
      kind: 'comprehension',
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
    }))
  );
  const pickedLA = shuffleWithRng(allLookAlikes, rng).slice(0, 2);
  const pickedComp = shuffleWithRng(allComps, rng).slice(0, 2);
  const task3Items = [...pickedLA, ...pickedComp];

  // --- Task 4: Tianzige Writing (3 chars) ---
  let writingPool = lessons.flatMap((L) =>
    (L.writingChars || []).map((wc) => ({
      ...wc,
      lessonLabel: `第 ${L.lessonNumber} 课《${L.title}》`,
    }))
  );
  // If user only selected a 略读课文 (like Lesson 3* with 0 writingChars), pull from Lesson 1 cleanly
  if (writingPool.length === 0) {
    const fallbackLesson = LESSONS_BY_ID[READY_LESSON_IDS[0]];
    writingPool = (fallbackLesson.writingChars || []).map((wc) => ({
      ...wc,
      lessonLabel: `第 ${fallbackLesson.lessonNumber} 课《${fallbackLesson.title}》`,
    }));
  }
  // Deduplicate by char
  const uniqueWriteMap = new Map();
  for (const w of shuffleWithRng(writingPool, rng)) {
    if (!uniqueWriteMap.has(w.char)) uniqueWriteMap.set(w.char, w);
  }
  const task4Items = [...uniqueWriteMap.values()].slice(0, 3);

  // --- Task 5: Timed Reading Aloud (1 paragraph or 1 poem) ---
  const paraPool = lessons.flatMap((L) =>
    (L.paragraphs || [])
      .map((p) => {
        const text = p.sentences.map((s) => s.text).join('');
        const charCount = extractHanzi(text).length;
        return {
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
      })
      // Avoid picking tiny 1-sentence paragraph (like L1 p2) if longer paragraphs exist
      .filter((item) => item.charCount >= 20)
  );
  const pickedPara = shuffleWithRng(paraPool, rng)[0] || paraPool[0];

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
    task5: pickedPara,
  };
}
