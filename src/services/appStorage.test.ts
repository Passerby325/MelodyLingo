import { describe, expect, it } from 'vitest';
import { createAppStorage, StorageAdapter } from './appStorage';

const createMemoryStorage = (values: Record<string, string>): StorageAdapter => ({
  getItem: async (key) => values[key] ?? null,
  setItem: async (key, value) => {
    values[key] = value;
  },
  multiRemove: async (keys) => {
    keys.forEach((key) => delete values[key]);
  },
});

describe('app storage', () => {
  it('restores valid learning data when one legacy key contains invalid JSON', async () => {
    const storage = createMemoryStorage({
      '@melody_words': JSON.stringify([
        {
          id: 'word-1',
          word: 'resonate',
          meaning: '共鸣',
          example: 'The song resonates with me.',
          exampleZh: '这首歌让我产生共鸣。',
          level: 'B2',
          isMastered: false,
          createdAt: 100,
        },
      ]),
      '@melody_sources': '{broken-json',
      '@melody_songs': JSON.stringify([
        {
          id: 'song-1',
          title: 'A Song',
          artist: 'An Artist',
          language: 'en',
          lyrics: 'Lyrics',
          status: 'completed',
          createdAt: 100,
        },
      ]),
    });

    const data = await createAppStorage(storage).load();

    expect(data.words.map((word) => word.id)).toEqual(['word-1']);
    expect(data.sources).toEqual([]);
    expect(data.songs.map((song) => song.id)).toEqual(['song-1']);
  });

  it('round-trips the library as one versioned snapshot', async () => {
    const values: Record<string, string> = {};
    const appStorage = createAppStorage(createMemoryStorage(values));

    await appStorage.saveLibrary({
      words: [
        {
          id: 'word-1',
          word: 'resonate',
          meaning: '共鸣',
          example: '',
          exampleZh: '',
          level: 'B2',
          isMastered: false,
          createdAt: 100,
        },
      ],
      sources: [],
      songs: [
        {
          id: 'song-1',
          title: 'A Song',
          artist: 'An Artist',
          language: 'en',
          lyrics: 'Lyrics',
          status: 'completed',
          createdAt: 100,
        },
      ],
    });

    // A stale legacy value must not override the committed snapshot.
    values['@melody_words'] = '[]';

    const data = await appStorage.load();

    expect(data.schemaVersion).toBe(1);
    expect(data.words.map((word) => word.id)).toEqual(['word-1']);
    expect(data.songs.map((song) => song.id)).toEqual(['song-1']);
  });

  it('clears both versioned and legacy library data', async () => {
    const values: Record<string, string> = {
      '@melody_words': JSON.stringify([{ id: 'legacy-word' }]),
      '@melody_sources': JSON.stringify([{ id: 'legacy-source' }]),
      '@melody_songs': JSON.stringify([{ id: 'legacy-song' }]),
    };
    const appStorage = createAppStorage(createMemoryStorage(values));

    await appStorage.saveLibrary({
      words: [
        {
          id: 'word-1',
          word: 'resonate',
          meaning: '共鸣',
          example: '',
          exampleZh: '',
          level: 'B2',
          isMastered: false,
          createdAt: 100,
        },
      ],
      sources: [],
      songs: [],
    });

    await appStorage.clearLibrary();

    const data = await appStorage.load();
    expect(data.words).toEqual([]);
    expect(data.sources).toEqual([]);
    expect(data.songs).toEqual([]);
  });

  it('clears all learning data in one batch while preserving preferences', async () => {
    const values: Record<string, string> = {
      '@melody_library': '{}',
      '@melody_words': '[]',
      '@melody_sources': '[]',
      '@melody_songs': '[]',
      '@melody_wrong_answers': '[]',
      '@melody_stats': '{}',
      '@melody_blacklist': '[{"word":"skip"}]',
      '@melody_settings': '{"provider":"gemini"}',
    };
    const removedBatches: string[][] = [];
    const adapter = createMemoryStorage(values);
    adapter.multiRemove = async (keys) => {
      removedBatches.push([...keys]);
      keys.forEach((key) => delete values[key]);
    };

    await createAppStorage(adapter).clearLearningData();

    expect(removedBatches).toEqual([
      [
        '@melody_library',
        '@melody_words',
        '@melody_sources',
        '@melody_songs',
        '@melody_wrong_answers',
        '@melody_stats',
      ],
    ]);
    expect(values['@melody_blacklist']).toBe('[{"word":"skip"}]');
    expect(values['@melody_settings']).toBe('{"provider":"gemini"}');
  });
});
