import type { BlacklistItem, Song, Source, Word } from '../types';
import { lines } from './draft';
import { appearsAsWholeEnglishWord } from './importPipeline';
import { LibrarySnapshot, resolveSourceSongId } from './library';
import { choiceBank, masked, Question, shuffle } from './session';

// The dictionary gloss and the text actually sung need not be the same.
export function lyricSpan(line: string, replaceWord: string, meaning: string) {
  return [replaceWord, meaning]
    .map((s) => s?.trim())
    .find((s) => s && /[\u3400-\u9fff]/.test(s) && line.includes(s));
}

export function blankLyric(line: string, span: string) {
  return span ? line.split(span).join('____') : line;
}

// Never leak an answer through a song title or a code-switched lyric.
export function arenaText(text: string, span: string, word: string) {
  const blank = blankLyric(text, span);
  return appearsAsWholeEnglishWord(word, blank) ? masked(blank, word) : blank;
}

type Entry = {
  source: Source;
  song: Song;
  span: string;
  index: number;
  lyrics: string[];
  en: string;
};

// Older imports sometimes gained a final stop. Accept that difference only
// when it identifies one line; never infer a Chinese phrase from word order.
const withoutStop = (s: string) => s.trim().replace(/[。！？，；、.!?,;…]+$/, '').trim();
function locate(lyrics: string[], en: string[], source: Source) {
  const original = source.lyricSentence?.trim();
  if (!original) return -1;
  const exact = lyrics.flatMap((l, i) => (l === original ? [i] : []));
  if (exact.length) {
    if (en.length !== lyrics.length) return exact[0];
    return exact.find((i) => en[i] === source.lyricSentenceEn.trim()) ?? exact[0];
  }
  const key = withoutStop(original);
  const matches = lyrics.flatMap((l, i) => (withoutStop(l) === key ? [i] : []));
  return matches.length === 1 ? matches[0] : -1;
}

// A source must match a real line in the selected song. Never silently substitute
// a dictionary example, another song's meaning, or an invented Chinese gap.
export function prepareArena(
  data: LibrarySnapshot,
  pool: Word[],
  songIds: string[],
  blacklist: BlacklistItem[],
) {
  const bySong = new Map(
    data.songs
      .filter((song) => !songIds.length || songIds.includes(song.id))
      .map((song) => [
        song.id,
        { song, lyrics: lines(song.lyrics), translation: lines(song.translatedLyrics || '') },
      ]),
  );
  const byWord = new Map(pool.map((word) => [word.id, word]));
  const entries = new Map<string, Entry[]>();
  for (const source of data.sources) {
    const word = byWord.get(source.wordId);
    if (!word || !source.lyricSentenceEn) continue;
    const track = bySong.get(resolveSourceSongId(source, data.songs) || '');
    if (!track) continue;
    const index = locate(track.lyrics, track.translation, source);
    if (index < 0) continue;
    const en = track.lyrics.length === track.translation.length
      ? track.translation[index] : source.lyricSentenceEn.trim();
    if (!appearsAsWholeEnglishWord(word.word, en)) continue;
    if (track.translation.length && !track.translation.includes(en)) continue;
    const span = lyricSpan(
      track.lyrics[index],
      source.replaceWord,
      source.lyricTranslated || word.meaning,
    );
    if (!span) continue;
    const list = entries.get(word.id) || [];
    list.push({ source, ...track, index, span, en });
    entries.set(word.id, list);
  }

  const words = pool.filter((w) => entries.has(w.id));
  const choices = choiceBank(pool, data.words, blacklist);
  const build = (mode: '4choice' | 'fill', count: number): Question[] => {
    if (mode === '4choice' && !choices.canChoose) return [];
    return shuffle(words)
      .slice(0, count)
      .map((word) => {
        const { source, song, lyrics, index, span, en } = shuffle(entries.get(word.id)!)[0];
        // Repeated choruses (and English fragments in Chinese lyrics) can give away the answer.
        const neighbor = (line?: string) =>
          line && !line.includes(span) && !appearsAsWholeEnglishWord(word.word, line) ? line : undefined;
        return {
          word: { ...word, meaning: source.lyricTranslated || word.meaning },
          mode,
          zh: lyrics[index],
          en,
          title: song.title,
          songId: song.id,
          lyric: { span, before: neighbor(lyrics[index - 1]), after: neighbor(lyrics[index + 1]) },
          options: mode === '4choice' ? choices.options(word.word) : [],
        };
      });
  };
  return { words, canChoose: choices.canChoose, choices, build };
}
