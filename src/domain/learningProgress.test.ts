import { describe, expect, it } from 'vitest';
import { recordWordPracticeResult } from './learningProgress';
import { Word } from '../types';

const legacyWord = (updates: Partial<Word> = {}): Word => ({
  id: 'word-1',
  word: 'resonate',
  meaning: '共鸣',
  example: 'The song resonates with me.',
  exampleZh: '这首歌让我产生共鸣。',
  level: 'B2',
  isMastered: false,
  createdAt: 100,
  ...updates,
});

describe('word learning progress', () => {
  it('starts progress for a correct attempt on a legacy word', () => {
    const result = recordWordPracticeResult(legacyWord(), true, 1_000);

    expect(result).toMatchObject({
      isMastered: false,
      progress: {
        totalAttempts: 1,
        correctAttempts: 1,
        correctStreak: 1,
        lastPracticedAt: 1_000,
      },
    });
  });

  it('automatically masters a word after three consecutive correct attempts', () => {
    const afterFirst = recordWordPracticeResult(legacyWord(), true, 1_000);
    const afterSecond = recordWordPracticeResult(afterFirst, true, 2_000);
    const afterThird = recordWordPracticeResult(afterSecond, true, 3_000);

    expect(afterThird).toMatchObject({
      isMastered: true,
      progress: {
        totalAttempts: 3,
        correctAttempts: 3,
        correctStreak: 3,
        lastPracticedAt: 3_000,
      },
    });
  });

  it('resets the streak and unmasters a word after a wrong attempt', () => {
    const masteredWord = legacyWord({
      isMastered: true,
      progress: {
        totalAttempts: 3,
        correctAttempts: 3,
        correctStreak: 3,
        lastPracticedAt: 3_000,
      },
    });

    const result = recordWordPracticeResult(masteredWord, false, 4_000);

    expect(result).toMatchObject({
      isMastered: false,
      progress: {
        totalAttempts: 4,
        correctAttempts: 3,
        correctStreak: 0,
        lastPracticedAt: 4_000,
      },
    });
  });
});
