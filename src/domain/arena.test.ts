import { describe, expect, it, vi } from 'vitest';
import { arenaText, blankLyric, lyricSpan, prepareArena } from './arena';
import { catalog, preview } from './catalog';
import { bindWord } from './draft';
import { buildSession, choiceBank, generate, grade, masked, mistakeFrom, reviewQuestions } from './session';
import { importSong } from './library';
import { parseBackup, serializeBackup } from './backup';
import { DEFAULT_STATS } from '../services/appStorage';
import { DEFAULT_SETTINGS } from '../types';
import { callAI } from '../services/aiClient';

vi.mock('../services/aiClient', () => ({ callAI: vi.fn() }));

const empty = { words: [], sources: [], songs: [] };
const original = {
  ...catalog[0].song,
  id: 'sun',
  lyrics: '天快亮了\n云层托起一轮太阳！\n我们等到了',
  translatedLyrics: 'Dawn is near.\nClouds hold the sun.\nWe made it.',
};
const item = {
  ...catalog[0].vocabulary[0],
  word: 'hold',
  meaning: '托住：支撑',
  sentence: '云层托起一轮太阳',
  sentenceEn: 'Clouds hold the sun.',
  replaceWord: '托起',
};
const data = importSong(empty, original, [item]);
const arena = prepareArena(data, data.words, ['sun'], []);
const [q] = arena.build('4choice', 5);

describe('original lyric arena', () => {
  it('uses the exact Chinese span, not the gloss, with the real song context', () => {
    expect(q).toMatchObject({
      zh: '云层托起一轮太阳！',
      en: item.sentenceEn,
      word: { meaning: '托住：支撑' },
      lyric: { span: '托起', before: '天快亮了', after: '我们等到了' },
    });
    expect(arenaText(q.zh, q.lyric!.span, q.word.word)).toBe('云层____一轮太阳！');
    expect(masked(q.en, q.word.word)).toBe('Clouds ____ the sun.');
    expect(arena.build('fill', 5)[0].options).toEqual([]);
    expect(data.sources[0].lyricSentence).toBe(item.sentence);
  });

  it('masks repeated literal spans, including punctuation, without partial English matches', () => {
    expect(blankLyric('天(空)天(空)', '天(空)')).toBe('________');
    expect(arenaText('微风 Breeze 轻拂 breezes', '微风', 'breeze')).toBe('____ ____ 轻拂 breezes');
    expect(lyricSpan('晚霞停留', '遗落', '停留')).toBe('停留');
    expect(lyricSpan('晚霞停留', '', '停留：留下')).toBeUndefined();
  });

  it('keeps incomplete mappings out of the arena, without changing ordinary practice', () => {
    for (const broken of [
      { ...item, replaceWord: '抬起' },
      { ...item, sentence: '这是另一个例句' },
    ]) {
      const state = importSong(empty, original, [broken]);
      expect(prepareArena(state, state.words, [], []).words).toEqual([]);
      expect(buildSession(state, state.words, [], 'fill', 1)).toHaveLength(1);
    }
    const changed = { ...original, translatedLyrics: original.translatedLyrics.replace('hold', 'withhold') };
    expect(prepareArena({ ...data, songs: [changed] }, data.words, [], []).words).toEqual([]);
  });

  it('finds legacy song sources only when unambiguous and respects a shared word’s selected song', () => {
    const legacy = { ...data, sources: [{ ...data.sources[0], songId: undefined }] };
    expect(prepareArena(legacy, data.words, [], []).build('fill', 1)[0].songId).toBe('sun');
    const ambiguous = { ...legacy, songs: [original, { ...original, id: 'copy' }] };
    expect(prepareArena(ambiguous, data.words, [], []).words).toEqual([]);
    const mixed = preview(preview(empty, 'demo-0', []), 'demo-1', []);
    const [shared] = mixed.words.filter((w) => w.word === 'distant');
    const [song] = prepareArena(mixed, [shared], ['demo-1'], []).build('4choice', 1);
    expect(song).toMatchObject({ zh: '一座遥远的城在唱歌', lyric: { span: '遥远的' }, songId: 'demo-1' });
  });

  it('keeps adjacent repeated lines from revealing the answer', () => {
    const song = { ...original, lyrics: '托起我\n云层托起一轮太阳！\nHOLD' };
    const [question] = prepareArena({ ...data, songs: [song] }, data.words, [], []).build('fill', 1);
    expect(question.lyric?.before).toBeUndefined();
    expect(question.lyric?.after).toBeUndefined();
  });

  it('matches repeated translations by Chinese source, including after an edit', () => {
    const lyrics = '我会握住你的手\n云层托起一轮太阳';
    const en = 'I hold your hand.\nI hold your hand.';
    const draft = { ...item, sentenceEn: 'I hold your hand.' };
    expect(bindWord(draft, lyrics, en)?.sentence).toBe(item.sentence);
    expect(bindWord(draft, lyrics, en.replace(/hand\.$/, 'hand!'))?.sentenceEn).toBe('I hold your hand!');
  });

  it('borrows local distractors, never extra targets, and honors exclusions', () => {
    expect(arena.build('4choice', 5)).toHaveLength(1);
    expect(new Set(q.options).size).toBe(4);
    expect(q.options).toContain('hold');
    expect(data.words).toHaveLength(1);
    const allExcluded = catalog.flatMap((t) => t.vocabulary.map((w) => ({ id: w.word, word: w.word })));
    const none = prepareArena(data, data.words, [], allExcluded);
    expect(none.canChoose).toBe(false);
    expect(none.build('4choice', 1)).toEqual([]);
    expect(none.build('fill', 1)).toHaveLength(1);
  });

  it('grades locally, preserves unmasked originals in backup, and reblanks when retrying', async () => {
    const result = await grade(q, 'wrong', DEFAULT_SETTINGS);
    expect(result.correct).toBe(false);
    expect((await grade(q, 'HOLD')).correct).toBe(true);
    expect(callAI).not.toHaveBeenCalled();
    const mistake = mistakeFrom(q, 'wrong', result, '1', 42);
    const restored = parseBackup(serializeBackup({ ...data, stats: DEFAULT_STATS, wrongAnswers: [mistake] }))!;
    expect(restored.wrongAnswers[0]).toMatchObject({ sentence: q.zh, sentenceEn: q.en, replaceWord: '托起' });
    const [retry] = reviewQuestions(restored.wrongAnswers, restored.words);
    expect(retry).toMatchObject({ reviewId: '1', mode: 'fill', lyric: { span: '托起' } });
  });

  it('uses new sentences only in Practice without attaching the old lyric blank', async () => {
    const choices = choiceBank(data.words, data.words, []);
    const [base] = buildSession(data, data.words, ['sun'], '4choice', 1, choices);
    expect(new Set(base.options).size).toBe(4);
    expect(base.lyric).toBeUndefined();
    vi.mocked(callAI).mockResolvedValueOnce({
      text: JSON.stringify({ sentence: 'Can you hold my bag?', sentenceZh: '你能帮我拿包吗？' }),
    });
    const fresh = await generate(base, DEFAULT_SETTINGS);
    expect(fresh).toMatchObject({ generated: true, en: 'Can you hold my bag?', zh: '你能帮我拿包吗？' });
    expect(fresh.lyric).toBeUndefined();
    expect(fresh.options).toEqual(base.options);
  });
});
