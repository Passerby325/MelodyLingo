import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SettingsStorage } from '../services/settingsStorage';
import { createAppStorage } from '../services/appStorage';
import { deleteSong as removeSong, deleteWords as removeWords, importSong } from '../domain/library';
import { recordWordPracticeResult } from '../domain/learningProgress';
import { BlacklistItem, ExtractedVocabulary, Source, Song, UserSettings, UserStats, Word, WrongAnswer, DEFAULT_SETTINGS } from '../types';

const STATS_KEY = '@melody_stats';
const BLACKLIST_KEY = '@melody_blacklist';
const WRONG_ANSWERS_KEY = '@melody_wrong_answers';

const appStorage = createAppStorage(AsyncStorage);
let blacklistIdSequence = 0;

const createBlacklistId = (): string => {
  blacklistIdSequence += 1;
  return `${Date.now()}-${blacklistIdSequence}`;
};

const createMutationQueue = () => {
  let tail: Promise<void> = Promise.resolve();

  return <T>(mutation: () => Promise<T>): Promise<T> => {
    const result = tail.then(mutation);
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
};

interface AppState {
  words: Word[];
  sources: Source[];
  songs: Song[];
  blacklist: BlacklistItem[];
  wrongAnswers: WrongAnswer[];
  stats: UserStats;
  settings: UserSettings;
  isLoading: boolean;

  importSongVocabulary: (song: Song, vocabulary: ExtractedVocabulary[]) => Promise<void>;
  deleteWords: (wordIds: string[]) => Promise<void>;
  deleteSong: (songId: string) => Promise<void>;
  updateWord: (id: string, updates: Partial<Word>) => Promise<void>;
  recordPracticeResult: (wordId: string, isCorrect: boolean, practicedAt?: number) => Promise<void>;
  addToBlacklist: (word: string) => Promise<void>;
  removeFromBlacklist: (id: string) => Promise<void>;
  addWrongAnswer: (wrongAnswer: WrongAnswer) => Promise<void>;
  removeWrongAnswer: (id: string) => Promise<void>;
  clearWrongAnswers: () => Promise<void>;
  loadData: () => Promise<void>;
  updateStats: (total: number, mastered: number) => Promise<void>;
  getSourcesForWord: (wordId: string) => Source[];
  updateSettings: (updates: Partial<UserSettings>) => Promise<void>;
  clearAllData: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => {
  const enqueueMutation = createMutationQueue();

  return {
  words: [],
  sources: [],
  songs: [],
  blacklist: [],
  wrongAnswers: [],
  stats: {
    totalWords: 0,
    masteredWords: 0,
    streakDays: 0,
    lastPracticeDate: null,
  },
  settings: DEFAULT_SETTINGS,
  isLoading: true,

  importSongVocabulary: (song, vocabulary) =>
    enqueueMutation(async () => {
      const current = get();
      const next = importSong(current, song, vocabulary);
      await appStorage.saveLibrary(next);
      set(next);
    }),

  deleteWords: (wordIds) =>
    enqueueMutation(async () => {
      const next = removeWords(get(), wordIds);
      await appStorage.saveLibrary(next);
      set(next);
    }),

  deleteSong: (songId) =>
    enqueueMutation(async () => {
      const next = removeSong(get(), songId);
      await appStorage.saveLibrary(next);
      set(next);
    }),

  updateWord: (id, updates) =>
    enqueueMutation(async () => {
      const current = get();
      const newWords = current.words.map((w) => (w.id === id ? { ...w, ...updates } : w));
      await appStorage.saveLibrary({
        words: newWords,
        sources: current.sources,
        songs: current.songs,
      });
      set({ words: newWords });
    }),

  recordPracticeResult: (wordId, isCorrect, practicedAt) =>
    enqueueMutation(async () => {
      const current = get();
      const words = current.words.map((word) =>
        word.id === wordId
          ? recordWordPracticeResult(word, isCorrect, practicedAt)
          : word
      );
      await appStorage.saveLibrary({ words, sources: current.sources, songs: current.songs });
      set({ words });
    }),

  addToBlacklist: (word) =>
    enqueueMutation(async () => {
      const newItem: BlacklistItem = {
        id: createBlacklistId(),
        word: word.toLowerCase(),
      };
      const newBlacklist = [...get().blacklist, newItem];
      await AsyncStorage.setItem(BLACKLIST_KEY, JSON.stringify(newBlacklist));
      set({ blacklist: newBlacklist });
    }),

  removeFromBlacklist: (id) =>
    enqueueMutation(async () => {
      const newBlacklist = get().blacklist.filter((item) => item.id !== id);
      await AsyncStorage.setItem(BLACKLIST_KEY, JSON.stringify(newBlacklist));
      set({ blacklist: newBlacklist });
    }),

  addWrongAnswer: (wrongAnswer) =>
    enqueueMutation(async () => {
      const newWrongAnswers = [...get().wrongAnswers, wrongAnswer];
      await AsyncStorage.setItem(WRONG_ANSWERS_KEY, JSON.stringify(newWrongAnswers));
      set({ wrongAnswers: newWrongAnswers });
    }),

  removeWrongAnswer: (id) =>
    enqueueMutation(async () => {
      const newWrongAnswers = get().wrongAnswers.filter((item) => item.id !== id);
      await AsyncStorage.setItem(WRONG_ANSWERS_KEY, JSON.stringify(newWrongAnswers));
      set({ wrongAnswers: newWrongAnswers });
    }),

  clearWrongAnswers: () =>
    enqueueMutation(async () => {
      await AsyncStorage.setItem(WRONG_ANSWERS_KEY, JSON.stringify([]));
      set({ wrongAnswers: [] });
    }),

  loadData: () =>
    enqueueMutation(async () => {
      try {
        const [data, settings] = await Promise.all([
          appStorage.load(),
          SettingsStorage.load().catch(() => get().settings),
        ]);

        set({
          stats: data.stats,
          words: data.words,
          sources: data.sources,
          songs: data.songs,
          blacklist: data.blacklist,
          wrongAnswers: data.wrongAnswers,
          settings,
          isLoading: false,
        });
      } catch (error) {
        console.error('Failed to load data:', error);
        set({ isLoading: false });
      }
    }),

  updateStats: (total, mastered) =>
    enqueueMutation(async () => {
      const newStats = { ...get().stats, totalWords: total, masteredWords: mastered };
      await AsyncStorage.setItem(STATS_KEY, JSON.stringify(newStats));
      set({ stats: newStats });
    }),

  getSourcesForWord: (wordId) => get().sources.filter((s) => s.wordId === wordId),

  updateSettings: (updates) =>
    enqueueMutation(async () => {
      const newSettings = { ...get().settings, ...updates };
      await SettingsStorage.save(newSettings);
      set({ settings: newSettings });
    }),

  clearAllData: () =>
    enqueueMutation(async () => {
      await appStorage.clearLearningData();
      set({
        words: [],
        sources: [],
        songs: [],
        wrongAnswers: [],
        stats: {
          totalWords: 0,
          masteredWords: 0,
          streakDays: 0,
          lastPracticeDate: null,
        },
      });
    }),
  };
});
