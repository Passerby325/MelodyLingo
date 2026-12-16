import { Source, UserSettings, Word, WrongAnswer } from '../types';
import { LibrarySnapshot, resolveSourceSongId } from './library';
import { appearsAsWholeEnglishWord } from './importPipeline';
import { evaluateExactWordAnswer, PracticeMode } from './practice';
import {
  evaluateAnswer,
  evaluateTranslation,
  generatePracticeSentence,
  generateTranslateQuestion,
} from '../services/gemini';

export interface Question {
  mode: PracticeMode;
  word: Word;
  zh: string;
  en: string;
  title: string;
  songId?: string;
  options: string[];
  reviewId?: string;
  generated?: boolean;
}
export interface Grade {
  correct: boolean;
  score: number;
  feedback: string;
  reference: string;
}

export const modes = [
  { key: '4choice', name: '四选一', description: '选出正确单词' },
  { key: 'fill', name: '歌词填空', description: '拼写缺失的词' },
  { key: 'translate', name: '中译英', description: '翻译完整句子' },
] as const;
export function shuffle<T>(input: T[]) {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function masked(sentence: string, word: string) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!word.trim()) return '____';
  const output = sentence.replace(
    new RegExp('(^|[^A-Za-z])' + escaped + '(?=$|[^A-Za-z])', 'gi'),
    '$1____',
  );
  return output.includes('____') ? output : '____';
}

function groupSources(data: LibrarySnapshot, songIds: string[]) {
  const byWord = new Map<string, Source[]>();
  const songs = new Set(songIds);
  for (const source of data.sources) {
    if (songs.size && !songs.has(resolveSourceSongId(source, data.songs) || '')) continue;
    const entries = byWord.get(source.wordId) || [];
    entries.push(source);
    byWord.set(source.wordId, entries);
  }
  return byWord;
}

function contexts(sources: Source[], word: Word) {
  return sources.filter(
    (s) => s.lyricSentence && appearsAsWholeEnglishWord(word.word, s.lyricSentenceEn),
  );
}

export function hasTranslations(data: LibrarySnapshot, pool: Word[], songIds: string[]) {
  const byWord = groupSources(data, songIds);
  return pool.every(
    (word) =>
      (word.example?.trim() && word.exampleZh?.trim()) ||
      contexts(byWord.get(word.id) || [], word).length > 0,
  );
}

export function buildSession(
  data: LibrarySnapshot,
  pool: Word[],
  songIds: string[],
  mode: PracticeMode,
  count: number,
) {
  const byWord = groupSources(data, songIds);
  const questions = shuffle(pool)
    .slice(0, count)
    .map<Question>((word) => {
      const matches = contexts(byWord.get(word.id) || [], word);
      const source = shuffle(matches)[0];
      const en = source?.lyricSentenceEn || word.example || '';
      const zh = source?.lyricSentence || word.exampleZh;
      const others =
        mode === '4choice'
          ? shuffle(pool.filter((w) => w.id !== word.id))
              .slice(0, 3)
              .map((w) => w.word)
          : [];
      return {
        word: source?.lyricTranslated ? { ...word, meaning: source.lyricTranslated } : word,
        mode,
        en,
        zh: zh || word.meaning,
        title: source?.songTitle || '词汇例句',
        songId: source?.songId,
        options: mode === '4choice' ? shuffle([word.word, ...others]) : [],
      };
    });
  return questions;
}

export function reviewQuestions(items: WrongAnswer[], words: Word[]) {
  return items.map<Question>((m) => {
    const word = words.find((w) => w.id === m.wordId) || {
      id: m.wordId,
      word: m.word,
      meaning: m.meaning,
      example: '',
      exampleZh: '',
      isMastered: false,
      level: '',
      createdAt: m.createdAt,
    };
    const translation = m.errorType === 'translate';
    const oldEnglish = /[a-z]/i.test(m.sentence) && !/[\u3400-\u9fff]/.test(m.sentence);
    // Some 1.x translation errors saved only the target word, never the reference sentence.
    const missingReference =
      translation && !m.sentenceEn && m.correctAnswer.toLowerCase() === m.word.toLowerCase();
    const en = translation
      ? missingReference
        ? ''
        : m.correctAnswer
      : oldEnglish
        ? m.sentence
        : m.sentenceEn || word.example;
    return {
      mode: translation ? 'translate' : 'fill',
      word: { ...word, meaning: m.meaning },
      zh: oldEnglish ? m.sentenceEn || word.exampleZh || m.meaning : m.sentence,
      en: translation ? en : en.replace(/_{2,}/g, word.word),
      title: m.songTitle || '错题重练',
      options: [],
      reviewId: m.id,
    };
  });
}

export async function generate(q: Question, settings: UserSettings): Promise<Question> {
  if (q.mode === 'translate') {
    const result = await generateTranslateQuestion(q.word.word, q.word.meaning, settings);
    if (result.error) throw new Error(result.error);
    return { ...q, zh: result.sentenceZh, en: '', generated: true, title: 'AI 新句' };
  }
  const result = await generatePracticeSentence(q.word.word, q.word.meaning, q.options, settings);
  if (result.error) throw new Error(result.error);
  if (!appearsAsWholeEnglishWord(q.word.word, result.sentence))
    throw new Error('新例句中缺少目标词，请重试。');
  return { ...q, generated: true, zh: result.sentenceZh, en: result.sentence, title: 'AI 新句' };
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\u3400-\u9fff]+/g, ' ')
    .trim();

export async function grade(q: Question, answer: string, ai?: UserSettings): Promise<Grade> {
  const translate = q.mode === 'translate';
  const reference = translate ? q.en : q.word.word;
  const exact = translate
    ? normalize(reference) && normalize(reference) === normalize(answer)
    : evaluateExactWordAnswer(answer, reference);
  if (exact)
    return {
      correct: true,
      score: 100,
      feedback: translate ? '译文与参考句一致。' : q.word.meaning,
      reference,
    };
  if (ai && q.mode !== '4choice') {
    const result = translate
      ? await evaluateTranslation(answer, q.zh, ai)
      : await evaluateAnswer(answer, q.word.word, masked(q.en, q.word.word), q.zh, q.word.meaning, ai);
    if (result.error) throw new Error(result.error);
    return {
      correct: result.isCorrect || result.score >= 70,
      score: result.score,
      feedback: result.feedback,
      reference: translate ? result.correctAnswer || reference : reference,
    };
  }
  if (translate && !normalize(reference)) throw new Error('这道题需要 AI 评分，请先配置密钥。');
  return {
    correct: false,
    score: 0,
    feedback: translate ? '本地练习按参考句核对，其他译法可能也成立。' : q.word.meaning,
    reference,
  };
}

export function mistakeFrom(
  q: Question,
  value: string,
  result: Grade,
  id: string,
  time: number,
): WrongAnswer {
  return {
    id,
    wordId: q.word.id,
    word: q.word.word,
    meaning: q.word.meaning,
    userAnswer: value,
    correctAnswer: result.reference,
    sentence: q.zh,
    sentenceEn: q.en,
    score: result.score,
    feedback: result.feedback,
    songTitle: q.title,
    createdAt: time,
    errorType: q.mode,
  };
}
