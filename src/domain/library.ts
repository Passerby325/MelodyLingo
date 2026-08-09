import { ExtractedVocabulary, Song, Source, Word } from '../types';

export interface LibrarySnapshot {
  words: Word[];
  sources: Source[];
  songs: Song[];
}

export const isSourceForSong = (source: Source, song: Song): boolean =>
  source.songId ? source.songId === song.id : source.songTitle === song.title;

export const importSong = (
  snapshot: LibrarySnapshot,
  song: Song,
  vocabulary: ExtractedVocabulary[]
): LibrarySnapshot => {
  const words = [...snapshot.words];
  const sources = [...snapshot.sources];

  vocabulary.forEach((item, index) => {
    const existingWord = words.find(
      (word) => word.word.toLowerCase() === item.word.toLowerCase()
    );
    const wordId = existingWord?.id ?? `${song.id}-word-${index}`;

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
        source.lyricSentence === item.sentence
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

export const deleteWords = (
  snapshot: LibrarySnapshot,
  wordIds: Iterable<string>
): LibrarySnapshot => {
  const ids = new Set(wordIds);
  return {
    ...snapshot,
    words: snapshot.words.filter((word) => !ids.has(word.id)),
    sources: snapshot.sources.filter((source) => !ids.has(source.wordId)),
  };
};

export const deleteSong = (
  snapshot: LibrarySnapshot,
  songId: string
): LibrarySnapshot => {
  const song = snapshot.songs.find((item) => item.id === songId);
  if (!song) return snapshot;

  const removedSources = snapshot.sources.filter((source) => isSourceForSong(source, song));
  const removedWordIds = new Set(removedSources.map((source) => source.wordId));
  const sources = snapshot.sources.filter((source) => !isSourceForSong(source, song));
  const retainedWordIds = new Set(sources.map((source) => source.wordId));

  return {
    words: snapshot.words.filter(
      (word) => !removedWordIds.has(word.id) || retainedWordIds.has(word.id)
    ),
    sources,
    songs: snapshot.songs.filter((item) => item.id !== songId),
  };
};
