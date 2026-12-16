import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExtractedVocabulary, Song, Word, WrongAnswer } from '../types';

const storage = vi.hoisted(() => ({
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
  multiRemove: vi.fn<(keys: readonly string[]) => Promise<void>>(),
}));

const createDeferred = <T,>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};

vi.mock('@react-native-async-storage/async-storage', () => ({ default: storage }));

vi.mock('../services/settingsStorage', () => ({
  SettingsStorage: {
    load: vi.fn(),
    save: vi.fn(),
  },
}));

import { useAppStore } from './index';

const song: Song = {
  id: 'song-1',
  title: 'A Song',
  artist: 'An Artist',
  language: 'en',
  lyrics: 'Lyrics',
  status: 'completed',
  createdAt: 100,
};

const vocabulary: ExtractedVocabulary[] = [
  {
    word: 'resonate',
    meaning: '共鸣',
    level: 'B2',
    example: 'The song resonates with me.',
    exampleZh: '这首歌让我产生共鸣。',
    sentence: 'A lyric line.',
    sentenceEn: 'A translated lyric line.',
    replaceWord: '共鸣',
  },
];

const word: Word = {
  id: 'word-1',
  word: 'resonate',
  meaning: '共鸣',
  level: 'B2',
  example: 'The song resonates with me.',
  exampleZh: '这首歌让我产生共鸣。',
  isMastered: false,
  createdAt: 100,
};

