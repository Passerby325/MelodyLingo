import { beforeEach, describe, expect, it, vi } from 'vitest';
import { callAI } from './aiClient';
import {
  evaluateAnswer,
  evaluateTranslation,
  extractVocabulary,
  extractVocabularyFromTranslation,
  generatePracticeSentence,
  generateTranslateQuestion,
  translateLyrics,
} from './gemini';

vi.mock('./aiClient', () => ({
  callAI: vi.fn(),
}));

const callAIMock = vi.mocked(callAI);

describe('learning AI results', () => {
  beforeEach(() => {
    callAIMock.mockReset();
  });

  it('reports answer-evaluation API failures as system errors', async () => {
    callAIMock.mockResolvedValue({ text: '', error: 'service unavailable' });

    const result = await evaluateAnswer(
      'resonate',
      'resonate',
      'These words resonate with me.',
      'These words resonate with me.',
      '产生共鸣',
    );

    expect(result).toMatchObject({
      isCorrect: false,
      score: 0,
      error: 'service unavailable',
    });
  });

  it('reports translation-evaluation API failures as system errors', async () => {
    callAIMock.mockResolvedValue({ text: '', error: 'service unavailable' });

    const result = await evaluateTranslation('I miss you.', '我想你。');

    expect(result).toMatchObject({
      isCorrect: false,
      score: 0,
      error: 'service unavailable',
    });
  });

  it('rejects answer evaluations whose JSON fields have invalid types', async () => {
    callAIMock.mockResolvedValue({
      text: '{"isCorrect":"yes","score":"100","feedback":42}',
    });

    const result = await evaluateAnswer(
      'resonate',
      'resonate',
      'These words resonate with me.',
      'These words resonate with me.',
      '产生共鸣',
    );

    expect(result).toMatchObject({
      isCorrect: false,
      score: 0,
      error: 'AI 返回格式无效，请重试',
    });
  });

  it('reports unparseable translation evaluations as system errors', async () => {
    callAIMock.mockResolvedValue({ text: 'The translation looks good.' });

    const result = await evaluateTranslation('I miss you.', '我想你。');

    expect(result).toMatchObject({
      isCorrect: false,
      score: 0,
      error: 'AI 返回格式无效，请重试',
    });
  });

  it('rejects extracted vocabulary with invalid field types', async () => {
    callAIMock.mockResolvedValue({
      text: '[{"word":42,"meaning":"产生共鸣","level":"B2"}]',
    });

    const result = await extractVocabulary('歌词', '歌曲');

    expect(result).toEqual({
      words: [],
      error: 'AI 返回格式无效，请重试',
    });
  });

  it('extracts vocabulary from the exact translation supplied by the caller', async () => {
    callAIMock.mockResolvedValue({
      text: JSON.stringify([
        {
          word: 'resonate',
          meaning: '产生共鸣',
          level: 'B2',
          example: 'The story will resonate with readers.',
          exampleZh: '这个故事会引起读者共鸣。',
          sentence: '这些回忆仍然令我产生共鸣',
          sentenceEn: 'These memories still resonate with me.',
          replaceWord: '产生共鸣',
        },
      ]),
    });

    const result = await extractVocabularyFromTranslation(
      '这些回忆仍然令我产生共鸣',
      'These memories still resonate with me.',
      'Memory',
      ['ignore-me']
    );

    expect(result.words.map(({ word }) => word)).toEqual(['resonate']);
    const prompt = callAIMock.mock.calls[0]?.[0];
    expect(prompt).toContain('These memories still resonate with me.');
    expect(prompt).toContain('Do not translate or rewrite');
    expect(prompt).toContain('ignore-me');
  });

  it('keeps valid vocabulary when another returned word is absent from the supplied translation', async () => {
    callAIMock.mockResolvedValue({
      text: JSON.stringify([
        {
          word: 'resonate',
          meaning: '产生共鸣',
          level: 'B2',
          example: 'The story will resonate with readers.',
          exampleZh: '这个故事会引起读者共鸣。',
          sentence: '这些回忆仍然令我产生共鸣',
          sentenceEn: 'These memories still resonate with me.',
          replaceWord: '产生共鸣',
        },
        {
          word: 'art',
          meaning: '艺术',
          level: 'B2',
          example: 'Art can change a community.',
          exampleZh: '艺术可以改变一个社区。',
          sentence: '这只是故事的一部分',
          sentenceEn: 'This is only a partial story.',
          replaceWord: '部分',
        },
      ]),
    });

    const result = await extractVocabularyFromTranslation(
      '这些回忆仍然令我产生共鸣',
      'These memories still resonate with me. This is only a partial story.',
      'Story'
    );

    expect(result.words.map(({ word }) => word)).toEqual(['resonate']);
    expect(result.error).toBeUndefined();
  });

  it('reports an empty vocabulary response as a system error', async () => {
    callAIMock.mockResolvedValue({ text: '' });

    const result = await extractVocabulary('歌词', '歌曲');

    expect(result).toEqual({
      words: [],
      error: 'AI 返回格式无效，请重试',
    });
  });

  it('reports an empty lyric translation as a system error', async () => {
    callAIMock.mockResolvedValue({ text: '' });

    const result = await translateLyrics('歌词');

    expect(result).toEqual({
      text: '',
      error: 'AI 返回格式无效，请重试',
    });
  });

  it('rejects practice sentences with invalid JSON fields', async () => {
    callAIMock.mockResolvedValue({
      text: '{"sentence":42,"sentenceZh":"这些话令我产生共鸣。"}',
    });

    const result = await generatePracticeSentence('resonate', '产生共鸣', []);

    expect(result).toEqual({
      sentence: '____',
      sentenceZh: '产生共鸣',
      options: ['resonate'],
      error: 'AI 返回格式无效，请重试',
    });
  });

  it('rejects translation questions with invalid JSON fields', async () => {
    callAIMock.mockResolvedValue({
      text: '{"word":"resonate","sentenceZh":42}',
    });

    const result = await generateTranslateQuestion('resonate', '产生共鸣');

    expect(result).toEqual({
      word: 'resonate',
      sentenceZh: '产生共鸣',
      error: 'AI 返回格式无效，请重试',
    });
  });
});
