import { appearsAsWholeEnglishWord } from './importPipeline';
import { ExtractedVocabulary } from '../types';

export const lines = (lyrics: string) =>
  lyrics
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

// Reconnect examples to the exact line the learner approved, including edits.
export function bindWord(item: ExtractedVocabulary, lyrics: string, translation: string) {
  const zh = lines(lyrics),
    en = lines(translation);
  const aligned = zh.length === en.length;
  const matches = en.flatMap((text, i) => (appearsAsWholeEnglishWord(item.word, text) ? [i] : []));
  if (!matches.length) return null;
  // Repeated translations are common in choruses; don't let an earlier English
  // duplicate steal the Chinese line supplied by the extractor.
  const index =
    (aligned && item.sentence
      ? matches.find((i) => zh[i] === item.sentence && en[i] === item.sentenceEn) ??
        matches.find((i) => zh[i] === item.sentence)
      : undefined) ??
    matches.find((i) => en[i] === item.sentenceEn) ??
    (aligned && item.replaceWord
      ? matches.find((i) => zh[i].includes(item.replaceWord.trim()))
      : undefined) ??
    matches[0];
  const sentence = aligned ? zh[index] : item.sentence || zh[index] || '';
  return {
    ...item,
    sentence,
    sentenceEn: en[index],
    example: item.example || en[index],
    exampleZh: item.exampleZh || sentence,
  };
}

export function manualWord(
  word: string,
  meaning: string,
  level: string,
  lyrics: string,
  translation: string,
) {
  return bindWord(
    {
      word: word.trim().toLowerCase(),
      meaning: meaning.trim(),
      level,
      example: '',
      exampleZh: '',
      sentence: '',
      sentenceEn: '',
      replaceWord: meaning.trim(),
    },
    lyrics,
    translation,
  );
}
