import { describe, expect, it } from 'vitest';
import {
  advancePracticeProgress,
  createPracticeProgress,
  evaluateExactWordAnswer,
  getPracticeAvailability,
  recordPracticeOutcome,
} from './practice';

describe('practice availability', () => {
  it('allows one-word fill and translation sessions but requires four words for multiple choice', () => {
    expect(getPracticeAvailability('fill', 1)).toEqual({ canStart: true, minimumWords: 1 });
    expect(getPracticeAvailability('translate', 1)).toEqual({ canStart: true, minimumWords: 1 });
    expect(getPracticeAvailability('4choice', 1)).toEqual({ canStart: false, minimumWords: 4 });
    expect(getPracticeAvailability('4choice', 4)).toEqual({ canStart: true, minimumWords: 4 });
  });
});

describe('local word evaluation', () => {
  it('accepts an exact word answer without requiring AI', () => {
    expect(evaluateExactWordAnswer('  Resonate ', 'resonate')).toEqual({
      isCorrect: true,
      score: 100,
      feedback: 'Correct!',
    });
    expect(evaluateExactWordAnswer('resonant', 'resonate')).toBeNull();
  });
});

describe('practice progress', () => {
  it('counts each answered question once and includes the final correct answer', () => {
    let progress = createPracticeProgress(2);

    progress = recordPracticeOutcome(progress, 'correct');
    progress = recordPracticeOutcome(progress, 'correct');
    expect(progress).toMatchObject({ currentIndex: 0, correctAnswers: 1, isAnswered: true });

    const next = advancePracticeProgress(progress);
    expect(next.completed).toBe(false);
    progress = recordPracticeOutcome(next.progress, 'correct');

    expect(progress).toMatchObject({ currentIndex: 1, correctAnswers: 2, isAnswered: true });
    expect(advancePracticeProgress(progress)).toMatchObject({ completed: true });
  });

  it('keeps the current question retryable after a system error', () => {
    const progress = recordPracticeOutcome(createPracticeProgress(1), 'system_error');

    expect(progress).toEqual({
      totalQuestions: 1,
      currentIndex: 0,
      correctAnswers: 0,
      isAnswered: false,
    });
  });
});
