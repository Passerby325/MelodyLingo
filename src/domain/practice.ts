export type PracticeMode = '4choice' | 'fill' | 'translate';

export interface PracticeAvailability {
  canStart: boolean;
  minimumWords: number;
}

export type PracticeOutcome = 'correct' | 'wrong' | 'system_error';

export interface PracticeProgress {
  totalQuestions: number;
  currentIndex: number;
  correctAnswers: number;
  isAnswered: boolean;
}

export interface PracticeAdvanceResult {
  progress: PracticeProgress;
  completed: boolean;
}

export interface PracticeEvaluation {
  isCorrect: boolean;
  score: number;
  feedback: string;
}

export const getPracticeAvailability = (
  mode: PracticeMode,
  availableWordCount: number
): PracticeAvailability => {
  const minimumWords = mode === '4choice' ? 4 : 1;

  return {
    canStart: availableWordCount >= minimumWords,
    minimumWords,
  };
};

export const createPracticeProgress = (totalQuestions: number): PracticeProgress => ({
  totalQuestions: Math.max(0, totalQuestions),
  currentIndex: 0,
  correctAnswers: 0,
  isAnswered: false,
});

export const recordPracticeOutcome = (
  progress: PracticeProgress,
  outcome: PracticeOutcome
): PracticeProgress => {
  if (outcome === 'system_error' || progress.isAnswered) return progress;

  return {
    ...progress,
    correctAnswers: progress.correctAnswers + (outcome === 'correct' ? 1 : 0),
    isAnswered: true,
  };
};

export const advancePracticeProgress = (
  progress: PracticeProgress
): PracticeAdvanceResult => {
  if (!progress.isAnswered || progress.currentIndex >= progress.totalQuestions - 1) {
    return { progress, completed: progress.isAnswered && progress.totalQuestions > 0 };
  }

  return {
    completed: false,
    progress: {
      ...progress,
      currentIndex: progress.currentIndex + 1,
      isAnswered: false,
    },
  };
};

export const evaluateExactWordAnswer = (
  userAnswer: string,
  correctAnswer: string
): PracticeEvaluation | null => {
  if (userAnswer.trim().toLowerCase() !== correctAnswer.trim().toLowerCase()) {
    return null;
  }

  return { isCorrect: true, score: 100, feedback: 'Correct!' };
};
