export interface Word {
  id: string;
  word: string;
  meaning: string;
  example: string;
  exampleZh: string;
  level: string;
  isMastered: boolean;
  progress?: LearningProgress;
  createdAt: number;
}

export interface LearningProgress {
  totalAttempts: number;
  correctAttempts: number;
  correctStreak: number;
  lastPracticedAt: number;
}

export interface Source {
  id: string;
  songId?: string;
  wordId: string;
  songTitle: string;
  artist: string;
  lyricSentence: string;
  lyricSentenceEn: string;
  lyricTranslated: string;
  replaceWord: string;
}

export interface Song {
  id: string;
  cover?: number;
  title: string;
  artist: string;
  language: 'en' | 'zh';
  lyrics: string;
  translatedLyrics?: string;
  status: 'pending' | 'processing' | 'completed';
  createdAt: number;
}

export interface BlacklistItem {
  id: string;
  word: string;
}

export interface UserStats {
  totalWords: number;
  masteredWords: number;
  streakDays: number;
  lastPracticeDate: number | null;
  daily?: Record<string, number>;
  lastSongId?: string;
}

export interface WrongAnswer {
  id: string;
  wordId: string;
  word: string;
  meaning: string;
  userAnswer: string;
  correctAnswer: string;
  sentence: string;
  sentenceEn: string;
  score: number;
  feedback: string;
  songTitle: string;
  createdAt: number;
  replaceWord?: string;
  errorType: '4choice' | 'fill' | 'translate';
}

export interface ProcessResult {
  words: ExtractedVocabulary[];
}

export interface ExtractedVocabulary {
  word: string;
  meaning: string;
  level: string;
  example: string;
  exampleZh: string;
  sentence: string;
  sentenceEn: string;
  replaceWord: string;
}

export type ApiProvider = 'gemini' | 'nvidia' | 'opencode';
export type AIStyle = 'lyric' | 'poetic' | 'academic' | 'casual';

export interface UserSettings {
  dailyGoal?: number;
  apiProvider: ApiProvider;
  nvidiaApiKey: string;
  geminiApiKey: string;
  opencodeApiKey: string;
  nvidiaModel: string;
  geminiModel: string;
  opencodeModel: string;
  aiStyle: AIStyle;
}

export const DEFAULT_SETTINGS: UserSettings = {
  dailyGoal: 10,
  apiProvider: 'gemini',
  nvidiaApiKey: '',
  geminiApiKey: '',
  opencodeApiKey: '',
  nvidiaModel: 'moonshotai/kimi-k3.1-pro',
  geminiModel: 'gemini-3.5-flash-lite',
  opencodeModel: 'big-pickle',
  aiStyle: 'lyric',
};

export const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-2.5-flash-lite',
];

export const NVIDIA_MODELS = [
  'moonshotai/kimi-k3.1-pro',
  'moonshotai/kimi-k2.6',
  'moonshotai/kimi-k2.5',
];

export const OPENCODE_MODELS = [
  'big-pickle',
  'glm-5.3-flash',
  'kimi-k3.1-pro',
  'deepseek-v4.1-flash',
  'minimax-m2.7',
];
