import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SettingsStorage } from '../services/settingsStorage';
import { deleteSong as removeSong, deleteWords as removeWords, importSong } from '../domain/library';
import { BlacklistItem, ExtractedVocabulary, Source, Song, UserSettings, UserStats, Word, WrongAnswer, DEFAULT_SETTINGS } from '../types';

const STATS_KEY = '@melody_stats';
const WORDS_KEY = '@melody_words';
const SOURCES_KEY = '@melody_sources';
const SONGS_KEY = '@melody_songs';
const BLACKLIST_KEY = '@melody_blacklist';
const WRONG_ANSWERS_KEY = '@melody_wrong_answers';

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
  updateWord: (id: string, updates: Partial<Word>) => void;
  addToBlacklist: (word: string) => void;
  removeFromBlacklist: (id: string) => void;
  addWrongAnswer: (wrongAnswer: WrongAnswer) => Promise<void>;
  removeWrongAnswer: (id: string) => Promise<void>;
  clearWrongAnswers: () => Promise<void>;
  loadData: () => Promise<void>;
  updateStats: (total: number, mastered: number) => void;
  getSourcesForWord: (wordId: string) => Source[];
  updateSettings: (updates: Partial<UserSettings>) => Promise<void>;
  clearAllData: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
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

  importSongVocabulary: async (song, vocabulary) => {
    const current = get();
    const next = importSong(current, song, vocabulary);
    set(next);
    await AsyncStorage.multiSet([
      [WORDS_KEY, JSON.stringify(next.words)],
      [SOURCES_KEY, JSON.stringify(next.sources)],
      [SONGS_KEY, JSON.stringify(next.songs)],
    ]);
  },

  deleteWords: async (wordIds) => {
    const next = removeWords(get(), wordIds);
    set(next);
    await AsyncStorage.multiSet([
      [WORDS_KEY, JSON.stringify(next.words)],
      [SOURCES_KEY, JSON.stringify(next.sources)],
    ]);
  },

  deleteSong: async (songId) => {
    const next = removeSong(get(), songId);
    set(next);
    await AsyncStorage.multiSet([
      [WORDS_KEY, JSON.stringify(next.words)],
      [SOURCES_KEY, JSON.stringify(next.sources)],
      [SONGS_KEY, JSON.stringify(next.songs)],
    ]);
  },

  updateWord: async (id, updates) => {
    const newWords = get().words.map((w) => (w.id === id ? { ...w, ...updates } : w));
    set({ words: newWords });
    await AsyncStorage.setItem(WORDS_KEY, JSON.stringify(newWords));
  },

  addToBlacklist: async (word) => {
    const newItem: BlacklistItem = {
      id: Date.now().toString(),
      word: word.toLowerCase(),
    };
    const newBlacklist = [...get().blacklist, newItem];
    set({ blacklist: newBlacklist });
    await AsyncStorage.setItem(BLACKLIST_KEY, JSON.stringify(newBlacklist));
  },

  removeFromBlacklist: async (id) => {
    const newBlacklist = get().blacklist.filter((item) => item.id !== id);
    set({ blacklist: newBlacklist });
    await AsyncStorage.setItem(BLACKLIST_KEY, JSON.stringify(newBlacklist));
  },

  addWrongAnswer: async (wrongAnswer) => {
    const newWrongAnswers = [...get().wrongAnswers, wrongAnswer];
    set({ wrongAnswers: newWrongAnswers });
    await AsyncStorage.setItem(WRONG_ANSWERS_KEY, JSON.stringify(newWrongAnswers));
  },

  removeWrongAnswer: async (id) => {
    const newWrongAnswers = get().wrongAnswers.filter((item) => item.id !== id);
    set({ wrongAnswers: newWrongAnswers });
    await AsyncStorage.setItem(WRONG_ANSWERS_KEY, JSON.stringify(newWrongAnswers));
  },

  clearWrongAnswers: async () => {
    set({ wrongAnswers: [] });
    await AsyncStorage.setItem(WRONG_ANSWERS_KEY, JSON.stringify([]));
  },

  loadData: async () => {
    try {
      const [statsData, wordsData, sourcesData, songsData, blacklistData, settings, wrongAnswersData] = await Promise.all([
        AsyncStorage.getItem(STATS_KEY),
        AsyncStorage.getItem(WORDS_KEY),
        AsyncStorage.getItem(SOURCES_KEY),
        AsyncStorage.getItem(SONGS_KEY),
        AsyncStorage.getItem(BLACKLIST_KEY),
        SettingsStorage.load(),
        AsyncStorage.getItem(WRONG_ANSWERS_KEY),
      ]);

      set({
        stats: statsData ? JSON.parse(statsData) : get().stats,
        words: wordsData ? JSON.parse(wordsData) : [],
        sources: sourcesData ? JSON.parse(sourcesData) : [],
        songs: songsData ? JSON.parse(songsData) : [],
        blacklist: blacklistData ? JSON.parse(blacklistData) : [],
        wrongAnswers: wrongAnswersData ? JSON.parse(wrongAnswersData) : [],
        settings,
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to load data:', error);
      set({ isLoading: false });
    }
  },

  updateStats: async (total, mastered) => {
    const newStats = { ...get().stats, totalWords: total, masteredWords: mastered };
    set({ stats: newStats });
    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(newStats));
  },

  getSourcesForWord: (wordId) => get().sources.filter((s) => s.wordId === wordId),

  updateSettings: async (updates) => {
    const newSettings = { ...get().settings, ...updates };
    set({ settings: newSettings });
    await SettingsStorage.save(newSettings);
  },

  clearAllData: async () => {
    await AsyncStorage.multiRemove([
      WORDS_KEY,
      SOURCES_KEY,
      SONGS_KEY,
      WRONG_ANSWERS_KEY,
      STATS_KEY,
    ]);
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
  },
}));
