import { pinyin } from 'pinyin-pro';

export function getCharPinyin(text) {
  if (!text) return '';
  try {
    return pinyin(text, { toneType: 'symbol', separator: ' ' });
  } catch {
    return '';
  }
}

/**
 * Converts red-marked (missed) characters from a timed reading run into clean,
 * deduplicated notebook entries (matching glossary/newCharacters first, then
 * enriching remaining chars with pinyin-pro + lesson sentence context).
 */
export function buildReadingMissedEntries(lesson, missedChars, source = 'reading', maxEntries = 8) {
  if (!lesson || !Array.isArray(missedChars) || missedChars.length === 0) return [];

  const uniqueChars = Array.from(new Set(missedChars.filter(Boolean)));
  const lessonLabel = `第${lesson.lessonNumber}课《${lesson.title}》`;
  const entries = [];
  const coveredChars = new Set();
  const seenWords = new Set();

  // 1. Match full glossary words containing any missed char (richest context + MP3!)
  for (const [word, info] of Object.entries(lesson.glossary || {})) {
    if (entries.length >= maxEntries) break;
    const hits = uniqueChars.filter((ch) => word.includes(ch));
    if (hits.length > 0 && !seenWords.has(word)) {
      seenWords.add(word);
      hits.forEach((ch) => coveredChars.add(ch));
      entries.push({
        word,
        pinyin: info.pinyin || getCharPinyin(word),
        audioKey: info.audioKey || null,
        zh: info.zh,
        en: info.en || '',
        source,
        lessonLabel,
      });
    }
  }

  // 2. Match lesson newCharacters for any remaining missed char
  for (const nc of lesson.newCharacters || []) {
    if (entries.length >= maxEntries) break;
    if (uniqueChars.includes(nc.char) && !coveredChars.has(nc.char)) {
      const label = nc.word || nc.char;
      if (!seenWords.has(label)) {
        seenWords.add(label);
        coveredChars.add(nc.char);
        entries.push({
          word: label,
          pinyin: nc.wordPinyin || nc.pinyin || getCharPinyin(label),
          audioKey: nc.audioKey || null,
          zh: nc.meaningZh || `课文生字“${nc.char}”`,
          en: nc.meaningEn || '',
          source,
          lessonLabel,
        });
      }
    }
  }

  // 3. Fallback for any other missed char (with pinyin-pro + sentence snippet)
  const allSentences = (lesson.paragraphs || []).flatMap((p) =>
    (p.sentences || []).map((s) => s.text)
  );
  for (const ch of uniqueChars) {
    if (entries.length >= maxEntries) break;
    if (coveredChars.has(ch) || seenWords.has(ch)) continue;
    seenWords.add(ch);
    coveredChars.add(ch);
    const sample = allSentences.find((t) => t.includes(ch));
    const snippet = sample
      ? `朗读易错字 · 课文原句：“${sample.length > 28 ? `${sample.slice(0, 28)}…` : sample}”`
      : '朗读中标红的易错字，多听读音再练两遍！';
    entries.push({
      word: ch,
      pinyin: getCharPinyin(ch),
      audioKey: null,
      zh: snippet,
      en: '',
      source,
      lessonLabel,
    });
  }

  return entries;
}
