import { Song, Source, UserStats, Word, WrongAnswer } from '../types';
import { LibrarySnapshot } from './library';
import { recount } from './activity';

export type LearningData = LibrarySnapshot & { stats: UserStats; wrongAnswers: WrongAnswer[] };

const fileFormat = 'MelodyLingo';
export const backupFileName = (date = new Date()) =>
  'MelodyLingo-' +
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-') +
  '.json';

// Never include the store, settings, API keys, or provider preferences in a backup.
export function serializeBackup({ songs, words, sources, stats, wrongAnswers }: LearningData) {
  return JSON.stringify({
    app: fileFormat,
    version: 1,
    library: { songs, words, sources },
    stats,
    wrongAnswers,
  });
}

type Row = Record<string, unknown>;
const isRow = (item: unknown): item is Row => !!item && typeof item === 'object' && !Array.isArray(item);
const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const fields = (row: Row, keys: string[]) => keys.every((key) => typeof row[key] === 'string');
const optional = (row: Row, key: string) => row[key] === undefined || typeof row[key] === 'string';
function records<T>(value: unknown, validate: (row: Row) => boolean): value is T[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const item of value) {
    if (
      !isRow(item) ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      ids.has(item.id) ||
      !validate(item)
    )
      return false;
    ids.add(item.id);
  }
  return true;
}

function isStats(value: unknown): value is UserStats {
  return (
    isRow(value) &&
    count(value.streakDays) &&
    (value.lastPracticeDate === null || count(value.lastPracticeDate)) &&
    optional(value, 'lastSongId') &&
    (value.daily === undefined ||
      (isRow(value.daily) &&
        Object.entries(value.daily).every(([d, n]) => /^-?\d+$/.test(d) && count(n))))
  );
}
function progress(p: unknown) {
  return (
    p === undefined ||
    (isRow(p) &&
      count(p.totalAttempts) &&
      count(p.correctAttempts) &&
      count(p.correctStreak) &&
      p.correctAttempts <= p.totalAttempts &&
      p.correctStreak <= p.correctAttempts &&
      count(p.lastPracticedAt))
  );
}

// Rebuild rows from known fields so arbitrary values in a file cannot become store fields.
function pick<T>(item: T, fields: (keyof T)[]): T {
  return Object.fromEntries(fields.map((k) => [k, item[k]])) as T;
}

export function parseBackup(raw: string): LearningData | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRow(value) || value.app !== fileFormat || value.version !== 1 || !isRow(value.library))
      return null;
    const { songs, words, sources } = value.library;
    const { stats, wrongAnswers } = value;
    if (
      !isStats(stats) ||
      !records<Song>(
        songs,
        (s) =>
          fields(s, ['title', 'lyrics', 'artist', 'language', 'status']) &&
          ['en', 'zh'].includes(String(s.language)) &&
          ['pending', 'processing', 'completed'].includes(String(s.status)) &&
          count(s.createdAt) &&
          optional(s, 'translatedLyrics') &&
          (s.cover === undefined || count(s.cover)),
      ) ||
      !records<Word>(
        words,
        (w) =>
          fields(w, ['word', 'meaning', 'example', 'exampleZh', 'level']) &&
          !!String(w.word).trim() &&
          count(w.createdAt) &&
          typeof w.isMastered === 'boolean' &&
          progress(w.progress),
      ) ||
      !records<Source>(
        sources,
        (s) =>
          fields(s, [
            'wordId',
            'songTitle',
            'artist',
            'lyricSentence',
            'lyricSentenceEn',
            'lyricTranslated',
            'replaceWord',
          ]) && optional(s, 'songId'),
      ) ||
      !records<WrongAnswer>(
        wrongAnswers,
        (m) =>
          fields(m, [
            'wordId',
            'word',
            'meaning',
            'userAnswer',
            'correctAnswer',
            'sentence',
            'sentenceEn',
            'feedback',
            'songTitle',
            'errorType',
          ]) &&
          optional(m, 'replaceWord') &&
          ['fill', 'translate', '4choice'].includes(String(m.errorType)) &&
          typeof m.score === 'number' &&
          m.score >= 0 &&
          m.score <= 100 &&
          count(m.createdAt),
      )
    )
      return null;
    const wordIds = new Set(words.map((w) => w.id)),
      songIds = new Set(songs.map((s) => s.id));
    if (sources.some((s) => !wordIds.has(s.wordId) || (s.songId && !songIds.has(s.songId)))) return null;
    if (!songs.length && !words.length && !wrongAnswers.length) return null;
    return {
      songs: songs.map((s) =>
        pick(s, [
          'id',
          'title',
          'cover',
          'artist',
          'lyrics',
          'translatedLyrics',
          'status',
          'createdAt',
          'language',
        ]),
      ),
      words: words.map((w) => ({
        ...pick(w, [
          'id',
          'word',
          'meaning',
          'level',
          'example',
          'exampleZh',
          'createdAt',
          'isMastered',
        ]),
        progress:
          w.progress &&
          pick(w.progress, ['totalAttempts', 'correctAttempts', 'correctStreak', 'lastPracticedAt']),
      })),
      sources: sources.map((s) =>
        pick(s, [
          'id',
          'wordId',
          'songId',
          'songTitle',
          'artist',
          'lyricSentence',
          'lyricSentenceEn',
          'lyricTranslated',
          'replaceWord',
        ]),
      ),
      wrongAnswers: wrongAnswers.map((m) =>
        pick(m, [
          'id',
          'wordId',
          'word',
          'meaning',
          'userAnswer',
          'correctAnswer',
          'sentence',
          'sentenceEn',
          'score',
          'feedback',
          'songTitle',
          'createdAt',
          'errorType',
          'replaceWord',
        ]),
      ),
      stats: recount(pick(stats, ['streakDays', 'lastPracticeDate', 'daily', 'lastSongId']), words),
    };
  } catch {
    return null;
  }
}
