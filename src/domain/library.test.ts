import { describe, expect, it } from 'vitest';
import {
  deleteSong,
  deleteWords,
  importSong,
  isSourceForAnySong,
  LibrarySnapshot,
} from './library';
import { ExtractedVocabulary, Song, Source, Word } from '../types';

const song = (id: string, title = 'Same title'): Song => ({
  id,
  title,
  artist: '',
  language: 'en',
  lyrics: 'lyrics',
  status: 'completed',
  createdAt: 100,
});

const vocabulary = (word: string, sentence = 'A lyric line'): ExtractedVocabulary => ({
  word,
  meaning: '含义',
  level: 'B2',
  example: 'An example.',
  exampleZh: '一个例子。',
  sentence,
  sentenceEn: 'A translated lyric line.',
  replaceWord: '含义',
});

const emptyLibrary = (): LibrarySnapshot => ({ words: [], sources: [], songs: [] });

describe('library domain', () => {
  it('imports a song and links every source by song id', () => {
    const result = importSong(emptyLibrary(), song('song-1'), [vocabulary('resonate')]);

    expect(result.songs).toHaveLength(1);
    expect(result.words).toMatchObject([{ word: 'resonate', createdAt: 100 }]);
    expect(result.sources).toMatchObject([
      { songId: 'song-1', wordId: 'song-1-word-0', lyricSentence: 'A lyric line' },
    ]);
  });

  it('reuses words case-insensitively and skips duplicate sources', () => {
    const imported = importSong(emptyLibrary(), song('song-1'), [
      vocabulary('Resonate'),
      vocabulary('resonate'),
    ]);

    expect(imported.words).toHaveLength(1);
    expect(imported.sources).toHaveLength(1);
  });

  it('adds an explicit source when a same-title legacy source is ambiguous', () => {
    const first = song('first');
    const second = song('second');
    const existing = importSong(emptyLibrary(), first, [vocabulary('resonate')]);
    const legacySource: Source = { ...existing.sources[0], songId: undefined };

    const imported = importSong(
      { ...existing, sources: [legacySource] },
      second,
      [vocabulary('resonate')]
    );

    expect(imported.sources).toHaveLength(2);
    expect(imported.sources[1]).toMatchObject({ songId: 'second', wordId: existing.words[0].id });
  });

  it('deletes only the requested song when titles are identical', () => {
    const sharedWord: Word = {
      id: 'shared',
      word: 'resonate',
      meaning: '共鸣',
      example: '',
      exampleZh: '',
      level: 'B2',
      isMastered: false,
      createdAt: 1,
    };
    const firstOnly: Word = { ...sharedWord, id: 'first-only', word: 'solitude' };
    const secondOnly: Word = { ...sharedWord, id: 'second-only', word: 'devotion' };
    const source = (id: string, songId: string, wordId: string): Source => ({
      id,
      songId,
      wordId,
      songTitle: 'Same title',
      artist: '',
      lyricSentence: id,
      lyricSentenceEn: id,
      lyricTranslated: id,
      replaceWord: id,
    });
    const snapshot: LibrarySnapshot = {
      songs: [song('first'), song('second')],
      words: [sharedWord, firstOnly, secondOnly],
      sources: [
        source('first-shared', 'first', 'shared'),
        source('first-only', 'first', 'first-only'),
        source('second-shared', 'second', 'shared'),
        source('second-only', 'second', 'second-only'),
      ],
    };

    const result = deleteSong(snapshot, 'first');

    expect(result.songs.map((item) => item.id)).toEqual(['second']);
    expect(result.sources.map((item) => item.songId)).toEqual(['second', 'second']);
    expect(result.words.map((item) => item.id).sort()).toEqual(['second-only', 'shared']);
  });

  it('keeps an ambiguous legacy source when deleting either same-title song', () => {
    const legacyWord: Word = {
      id: 'legacy-word',
      word: 'resonate',
      meaning: '共鸣',
      example: '',
      exampleZh: '',
      level: 'B2',
      isMastered: false,
      createdAt: 1,
    };
    const legacySource: Source = {
      id: 'legacy-source',
      wordId: legacyWord.id,
      songTitle: 'Same title',
      artist: '',
      lyricSentence: 'A legacy lyric line',
      lyricSentenceEn: 'A legacy lyric line',
      lyricTranslated: '共鸣',
      replaceWord: '共鸣',
    };
    const snapshot: LibrarySnapshot = {
      songs: [song('first'), song('second')],
      words: [legacyWord],
      sources: [legacySource],
    };

    const withoutFirst = deleteSong(snapshot, 'first');
    const withoutSecond = deleteSong(snapshot, 'second');

    expect(withoutFirst.songs.map((item) => item.id)).toEqual(['second']);
    expect(withoutSecond.songs.map((item) => item.id)).toEqual(['first']);
    expect(withoutFirst.sources).toEqual([legacySource]);
    expect(withoutSecond.sources).toEqual([legacySource]);
    expect(withoutFirst.words).toEqual([legacyWord]);
    expect(withoutSecond.words).toEqual([legacyWord]);
  });

  it('matches a mixed-song selection by explicit song id instead of shared title', () => {
    const first = song('first');
    const second = song('second');
    const explicitSource: Source = {
      id: 'second-source',
      songId: second.id,
      wordId: 'shared',
      songTitle: first.title,
      artist: '',
      lyricSentence: '',
      lyricSentenceEn: '',
      lyricTranslated: '',
      replaceWord: '',
    };

    expect(isSourceForAnySong(explicitSource, [first], [first, second])).toBe(false);
    expect(isSourceForAnySong(explicitSource, [second], [first, second])).toBe(true);
  });

  it('deletes selected words and all linked sources', () => {
    const imported = importSong(emptyLibrary(), song('song-1'), [
      vocabulary('resonate'),
      vocabulary('solitude', 'Another line'),
    ]);

    const result = deleteWords(imported, ['song-1-word-0']);

    expect(result.words.map((item) => item.word)).toEqual(['solitude']);
    expect(result.sources.map((item) => item.wordId)).toEqual(['song-1-word-1']);
  });
});
