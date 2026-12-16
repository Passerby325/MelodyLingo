import { ExtractedVocabulary, Song, Source, Word } from '../types';

export interface LibrarySnapshot {
  words: Word[];
  sources: Source[];
  songs: Song[];
}

export const isSourceForSong = (source: Source, song: Song): boolean => source.songId === song.id;

export const resolveSourceSongId = (source: Source, songs: Song[]): string | undefined => {
  if (source.songId) return source.songId;

  const titleMatches = songs.filter((song) => song.title === source.songTitle);
  const candidates = source.artist
    ? titleMatches.filter((song) => song.artist === source.artist)
    : titleMatches;

  return candidates.length === 1 ? candidates[0].id : undefined;
};

export const isSourceForAnySong = (source: Source, selectedSongs: Song[], allSongs: Song[]): boolean => {
  const resolvedSongId = resolveSourceSongId(source, allSongs);
  return resolvedSongId !== undefined && selectedSongs.some((song) => song.id === resolvedSongId);
};

export const importSong = (
  snapshot: LibrarySnapshot,
  song: Song,
  vocabulary: ExtractedVocabulary[],
): LibrarySnapshot => {
  const words = [...snapshot.words];
  const sources = [...snapshot.sources];

  vocabulary.forEach((item, index) => {
    const existingWord = words.find((word) => word.word.toLowerCase() === item.word.toLowerCase());
    let wordId = existingWord?.id ?? `${song.id}-word-${index}`;
    // A previous import may still own this id through a word shared with another song.
    if (!existingWord) {
      while (words.some((w) => w.id === wordId)) wordId += '-new';
    }

    if (!existingWord) {
      words.push({
        id: wordId,
        word: item.word,
        meaning: item.meaning,
        example: item.example,
        exampleZh: item.exampleZh,
        level: item.level || 'B2',
        isMastered: false,
        createdAt: song.createdAt,
      });
    }

    const duplicateSource = sources.some(
      (source) =>
        source.wordId === wordId &&
        isSourceForSong(source, song) &&
        source.lyricSentence === item.sentence,
    );
    if (!duplicateSource) {
      sources.push({
        id: `${song.id}-source-${index}`,
        songId: song.id,
        wordId,
        songTitle: song.title,
        artist: song.artist,
        lyricSentence: item.sentence || '',
        lyricSentenceEn: item.sentenceEn || '',
        lyricTranslated: item.meaning,
        replaceWord: item.replaceWord || '',
      });
    }
  });

  return { words, sources, songs: [...snapshot.songs, song] };
};

export const deleteWords = (snapshot: LibrarySnapshot, wordIds: Iterable<string>): LibrarySnapshot => {
  const ids = new Set(wordIds);
  return {
    songs: snapshot.songs,
    words: snapshot.words.filter((word) => !ids.has(word.id)),
    sources: snapshot.sources.filter((source) => !ids.has(source.wordId)),
  };
};

export const deleteSong = (snapshot: LibrarySnapshot, songId: string): LibrarySnapshot => {
  const song = snapshot.songs.find((item) => item.id === songId);
  if (!song) return snapshot;

  const removedSources = snapshot.sources.filter(
    (source) => resolveSourceSongId(source, snapshot.songs) === song.id,
  );
  const removedWordIds = new Set(removedSources.map((source) => source.wordId));
  const sources = snapshot.sources.filter(
    (source) => resolveSourceSongId(source, snapshot.songs) !== song.id,
  );
  const retainedWordIds = new Set(sources.map((source) => source.wordId));

  return {
    words: snapshot.words.filter((word) => !removedWordIds.has(word.id) || retainedWordIds.has(word.id)),
    sources,
    songs: snapshot.songs.filter((item) => item.id !== songId),
  };
};
