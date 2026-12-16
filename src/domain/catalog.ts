import { ExtractedVocabulary, Song, Word, Source, BlacklistItem } from '../types';
import { importSong, LibrarySnapshot, resolveSourceSongId } from './library';

type Line = [string, string, string, string, string, string, string?];

function track(cover: number, title: string, english: string, lines: Line[]) {
  const vocabulary = lines.map<ExtractedVocabulary>(
    ([word, meaning, sentence, sentenceEn, example, exampleZh, level]) => ({
      word,
      meaning,
      sentence,
      sentenceEn,
      example,
      exampleZh,
      level: level || 'B2',
      replaceWord: meaning,
    }),
  );
  const song: Song = {
    id: 'demo-' + cover,
    cover,
    title,
    artist: 'MelodyLingo',
    language: 'zh',
    status: 'completed',
    createdAt: 0,
    lyrics: vocabulary.map((v) => v.sentence).join('\n'),
    translatedLyrics: vocabulary.map((v) => v.sentenceEn).join('\n'),
  };
  return { song, vocabulary, english };
}

export const catalog = [
  track(0, '沿海列车', 'Coastal Train', [
    [
      'coast',
      '海岸',
      '列车沿着海岸向南开',
      'The train heads south along the coast.',
      'We spent July on the west coast.',
      '我们在西海岸度过了七月。',
      'B1',
    ],
    [
      'breeze',
      '微风',
      '微风翻开了我的书',
      'A breeze turns the pages of my book.',
      'A cool breeze came through the window.',
      '一阵凉爽的微风从窗外吹来。',
    ],
    [
      'horizon',
      '地平线',
      '地平线托起一轮橘色的太阳',
      'The horizon holds an orange sun.',
      'A ship appeared on the horizon.',
      '一艘船出现在地平线上。',
    ],
    [
      'drift',
      '漂流',
      '让还没说的话随潮水漂流',
      'Let the words we never said drift with the tide.',
      'We watched leaves drift down the stream.',
      '我们看着树叶顺流漂去。',
    ],
    [
      'distant',
      '远处的',
      '远处的灯塔又亮了',
      'The distant lighthouse shines again.',
      'I heard a distant voice.',
      '我听到远处传来一个声音。',
    ],
    [
      'echo',
      '回响',
      '你的笑声在隧道里回响',
      'I hear your laughter echo in the tunnel.',
      'Their footsteps echo in the hall.',
      '他们的脚步声在大厅里回响。',
    ],
    [
      'linger',
      '停留',
      '最后一抹晚霞还想停留',
      'The last light wants to linger.',
      'The smell of coffee can linger for hours.',
      '咖啡的香气能停留好几个小时。',
      'C1',
    ],
    [
      'return',
      '回来',
      '明年夏天我还会回来',
      'I will return next summer.',
      'Please return before dark.',
      '请在天黑前回来。',
      'B1',
    ],
  ]),
  track(1, '午夜电台', 'Midnight Radio', [
    [
      'signal',
      '信号',
      '午夜我收到微弱的信号',
      'At midnight I catch a faint signal.',
      'The signal is stronger outside.',
      '室外的信号更强。',
    ],
    [
      'static',
      '杂音',
      '杂音里有人轻声说晚安',
      'Someone whispers goodnight through the static.',
      'I could only hear static on the radio.',
      '收音机里我只听得到杂音。',
      'C1',
    ],
    [
      'flicker',
      '闪烁',
      '对面的窗灯开始闪烁',
      'The lights across the street begin to flicker.',
      'The candles flicker in the wind.',
      '烛光在风中闪烁。',
      'C1',
    ],
    [
      'distant',
      '遥远的',
      '一座遥远的城在唱歌',
      'A distant city sings.',
      'We saw a distant mountain.',
      '我们看见了远处的山。',
    ],
    [
      'tune',
      '曲调',
      '你还记得这段曲调吗',
      'Do you still remember this tune?',
      'She played a familiar tune.',
      '她弹了一段熟悉的曲调。',
      'B1',
    ],
    [
      'fade',
      '渐渐消失',
      '让最后一个音符渐渐消失',
      'Let the last note fade away.',
      'Bright colors fade in the sun.',
      '鲜艳的颜色在阳光下会褪去。',
    ],
  ]),
  track(2, '夏日来信', 'A Letter from Summer', [
    [
      'envelope',
      '信封',
      '你把七月装进信封',
      'You put July in an envelope.',
      'Write the address on the envelope.',
      '把地址写在信封上。',
      'B1',
    ],
    [
      'meadow',
      '草地',
      '我骑车穿过开花的草地',
      'I ride across a meadow full of flowers.',
      'The horses ran across the meadow.',
      '马儿跑过草地。',
      'C1',
    ],
    [
      'scent',
      '香气',
      '纸上留着柠檬的香气',
      'The paper holds the scent of lemons.',
      'I love the scent of pine.',
      '我喜欢松树的香气。',
    ],
    [
      'breeze',
      '微风',
      '微风吹散车铃声',
      'The breeze carries away the sound of my bell.',
      'We felt the evening breeze.',
      '我们感受着傍晚的微风。',
    ],
    [
      'unfold',
      '展开',
      '我在树荫下展开你的信',
      'I unfold your letter in the shade.',
      'Can you unfold this map?',
      '你能展开这张地图吗？',
    ],
    [
      'promise',
      '约定',
      '纸上只有一个约定',
      'There is just one promise on the page.',
      'She always keeps her promise.',
      '她总是信守约定。',
      'B1',
    ],
    [
      'bloom',
      '盛开',
      '等雏菊盛开时再见吧',
      'Meet me when the daisies bloom.',
      'These trees bloom in May.',
      '这些树在五月开花。',
    ],
  ]),
];

