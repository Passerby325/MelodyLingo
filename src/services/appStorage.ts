import { BlacklistItem, Song, Source, UserStats, Word, WrongAnswer } from '../types';
import type { LibrarySnapshot } from '../domain/library';

export const STORAGE_SCHEMA_VERSION = 1;

const KEYS = {
  library: '@melody_library',
  stats: '@melody_stats',
  words: '@melody_words',
  sources: '@melody_sources',
  songs: '@melody_songs',
  blacklist: '@melody_blacklist',
  wrongAnswers: '@melody_wrong_answers',
} as const;

interface LibraryEnvelope {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  library: LibrarySnapshot;
  stats?: UserStats;
  wrongAnswers?: WrongAnswer[];
}

export interface StorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  multiRemove: (keys: readonly string[]) => Promise<void>;
}

export interface StoredAppData {
  schemaVersion: number;
  words: Word[];
  sources: Source[];
  songs: Song[];
  blacklist: BlacklistItem[];
  wrongAnswers: WrongAnswer[];
  stats: UserStats;
}

export const DEFAULT_STATS: UserStats = {
  totalWords: 0,
  masteredWords: 0,
  streakDays: 0,
  lastPracticeDate: null,
};

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

const isStats = (value: unknown): value is UserStats => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const stats = value as Partial<UserStats>;
  return (
    typeof stats.totalWords === 'number' &&
    typeof stats.masteredWords === 'number' &&
    typeof stats.streakDays === 'number' &&
    (typeof stats.lastPracticeDate === 'number' || stats.lastPracticeDate === null)
  );
};

const isLibraryEnvelope = (value: unknown): value is LibraryEnvelope => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const envelope = value as Partial<LibraryEnvelope>;
  return (
    envelope.schemaVersion === STORAGE_SCHEMA_VERSION &&
    !!envelope.library &&
    Array.isArray(envelope.library.words) &&
    Array.isArray(envelope.library.sources) &&
    Array.isArray(envelope.library.songs)
  );
};

const readJson = async <T>(
  adapter: StorageAdapter,
  key: string,
  fallback: T,
  isValid: (value: unknown) => boolean,
): Promise<T> => {
  try {
    const raw = await adapter.getItem(key);
    if (raw === null) {
      return fallback;
    }

    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
};

export const createAppStorage = (adapter: StorageAdapter) => ({
  load: async (): Promise<StoredAppData> => {
    const [libraryEnvelope, stats, words, sources, songs, blacklist, wrongAnswers] = await Promise.all([
      readJson<LibraryEnvelope | null>(adapter, KEYS.library, null, isLibraryEnvelope),
      readJson(adapter, KEYS.stats, DEFAULT_STATS, isStats),
      readJson<Word[]>(adapter, KEYS.words, [], isArray),
      readJson<Source[]>(adapter, KEYS.sources, [], isArray),
      readJson<Song[]>(adapter, KEYS.songs, [], isArray),
      readJson<BlacklistItem[]>(adapter, KEYS.blacklist, [], isArray),
      readJson<WrongAnswer[]>(adapter, KEYS.wrongAnswers, [], isArray),
    ]);

    return {
      schemaVersion: libraryEnvelope?.schemaVersion ?? 0,
      stats: isStats(libraryEnvelope?.stats) ? libraryEnvelope.stats : stats,
      words: libraryEnvelope?.library.words ?? words,
      sources: libraryEnvelope?.library.sources ?? sources,
      songs: libraryEnvelope?.library.songs ?? songs,
      blacklist,
      wrongAnswers: Array.isArray(libraryEnvelope?.wrongAnswers)
        ? libraryEnvelope.wrongAnswers
        : wrongAnswers,
    };
  },

  saveLibrary: async (
    library: LibrarySnapshot,
    state?: { stats: UserStats; wrongAnswers: WrongAnswer[] },
  ): Promise<void> => {
    const envelope: LibraryEnvelope = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      library: { words: library.words, songs: library.songs, sources: library.sources },
      stats: state?.stats,
      wrongAnswers: state?.wrongAnswers,
    };
    await adapter.setItem(KEYS.library, JSON.stringify(envelope));
  },

  clearLibrary: async (): Promise<void> => {
    await adapter.multiRemove([KEYS.library, KEYS.words, KEYS.sources, KEYS.songs]);
  },

  clearLearningData: async (): Promise<void> => {
    await adapter.multiRemove([
      KEYS.library,
      KEYS.words,
      KEYS.sources,
      KEYS.songs,
      KEYS.wrongAnswers,
      KEYS.stats,
    ]);
  },
});

export type AppStorage = ReturnType<typeof createAppStorage>;
