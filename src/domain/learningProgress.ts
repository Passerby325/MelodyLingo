import { Word } from '../types';

export const recordWordPracticeResult = (
  word: Word,
  isCorrect: boolean,
  practicedAt: number = Date.now()
): Word => {
  const progress = word.progress ?? {
    totalAttempts: 0,
    correctAttempts: 0,
    correctStreak: 0,
    lastPracticedAt: practicedAt,
  };
  const correctStreak = isCorrect ? progress.correctStreak + 1 : 0;

  return {
    ...word,
    isMastered: isCorrect && (word.isMastered || correctStreak >= 3),
    progress: {
      totalAttempts: progress.totalAttempts + 1,
      correctAttempts: progress.correctAttempts + (isCorrect ? 1 : 0),
      correctStreak,
      lastPracticedAt: practicedAt,
    },
  };
};