export function sampleFor(id: string, blacklist: BlacklistItem[]) {
  const item = catalog.find((c) => c.song.id === id);
  if (!item) return;
  const excluded = new Set(blacklist.map((b) => b.word.toLowerCase()));
  return { ...item, vocabulary: item.vocabulary.filter((v) => !excluded.has(v.word)) };
}

export function preview(data: LibrarySnapshot, id: string, blacklist: BlacklistItem[]) {
  if (data.songs.some((s) => s.id === id)) return data;
  const item = sampleFor(id, blacklist);
  return item ? importSong(data, item.song, item.vocabulary) : data;
}

export function wordsFor(data: LibrarySnapshot, ids: string[]) {
  if (!ids.length) return data.words;
  const matches = new Set(ids);
  const wordIds = new Set(
    data.sources
      .filter((s) => matches.has(resolveSourceSongId(s, data.songs) || ''))
      .map((s) => s.wordId),
  );
  return data.words.filter((w) => wordIds.has(w.id));
}

export function latest<T extends { createdAt: number }>(items: T[]) {
  return [...items].reverse().sort((a, b) => b.createdAt - a.createdAt);
}

export function filterWords(
  words: Word[],
  sources: Source[],
  query: string,
  status: string,
  order: string,
) {
  const q = query.trim().toLowerCase();
  const titles = new Map<string, string>();
  for (const s of sources) {
    titles.set(s.wordId, ((titles.get(s.wordId) || '') + ' ' + s.songTitle).trim());
  }
  const result = words.filter(
    (w) =>
      (status === '全部' || w.isMastered === (status === '已掌握')) &&
      [w.word, w.meaning, titles.get(w.id)].some((t) => t?.toLowerCase().includes(q)),
  );
  if (order === '最新') return latest(result);
  return result.sort(
    (a, b) =>
      (order === '按歌曲' && (titles.get(a.id) || '').localeCompare(titles.get(b.id) || '')) ||
      a.word.localeCompare(b.word),
  );
}
