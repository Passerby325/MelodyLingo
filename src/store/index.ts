import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SettingsStorage } from '../services/settingsStorage';
import { createAppStorage, DEFAULT_STATS } from '../services/appStorage';
import { deleteSong, deleteWords, importSong, LibrarySnapshot } from '../domain/library';
import { recordWordPracticeResult } from '../domain/learningProgress';
import { addAttempt, recount } from '../domain/activity';
import type { LearningData } from '../domain/backup';
import {
  BlacklistItem,
  ExtractedVocabulary,
  Song,
  UserSettings,
  Word,
  WrongAnswer,
  DEFAULT_SETTINGS,
} from '../types';

const appStorage = createAppStorage(AsyncStorage);
const BLACKLIST_KEY = '@melody_blacklist';
let sequence = 0;
export const uid = () => Date.now().toString(36) + '-' + (++sequence).toString(36);

export interface Attempt {
  wordId: string;
  songId?: string;
  correct: boolean;
  time?: number;
  mistake?: WrongAnswer;
  reviewId?: string;
}

interface AppState extends LearningData {
  blacklist: BlacklistItem[];
  settings: UserSettings;
  isLoading: boolean;
  settingsError: boolean;
  importSongVocabulary(song: Song, vocabulary: ExtractedVocabulary[]): Promise<void>;
  deleteWords(ids: string[]): Promise<void>;
  deleteSong(id: string): Promise<void>;
  updateWord(id: string, updates: Partial<Word>): Promise<void>;
  updateLyricSpan(sourceId: string, span: string): Promise<void>;
  recordPracticeResult(id: string, correct: boolean, time?: number): Promise<void>;
  submitAttempt(attempt: Attempt): Promise<void>;
  addToBlacklist(word: string): Promise<void>;
  removeFromBlacklist(id: string): Promise<void>;
  addWrongAnswer(item: WrongAnswer): Promise<void>;
  removeWrongAnswer(id: string): Promise<void>;
  clearWrongAnswers(): Promise<void>;
  loadData(): Promise<void>;
  updateSettings(updates: Partial<UserSettings>): Promise<void>;
  clearAllData(): Promise<void>;
  restoreLearningData(backup: LearningData): Promise<void>;
}

const empty = (): LearningData => ({
  words: [],
  sources: [],
  songs: [],
  wrongAnswers: [],
  stats: DEFAULT_STATS,
});

export const useAppStore = create<AppState>((set, get) => {
  // Each operation reads the latest committed snapshot, even after another write failed.
  let tail = Promise.resolve();
  const enqueue = (task: () => Promise<void>) => {
    const next = tail.then(task);
    tail = next.catch(() => {});
    return next;
  };

  // Never spread the Zustand store into persistent storage. Only learning data belongs here.
  const commit = (change: (current: LearningData) => Partial<LearningData>) =>
    enqueue(async () => {
      const { songs, words, sources, stats, wrongAnswers } = get();
      const current = { songs, words, sources, stats, wrongAnswers };
      const next = { ...current, ...change(current) };
      next.stats = recount(next.stats, next.words);
      await appStorage.saveLibrary(next, next);
      set(next);
    });

  const prune = (change: (data: LearningData) => LibrarySnapshot) =>
    commit((current) => {
      const next = change(current);
      const retained = new Set(next.words.map((w) => w.id));
      const removed = new Set(current.words.filter((w) => !retained.has(w.id)).map((w) => w.id));
      return { ...next, wrongAnswers: current.wrongAnswers.filter((m) => !removed.has(m.wordId)) };
    });

  const exclusions = (change: (items: BlacklistItem[]) => BlacklistItem[]) =>
    enqueue(async () => {
      const blacklist = change(get().blacklist);
      await AsyncStorage.setItem(BLACKLIST_KEY, JSON.stringify(blacklist));
      set({ blacklist });
    });

  return {
    ...empty(),
    blacklist: [],
    settings: DEFAULT_SETTINGS,
    isLoading: true,
    settingsError: false,
    loadData: () =>
      enqueue(async () => {
        const data = await appStorage.load();
        let settings = get().settings;
        let settingsError = false;
        try {
          settings = await SettingsStorage.load();
        } catch {
          settingsError = true;
        }
        const { words, sources, songs, wrongAnswers, blacklist } = data;
        set({
          words,
          sources,
          songs,
          blacklist,
          wrongAnswers,
          stats: recount(data.stats, words),
          settings,
          settingsError,
          isLoading: false,
        });
      }),
    importSongVocabulary: (song, vocabulary) =>
      commit((current) => {
        if (current.songs.some((existing) => existing.id === song.id)) return {};
        return importSong(current, song, vocabulary);
      }),
    deleteWords: (ids) => prune((data) => deleteWords(data, ids)),
    deleteSong: (id) => prune((data) => deleteSong(data, id)),
    updateWord: (id, updates) =>
      commit(({ words }) => ({
        words: words.map((w) => (w.id === id ? { ...w, ...updates, id } : w)),
      })),
    updateLyricSpan: (sourceId, span) =>
      commit(({ sources }) => {
        const source = sources.find((s) => s.id === sourceId);
        const text = span.trim();
        if (!source || !/[\u3400-\u9fff]/.test(text) || !source.lyricSentence.includes(text))
          throw new Error('未匹配到中文原词。');
        return {
          sources: sources.map((s) => (s === source ? { ...s, replaceWord: text } : s)),
        };
      }),
    recordPracticeResult: (wordId, correct, time) => get().submitAttempt({ wordId, correct, time }),
    submitAttempt: ({ wordId, songId, correct, time = Date.now(), mistake, reviewId }) =>
      commit((current) => {
        let wrongAnswers = current.wrongAnswers;
        if (reviewId && correct) wrongAnswers = wrongAnswers.filter((m) => m.id !== reviewId);
        if (!correct && mistake && !reviewId) wrongAnswers = [...wrongAnswers, mistake];
        return {
          wrongAnswers,
          words: current.words.map((w) =>
            w.id === wordId ? recordWordPracticeResult(w, correct, time) : w,
          ),
          stats: addAttempt(songId ? { ...current.stats, lastSongId: songId } : current.stats, time),
        };
      }),
    addWrongAnswer: (item) => commit((c) => ({ wrongAnswers: [...c.wrongAnswers, item] })),
    removeWrongAnswer: (id) =>
      commit((c) => ({ wrongAnswers: c.wrongAnswers.filter((m) => m.id !== id) })),
    clearWrongAnswers: () => commit(() => ({ wrongAnswers: [] })),
    addToBlacklist: (input) =>
      exclusions((items) => {
        const word = input.trim().toLowerCase();
        if (!word || items.some((i) => i.word === word)) return items;
        return [...items, { id: uid(), word }];
      }),
    removeFromBlacklist: (id) => exclusions((items) => items.filter((i) => i.id !== id)),
    updateSettings: (updates) =>
      enqueue(async () => {
        const settings = { ...get().settings, ...updates };
        await SettingsStorage.save(settings);
        set({ settings, settingsError: false });
      }),
    restoreLearningData: (backup) => commit(() => backup),
    clearAllData: () =>
      enqueue(async () => {
        await appStorage.clearLearningData();
        set(empty());
      }),
  };
});
