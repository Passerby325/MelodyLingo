import { describe, it, expect } from 'vitest';
import { firstWholeWordIndex } from './importPipeline';
import { buildSession, grade, hasTranslations, masked, mistakeFrom, reviewQuestions } from './session';
import { addAttempt, currentStreak, dayKey } from './activity';
import { bindWord, lines, manualWord } from './draft';
import { preview, sampleFor, wordsFor, filterWords } from './catalog';
import { deleteSong } from './library';
import { DEFAULT_STATS } from '../services/appStorage';
import { parseBackup, serializeBackup, backupFileName } from './backup';

const empty = { songs: [], words: [], sources: [] };
const coast = preview(empty, 'demo-0', []);
const mixed = preview(coast, 'demo-1', []);
const [card] = buildSession(coast, [coast.words[0]], ['demo-0'], 'fill', 1);
const missed = mistakeFrom(
  card,
  'north',
  { correct: false, score: 0, feedback: '海岸', reference: card.word.word },
  'm',
  42,
);

describe('offline songs and practice', () => {
  it('previews without modifying the real library and applies exclusions case insensitively', () => {
    const skip = [{ id: '1', word: 'COAST' }];
    expect(sampleFor('demo-0', skip)?.vocabulary).toHaveLength(7);
    expect(preview(empty, 'demo-0', skip).words.map((w) => w.word)).not.toContain('coast');
    expect(empty.songs).toEqual([]);
    expect(preview(coast, 'demo-0', skip)).toBe(coast);
  });
  it('keeps shared words unique and uses the meaning and line of the chosen song', () => {
    const ids = ['demo-1'];
    expect(wordsFor(mixed, ['demo-0', 'demo-1'])).toHaveLength(13);
    const radio = wordsFor(mixed, ids);
    const questions = buildSession(mixed, radio, ids, '4choice', 25);
    expect(questions).toHaveLength(6);
    expect(questions.find((q) => q.word.word === 'distant')).toMatchObject({
      word: { meaning: '遥远的' },
      zh: '一座遥远的城在唱歌',
      songId: 'demo-1',
    });
    for (const q of questions) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.word.word);
      expect(q.title).toBe('午夜电台');
    }
    expect(filterWords(mixed.words, mixed.sources, '电台', '全部', 'A–Z')).toHaveLength(6);
  });
  it('keeps word ids unique when a track is deleted then reimported with different exclusions', () => {
    const remaining = deleteSong(mixed, 'demo-0');
    const again = preview(remaining, 'demo-0', [{ id: 'skip', word: 'coast' }]);
    expect(new Set(again.words.map((w) => w.id)).size).toBe(again.words.length);
    expect(wordsFor(again, ['demo-1'])).toHaveLength(6);
    expect(wordsFor(again, ['demo-0'])).toHaveLength(7);
  });
  it('masks all exact matches without leaking other word forms or treating symbols as regex', () => {
    expect(masked('Coast, coast! A coastline.', 'coast')).toBe('____, ____! A coastline.');
    expect(masked('Come back to me.', 'come back')).toBe('____ to me.');
    expect(masked('I like C++.', 'C++')).toBe('I like ____.');
    expect(masked('A coastline.', 'coast')).toBe('____');
  });
  it('recognizes missing bilingual context before starting a translation', () => {
    expect(hasTranslations(coast, coast.words, ['demo-0'])).toBe(true);
    expect(hasTranslations(empty, [{ ...card.word, example: '' }], [])).toBe(false);
  });
  it('checks local translations ignoring punctuation, spacing and case', async () => {
    const question = { ...card, mode: 'translate' as const };
    expect((await grade(question, 'The TRAIN   heads south along the coast!!!')).correct).toBe(true);
    expect((await grade(question, 'A train heads south.')).correct).toBe(false);
    await expect(grade({ ...question, en: '' }, 'a')).rejects.toThrow('AI');
  });
  it('restores 1.x fill-in and choice errors whose prompts were saved in reverse order', () => {
    const [q] = reviewQuestions(
      [{ ...missed, errorType: '4choice', sentence: 'The ____ is close.', sentenceEn: '海岸很近。' }],
      [],
    );
    expect(q).toMatchObject({
      en: 'The coast is close.',
      zh: '海岸很近。',
      mode: 'fill',
      reviewId: 'm',
    });
  });
  it('retains the correct prompt and complete sentence during re-practice', async () => {
    const [q] = reviewQuestions([missed], coast.words);
    expect(q).toMatchObject({ zh: card.zh, en: card.en, mode: 'fill', reviewId: 'm' });
    expect((await grade(q, 'COAST')).correct).toBe(true);
  });
  it('distinguishes incomplete old translation questions from a legitimate one-word translation', () => {
    const old = { ...missed, sentence: '海岸', sentenceEn: '', errorType: 'translate' as const };
    const [first, second] = reviewQuestions([old, { ...old, sentenceEn: 'coast' }], []);
    expect(first.en).toBe('');
    expect(second.en).toBe('coast');
  });
});

