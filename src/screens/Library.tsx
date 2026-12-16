import React, { useState } from 'react';
import { View } from 'react-native';
import { Copy, Plus, Trash2, ChevronRight, BookOpen, CirclePlay } from '../ui/icons';
import * as Clipboard from 'expo-clipboard';
import { Props } from '../navigation/types';
import { catalog, latest, preview, sampleFor, wordsFor } from '../domain/catalog';
import { useAppStore } from '../store';
import { C } from '../constants';
import {
  Btn,
  Choices,
  Cover,
  Empty,
  IconBtn,
  ImportBtn,
  useLayout,
  Link,
  Notice,
  Panel,
  Pill,
  s,
  Say,
  SearchBar,
  Section,
  T,
  Tap,
  useFeedback,
} from '../ui/kit';
import { AddSong, Page } from '../ui/Page';
import { SongRow } from '../ui/SongRow';
import { lines } from '../domain/draft';
import { Word } from '../types';
import { appearsAsWholeEnglishWord } from '../domain/importPipeline';

export function Library({ route, navigation: nav }: Props<'Library'>) {
  const data = useAppStore();
  const [tab, setTab] = useState(route.params?.tab || (data.songs.length ? '我的曲库' : '精选曲目'));
  const [query, setQuery] = useState('');
  const items = (tab === '我的曲库' ? latest(data.songs) : catalog.map((c) => c.song)).filter((song) =>
    [song.title, song.artist, catalog.find((c) => c.song.id === song.id)?.english].some((t) =>
      t?.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  return (
    <Page active="Library" title="曲库" right={<AddSong />}>
      <Choices
        items={['我的曲库', '精选曲目'] as const}
        value={tab}
        set={(v) => {
          setTab(v);
          setQuery('');
        }}
      />
      <SearchBar value={query} set={setQuery} placeholder="搜索歌名或歌手" />
      {tab === '精选曲目' && (
        <T style={s.muted}>原创双语歌词，可离线学习。点击曲目预览，加入曲库后即可练习。</T>
      )}
      {items.length ? (
        <Panel style={{ gap: 0, paddingVertical: 4 }}>
          {items.map((song, i) => {
            const demo = !data.songs.some((s) => s.id === song.id);
            return (
              <SongRow
                key={song.id}
                song={song}
                last={i === items.length - 1}
                preview={demo}
                count={
                  demo
                    ? sampleFor(song.id, data.blacklist)?.vocabulary.length || 0
                    : wordsFor(data, [song.id]).length
                }
              />
            );
          })}
        </Panel>
      ) : query ? (
        <Empty
          title="没有匹配的歌曲"
          hint="换个关键词试试"
          action={<Btn label="清除搜索" onPress={() => setQuery('')} />}
        />
      ) : (
        <Empty title="曲库还是空的" hint="导入自己的歌词，或从精选曲目开始。" action={<ImportBtn />} />
      )}
      {tab === '我的曲库' && items.length > 1 && (
        <Link text="混合多首歌练习" onPress={() => nav.push('Practice', { customize: true })} />
      )}
    </Page>
  );
}

function Highlight({ value, words, open }: { value: string; words: Word[]; open: (w: Word) => void }) {
  const matches = words.filter((w) => appearsAsWholeEnglishWord(w.word, value));
  if (!matches.length)
    return (
      <T style={{ fontSize: 16, lineHeight: 25 }} selectable>
        {value}
      </T>
    );
  const escaped = matches
    .map((w) => w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length);
  const regex = new RegExp('(^|[^a-z])(' + escaped.join('|') + ')(?=$|[^a-z])', 'gi');
  let start = 0;
  const parts: React.ReactNode[] = [];
  for (const match of value.matchAll(regex)) {
    const at = (match.index || 0) + match[1].length;
    const word = matches.find((w) => w.word.toLowerCase() === match[2].toLowerCase())!;
    parts.push(value.slice(start, at));
    parts.push(
      <T
        accessibilityRole="button"
        key={at}
        onPress={() => open(word)}
        style={{
          fontWeight: '800',
          fontSize: 16,
          backgroundColor: C.cream,
          textDecorationLine: 'underline',
        }}
      >
        {match[2]}
      </T>,
    );
    start = at + match[2].length;
  }
  return (
    <T style={{ fontSize: 16, lineHeight: 25 }}>
      {parts}
      {value.slice(start)}
    </T>
  );
}

export function SongScreen({ route, navigation: nav }: Props<'Song'>) {
  const { id } = route.params;
  const data = useAppStore();
  const { confirm, toast } = useFeedback();
  const { compact } = useLayout();
  const [tab, change] = useState<'双语歌词' | '中文原文' | '英文译文' | '歌曲单词'>('双语歌词');
  const [busy, lock] = useState(false);
  const sample = sampleFor(id, data.blacklist);
  const demo = !!sample && !data.songs.some((s) => s.id === id);
  const state = preview(data, id, data.blacklist);
  const song = state.songs.find((s) => s.id === id);
  const words = wordsFor(state, [id]);
  const back = () => (nav.canGoBack() ? nav.goBack() : nav.replace('Library'));
  if (!song)
    return (
      <Page title="歌曲" active="Library" back={back}>
        <Notice text="这首歌已经移除。" />
      </Page>
    );
  const original = lines(song.lyrics),
    translated = lines(song.translatedLyrics || '');
  const aligned = original.length === translated.length;
  const open = (word: Word) =>
    demo ? toast(word.word + ' · ' + word.meaning) : nav.push('Word', { id: word.id });
  async function save() {
    if (!sample || busy) return;
    lock(true);
    try {
      await data.importSongVocabulary({ ...sample.song, createdAt: Date.now() }, sample.vocabulary);
      toast('已加入曲库，词汇已同步到单词本。');
    } catch {
      toast('保存失败，请检查存储空间。');
    } finally {
      lock(false);
    }
  }
  async function copy() {
    try {
      await Clipboard.setStringAsync(song!.title);
      toast('已复制歌名');
    } catch {
      toast('复制失败，请检查剪贴板权限。');
    }
  }
  const remove = () =>
    confirm({
      title: '删除这首歌？',
      message: '将删除《' + song.title + '》、仅来自这首歌的单词及其错题。其他歌曲也用到的单词会保留。',
      label: '删除歌曲',
      action: async () => {
        await data.deleteSong(id);
        back();
        toast('已删除歌曲');
      },
    });
  return (
    <Page
      title={demo ? '精选曲目' : '歌曲详情'}
      active="Library"
      back={back}
      narrow
      right={
        !demo ? <IconBtn label="删除歌曲" icon={Trash2} color={C.red} onPress={remove} /> : undefined
      }
    >
      <Panel style={{ backgroundColor: C.cream }}>
        <View style={[s.row, { gap: 16 }]}>
          <Cover song={song} size={compact ? 68 : 88} />
          <View style={[s.flex, { gap: 5 }]}>
            <T style={[s.title, { fontSize: compact ? 21 : 27 }]} selectable>
              {song.title}
            </T>
            <T style={s.muted}>
              {sample?.english || song.artist || '我的曲库'} · {words.length} 词
            </T>
            {!demo && <T style={s.muted}>{new Date(song.createdAt).toLocaleDateString('zh-CN')} 加入</T>}
          </View>
          <IconBtn label="复制歌名" icon={Copy} onPress={copy} />
        </View>
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {demo && (
            <Btn label="加入曲库" onPress={save} icon={Plus} busy={busy} kind="paper" style={s.flex} />
          )}
          <Btn
            label="原词擂台"
            icon={CirclePlay}
            disabled={!words.length || busy}
            style={[s.flex, { flexGrow: 1.45 }]}
            onPress={() => nav.push('Arena', { songId: id })}
          />
          {!demo && !!words.length && (
            <Link text="查看单词" icon={BookOpen} onPress={() => nav.push('Words', { songId: id })} />
          )}
        </View>
      </Panel>
      {!!words.length && (
        <View style={s.between}>
          <Link text="逐句学单词" onPress={() => nav.push('Lesson', { id })} />
          <Link text={demo ? '去练习' : '练习这首歌'} onPress={() => nav.push('Practice', { songId: id })} />
        </View>
      )}
      {!words.length && (
        <Notice text={demo ? '此曲目的词已全部排除，可在设置中调整。' : '这首歌没有可练习的单词。'} />
      )}
      <View style={[s.row, { gap: 6 }]}>
        {(['双语歌词', '中文原文', '英文译文', '歌曲单词'] as const).map((label, index) => (
          <Tap
            key={label}
            onPress={() => change(label)}
            accessibilityLabel={label}
            accessibilityState={{ selected: tab === label }}
            style={[
              s.flex,
              s.center,
              {
                minHeight: 42,
                borderWidth: 1.3,
                borderRadius: 11,
                borderColor: tab === label ? C.ink : C.darkLine,
                backgroundColor: tab === label ? C.ink : C.white,
              },
            ]}
          >
            <T style={{ fontSize: 14, fontWeight: '700', color: tab === label ? C.white : C.ink }}>
              {compact ? ['双语', '原文', '译文', '单词'][index] : label}
            </T>
          </Tap>
        ))}
      </View>
      {tab === '歌曲单词' ? (
        <Panel>
          <Section title={'歌曲单词 · ' + words.length} />
          {words.map((w) => (
            <Tap key={w.id} onPress={() => open(w)} style={s.row}>
              <View style={s.flex}>
                <T style={s.heading}>{w.word}</T>
                <T style={s.muted}>{w.meaning}</T>
              </View>
              <Pill bg={C.lilac} text={w.level} />
              {!demo && <ChevronRight size={18} color={C.ink} />}
            </Tap>
          ))}
        </Panel>
      ) : (
        <Panel>
          {tab === '双语歌词' && aligned ? (
            original.map((line, i) => (
              <View
                key={i}
                style={[
                  s.row,
                  {
                    paddingBottom: 12,
                    borderBottomWidth: i === original.length - 1 ? 0 : 1,
                    borderColor: C.line,
                  },
                ]}
              >
                <View style={[s.flex, { gap: 3 }]}>
                  <View style={s.between}>
                    <T selectable style={[s.flex, { fontWeight: '700', fontSize: 17, lineHeight: 26 }]}>
                      {line}
                    </T>
                    <Say text={translated[i]} />
                  </View>
                  <Highlight value={translated[i]} words={words} open={open} />
                </View>
              </View>
            ))
          ) : (
            <>
              {tab !== '英文译文' && (
                <>
                  <T style={s.bold}>中文原文</T>
                  <T selectable style={{ lineHeight: 33, fontSize: 17 }}>
                    {song.lyrics}
                  </T>
                </>
              )}
              {tab !== '中文原文' && (
                <>
                  <T style={s.bold}>英文译文</T>
                  <T selectable style={{ lineHeight: 30, fontSize: 17 }}>
                    {song.translatedLyrics || '这首歌还没有英文译文。'}
                  </T>
                </>
              )}
            </>
          )}
        </Panel>
      )}
    </Page>
  );
}