describe('app store persistence', () => {
  beforeEach(() => {
    storage.getItem.mockReset();
    storage.setItem.mockReset();
    storage.multiRemove.mockReset();
    useAppStore.setState({
      words: [],
      sources: [],
      songs: [],
      blacklist: [],
      wrongAnswers: [],
    });
  });

  it('preserves concurrent blacklist additions while a storage write is pending', async () => {
    const pendingWrite = createDeferred<void>();
    storage.setItem.mockImplementation(async () => pendingWrite.promise);
    const now = vi.spyOn(Date, 'now').mockReturnValue(100);

    const firstAddition = useAppStore.getState().addToBlacklist('Resonate');
    const secondAddition = useAppStore.getState().addToBlacklist('Harmony');

    pendingWrite.resolve();
    await Promise.all([firstAddition, secondAddition]);
    now.mockRestore();

    expect(useAppStore.getState().blacklist.map((item) => item.word)).toEqual([
      'resonate',
      'harmony',
    ]);
    expect(new Set(useAppStore.getState().blacklist.map((item) => item.id)).size).toBe(2);

    const lastPersistedBlacklist = JSON.parse(storage.setItem.mock.lastCall?.[1] ?? '[]');
    expect(lastPersistedBlacklist.map((item: { word: string }) => item.word)).toEqual([
      'resonate',
      'harmony',
    ]);
  });

  it('preserves concurrent library updates while a storage write is pending', async () => {
    const pendingWrite = createDeferred<void>();
    storage.setItem.mockImplementation(async () => pendingWrite.promise);
    useAppStore.setState({ words: [word] });

    const meaningUpdate = useAppStore
      .getState()
      .updateWord(word.id, { meaning: 'resonance' });
    const exampleUpdate = useAppStore
      .getState()
      .updateWord(word.id, { example: 'Music resonates across the room.' });

    pendingWrite.resolve();
    await Promise.all([meaningUpdate, exampleUpdate]);

    expect(useAppStore.getState().words[0]).toMatchObject({
      meaning: 'resonance',
      example: 'Music resonates across the room.',
    });
  });

  it('corrects only the selected song gap, atomically and without changing the gloss', async () => {
    const api = useAppStore.getState();
    const item = { ...vocabulary[0], sentence: '人们产生共鸣', replaceWord: '共鸣' };
    await api.importSongVocabulary(song, [item]);
    await api.importSongVocabulary({ ...song, id: 'song-2' }, [item]);
    const id = useAppStore.getState().sources[1].id;
    await expect(api.updateLyricSpan(id, '并不存在')).rejects.toThrow();
    storage.setItem.mockRejectedValueOnce(new Error('disk full'));
    await expect(api.updateLyricSpan(id, '产生共鸣')).rejects.toThrow('disk full');
    expect(useAppStore.getState().sources[1].replaceWord).toBe('共鸣');
    await api.updateLyricSpan(id, '产生共鸣');
    expect(useAppStore.getState().sources.map((s) => s.replaceWord)).toEqual(['共鸣', '产生共鸣']);
    expect(useAppStore.getState().words[0].meaning).toBe('共鸣');
  });

  it('does not publish an imported song when the library write fails', async () => {
    const writeError = new Error('disk full');
    storage.setItem.mockRejectedValueOnce(writeError);

    await expect(useAppStore.getState().importSongVocabulary(song, vocabulary)).rejects.toThrow(
      'disk full',
    );

    expect(useAppStore.getState().songs).toEqual([]);
    expect(useAppStore.getState().words).toEqual([]);
    expect(useAppStore.getState().sources).toEqual([]);
  });

  it('does not publish a wrong answer when its write fails', async () => {
    const wrongAnswer: WrongAnswer = {
      id: 'wrong-1',
      wordId: 'word-1',
      word: 'resonate',
      meaning: '共鸣',
      userAnswer: 'resonant',
      correctAnswer: 'resonate',
      sentence: 'These words ____ with me.',
      sentenceEn: '这些话令我产生共鸣。',
      score: 0,
      feedback: 'Wrong answer',
      songTitle: 'A Song',
      createdAt: 100,
      errorType: 'fill',
    };
    storage.setItem.mockRejectedValueOnce(new Error('disk full'));

    await expect(useAppStore.getState().addWrongAnswer(wrongAnswer)).rejects.toThrow('disk full');

    expect(useAppStore.getState().wrongAnswers).toEqual([]);
  });

  it('records a correct practice result for a legacy word', async () => {
    storage.setItem.mockResolvedValueOnce(undefined);
    useAppStore.setState({ words: [word] });

    await useAppStore.getState().recordPracticeResult(word.id, true, 1_000);

    expect(useAppStore.getState().words[0]).toMatchObject({
      isMastered: false,
      progress: {
        totalAttempts: 1,
        correctAttempts: 1,
        correctStreak: 1,
        lastPracticedAt: 1_000,
      },
    });
  });

  it('does not publish a practice result when the library write fails', async () => {
    storage.setItem.mockRejectedValueOnce(new Error('disk full'));
    useAppStore.setState({ words: [word] });

    await expect(
      useAppStore.getState().recordPracticeResult(word.id, true, 1_000)
    ).rejects.toThrow('disk full');

    expect(useAppStore.getState().words).toEqual([word]);
  });

  it('clears learning data with one storage operation and keeps preferences', async () => {
    const blacklist = [{ id: 'blacklist-1', word: 'skip' }];
    const settings = {
      ...useAppStore.getState().settings,
      geminiApiKey: 'saved-key',
    };
    useAppStore.setState({
      words: [word],
      songs: [song],
      wrongAnswers: [
        {
          id: 'wrong-1',
          wordId: word.id,
          word: word.word,
          meaning: word.meaning,
          userAnswer: 'resonant',
          correctAnswer: word.word,
          sentence: 'These words ____ with me.',
          sentenceEn: 'These words resonate with me.',
          score: 0,
          feedback: 'Wrong answer',
          songTitle: song.title,
          createdAt: 100,
          errorType: 'fill',
        },
      ],
      stats: {
        totalWords: 1,
        masteredWords: 1,
        streakDays: 2,
        lastPracticeDate: 100,
      },
      blacklist,
      settings,
    });
    storage.multiRemove.mockResolvedValueOnce(undefined);

    await useAppStore.getState().clearAllData();

    expect(storage.multiRemove).toHaveBeenCalledOnce();
    expect(storage.multiRemove).toHaveBeenCalledWith([
      '@melody_library',
      '@melody_words',
      '@melody_sources',
      '@melody_songs',
      '@melody_wrong_answers',
      '@melody_stats',
    ]);
    expect(useAppStore.getState()).toMatchObject({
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
      blacklist,
      settings,
    });
  });
});
