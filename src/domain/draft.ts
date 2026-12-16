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
  let index = en.findIndex(
    (text, i) =>
      appearsAsWholeEnglishWord(item.word, text) &&
      (text === item.sentenceEn || zh[i] === item.sentence),
  );
  if (index < 0) index = en.findIndex((t) => appearsAsWholeEnglishWord(item.word, t));
  if (index < 0) return null;
  const aligned = zh.length === en.length;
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
