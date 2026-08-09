import { describe, expect, it, vi } from 'vitest';
import { ExtractedVocabulary } from '../types';
import {
  collectVocabulary,
  createImportedSong,
  partitionVocabularyByTranslation,
} from './importPipeline';

const vocabulary = (word: string): ExtractedVocabulary => ({
  word,
  meaning: `${word} meaning`,
  level: 'B2',
  example: `An example with ${word}.`,
  exampleZh: '例句',
  sentence: '歌词',
  sentenceEn: `A lyric with ${word}.`,
  replaceWord: '歌词',
});

describe('vocabulary import pipeline', () => {
  it('keeps only vocabulary that appears as a whole word in the reviewed translation', () => {
    const result = partitionVocabularyByTranslation(
      [vocabulary('resonate'), vocabulary('solemn'), vocabulary('art')],
      'These lines RESONATE with a solemn promise, not partial matches.'
    );

    expect(result.validWords.map(({ word }) => word)).toEqual(['resonate', 'solemn']);
    expect(result.invalidWords.map(({ word }) => word)).toEqual(['art']);
  });

  it('excludes words from earlier batches when requesting the next batch', async () => {
    const firstBatch = Array.from({ length: 10 }, (_, index) => vocabulary(`word-${index}`));
    const extractBatch = vi
      .fn()
      .mockResolvedValueOnce({ words: firstBatch })
      .mockResolvedValueOnce({ words: [vocabulary('final-word')] });

    const result = await collectVocabulary(extractBatch, ['ignored-word']);

    expect(extractBatch).toHaveBeenNthCalledWith(
      2,
      expect.arrayContaining(['ignored-word', 'word-0', 'word-9'])
    );
    expect(result.words).toHaveLength(11);
    expect(result.requestCount).toBe(2);
  });

  it('marks an extraction with no valid words as empty', async () => {
    const result = await collectVocabulary(async () => ({ words: [] }));

    expect(result).toMatchObject({ status: 'empty', words: [], requestCount: 1 });
  });

  it('records imported Chinese lyrics with their actual language', () => {
    expect(
      createImportedSong(
        {
          title: '后来',
          lyrics: '后来我总算学会了如何去爱',
          translatedLyrics: 'Later, I finally learned how to love.',
        },
        { id: 'song-1', createdAt: 123 }
      )
    ).toMatchObject({
      id: 'song-1',
      title: '后来',
      lyrics: '后来我总算学会了如何去爱',
      translatedLyrics: 'Later, I finally learned how to love.',
      language: 'zh',
      status: 'completed',
      createdAt: 123,
    });
  });
});