describe('manual draft', () => {
  it('highlights the whole word rather than an earlier substring', () => {
    expect(firstWholeWordIndex('art', 'Start with ART.')).toBe(11);
    expect(firstWholeWordIndex('art', 'A start.')).toBe(-1);
    expect(firstWholeWordIndex('come back', 'Come back!')).toBe(0);
  });
  it('aligns nonempty lines, rejects fragments, and rebinds a word after edits', () => {
    const zh = '星光落在掌心\n\n微风又起',
      en = 'Starlight fills my hand.\r\n A breeze rises.';
    expect(lines(zh)).toHaveLength(2);
    expect(manualWord('star', '星', 'A1', zh, en)).toBeNull();
    const item = manualWord(' BREEZE ', '微风', 'B2', zh, en)!;
    expect(item).toMatchObject({ sentence: '微风又起', sentenceEn: 'A breeze rises.', word: 'breeze' });
    expect(bindWord(item, zh, en.replace('breeze', 'wind'))).toBeNull();
    expect(bindWord(item, zh, en.replace('rises', 'returns'))?.sentenceEn).toBe('A breeze returns.');
  });
});

describe('daily study', () => {
  it('counts local dates rather than gaps of 24 hours', () => {
    const a = new Date(2026, 11, 31, 23, 59).getTime(),
      b = new Date(2027, 0, 1, 0, 1).getTime();
    const stats = addAttempt(addAttempt(addAttempt(DEFAULT_STATS, a), a), b);
    expect(stats.streakDays).toBe(2);
    expect(stats.daily).toEqual({ [dayKey(a)]: 2, [dayKey(b)]: 1 });
    expect(currentStreak(stats, new Date(2027, 0, 2, 21).getTime())).toBe(2);
    expect(addAttempt(stats, new Date(2027, 0, 3, 1).getTime()).streakDays).toBe(1);
  });
});
describe('learning backup', () => {
  const data = { ...coast, wrongAnswers: [missed], stats: { ...DEFAULT_STATS, totalWords: 8 } };
  it('round trips the library, daily progress and errors without exporting settings or provider keys', () => {
    const raw = serializeBackup({
      ...data,
      ...{ settings: { geminiApiKey: 'do-not-export' }, blacklist: ['private'] },
    });
    expect(raw).not.toMatch(/do-not-export|geminiApiKey|settings|private/);
    expect(backupFileName(new Date(2026, 0, 3))).toBe('MelodyLingo-2026-01-03.json');
    expect(parseBackup(raw)).toEqual(data);
  });
  it('rejects damaged, unsupported, empty, duplicate or disconnected data before replacing the library', () => {
    expect(parseBackup('{')).toBeNull();
    expect(parseBackup('{"app":"MelodyLingo","version":2}')).toBeNull();
    expect(parseBackup(serializeBackup({ ...data, ...empty, wrongAnswers: [] }))).toBeNull();
    expect(parseBackup(serializeBackup({ ...data, words: [...data.words, ...data.words] }))).toBeNull();
    expect(parseBackup(serializeBackup({ ...data, words: [] }))).toBeNull();
    expect(
      parseBackup(serializeBackup({ ...data, stats: { ...data.stats, daily: { bad: -1 } } })),
    ).toBeNull();
  });
  it('does not copy unexpected nested fields or trust counts from a backup', () => {
    const raw = JSON.parse(serializeBackup(data));
    raw.library.songs[0].extra = 'private';
    raw.stats.masteredWords = 123;
    const cleaned = parseBackup(JSON.stringify(raw));
    expect(cleaned?.songs[0]).not.toHaveProperty('extra');
    expect(cleaned?.stats.masteredWords).toBe(0);
  });
});
