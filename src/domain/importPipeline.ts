import { ExtractedVocabulary, Song } from '../types';

export interface VocabularyBatch {
  words: ExtractedVocabulary[];
  error?: string;
}

export type VocabularyBatchExtractor = (excludedWords: string[]) => Promise<VocabularyBatch>;

export interface VocabularyCollectionOptions {
  maxRequests?: number;
  maxWords?: number;
  continueBatchSize?: number;
  onRequest?: (requestNumber: number, maxRequests: number) => void;
}

export interface VocabularyCollectionResult {
  status: 'ready' | 'empty' | 'error';
  words: ExtractedVocabulary[];
  requestCount: number;
  error?: string;
}

export interface VocabularyTranslationPartition {
  validWords: ExtractedVocabulary[];
  invalidWords: ExtractedVocabulary[];
}

export interface ImportedSongInput {
  title: string;
  lyrics: string;
  translatedLyrics?: string;
  artist?: string;
}

export interface ImportedSongIdentity {
  id: string;
  createdAt: number;
}

export const createImportedSong = (input: ImportedSongInput, identity: ImportedSongIdentity): Song => ({
  id: identity.id,
  title: input.title.trim(),
  artist: input.artist?.trim() ?? '',
  language: 'zh',
  lyrics: input.lyrics,
  translatedLyrics: input.translatedLyrics?.trim() || undefined,
  status: 'completed',
  createdAt: identity.createdAt,
});

export const firstWholeWordIndex = (word: string, translation: string): number => {
  const normalizedWord = word.trim();
  if (!normalizedWord) return -1;

  const escapedWord = normalizedWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(^|[^A-Za-z])${escapedWord}(?=$|[^A-Za-z])`, 'i').exec(translation);
  return match ? match.index + match[1].length : -1;
};

export const appearsAsWholeEnglishWord = (word: string, translation: string): boolean =>
  firstWholeWordIndex(word, translation) >= 0;

export const partitionVocabularyByTranslation = (
  words: ExtractedVocabulary[],
  translation: string,
): VocabularyTranslationPartition => {
  const validWords: ExtractedVocabulary[] = [];
  const invalidWords: ExtractedVocabulary[] = [];

  for (const word of words) {
    (appearsAsWholeEnglishWord(word.word, translation) ? validWords : invalidWords).push(word);
  }

  return { validWords, invalidWords };
};

export const collectVocabulary = async (
  extractBatch: VocabularyBatchExtractor,
  initiallyExcluded: Iterable<string> = [],
  options: VocabularyCollectionOptions = {},
): Promise<VocabularyCollectionResult> => {
  const maxRequests = options.maxRequests ?? 3;
  const maxWords = options.maxWords ?? 25;
  const continueBatchSize = options.continueBatchSize ?? 10;
  const excludedWords = new Map<string, string>();
  const collected = new Map<string, ExtractedVocabulary>();

  for (const word of initiallyExcluded) {
    const normalized = word.trim().toLowerCase();
    if (normalized) excludedWords.set(normalized, word.trim());
  }

  let requestCount = 0;
  while (requestCount < maxRequests && collected.size < maxWords) {
    requestCount += 1;
    options.onRequest?.(requestCount, maxRequests);

    const batch = await extractBatch([...excludedWords.values()]);
    if (batch.error) {
      return {
        status: 'error',
        words: [...collected.values()],
        requestCount,
        error: batch.error,
      };
    }

    let addedCount = 0;
    for (const item of batch.words) {
      const normalized = item.word.trim().toLowerCase();
      if (!normalized || collected.has(normalized) || excludedWords.has(normalized)) continue;

      collected.set(normalized, item);
      excludedWords.set(normalized, item.word.trim());
      addedCount += 1;
      if (collected.size >= maxWords) break;
    }

    if (batch.words.length === 0 || addedCount === 0 || batch.words.length < continueBatchSize) {
      break;
    }
  }

  const words = [...collected.values()];
  return {
    status: words.length > 0 ? 'ready' : 'empty',
    words,
    requestCount,
  };
};
