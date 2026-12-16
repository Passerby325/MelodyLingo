import React, { useState } from 'react';
import { View } from 'react-native';
import { ArrowLeft, ArrowRight, CirclePlay } from '../ui/icons';
import { C } from '../constants';
import { Props } from '../navigation/types';
import { sampleFor, preview, wordsFor } from '../domain/catalog';
import { prepareArena } from '../domain/arena';
import { resolveSourceSongId } from '../domain/library';
import { Page } from '../ui/Page';
import { Btn, Cover, useLayout, Link, Notice, Panel, Pill, s, Say, T, useFeedback } from '../ui/kit';
import { useAppStore } from '../store';
import { WordInLine } from '../ui/WordInLine';

export function Lesson({ navigation: nav, route }: Props<'Lesson'>) {
  const { id } = route.params;
  const data = useAppStore();
  const { toast } = useFeedback();
  const { compact } = useLayout();
  const [index, move] = useState(0);
  const [busy, lock] = useState(false);
  const sample = sampleFor(id, data.blacklist);
  const demo = sample && !data.songs.some((song) => song.id === id);
  const shown = preview(data, id, data.blacklist);
  const song = shown.songs.find((item) => item.id === id);
  const pool = wordsFor(shown, [id]);
  const cards = shown.sources
    .filter((src) => resolveSourceSongId(src, shown.songs) === id)
    .flatMap((src) => {
      const w = pool.find((item) => item.id === src.wordId);
      return w ? [{ src, word: w }] : [];
    })
    .slice(0, route.params.intro ? 3 : undefined);
  const back = () => nav.goBack();
  const card = cards[index];
  if (!song || !card)
    return (
      <Page title="逐句学词" back={back}>
        <Notice text="这一首歌还没有可学的单词。" />
      </Page>
    );
  const { src, word } = card;
  const last = index === cards.length - 1;
  const en = src.lyricSentenceEn || word.example;
  const start = async () => {
    if (busy) return;
    lock(true);
    try {
      if (demo)
        await data.importSongVocabulary({ ...sample.song, createdAt: Date.now() }, sample.vocabulary);
      const ids = new Set(cards.map((item) => item.word.id));
      const arena = prepareArena(shown, pool.filter((w) => ids.has(w.id)), [id], data.blacklist);
      if (arena.words.length !== ids.size) {
        nav.replace('Arena', { songId: id, ids: [...ids] });
        return;
      }
      const questions = arena.build(arena.canChoose ? '4choice' : 'fill', ids.size);
      nav.replace('Session', { questions, ai: false, fresh: false });
    } catch {
      toast('保存失败，请检查可用存储空间。');
    } finally {
      lock(false);
    }
  };
  return (
    <Page
      title="逐句学词"
      focus
      narrow
      back={back}
      right={<Pill bg={C.cream} text={index + 1 + ' / ' + cards.length} />}
    >
      <View style={{ gap: 16 }}>
        <View style={[s.row, { gap: 5 }]}>
          {cards.map((_, i) => (
            <View
              key={i}
              style={[
                s.flex,
                { height: 7, borderRadius: 5, backgroundColor: i <= index ? C.yellow : C.line },
              ]}
            />
          ))}
        </View>
        <Panel style={{ gap: compact ? 21 : 30, padding: compact ? 20 : 32 }}>
          <View style={s.row}>
            <Cover song={song} size={50} />
            <View style={[s.flex, { gap: 3 }]}>
              <T style={s.bold} numberOfLines={1}>
                {song.title}
              </T>
              <T style={s.muted} numberOfLines={1}>
                {sample?.english || song.artist || '我的曲库'}
              </T>
            </View>
            {!!en && <Say text={en} />}
          </View>
          <View style={{ gap: 11 }}>
            <T style={{ fontWeight: '600', fontSize: compact ? 18 : 22, lineHeight: 32 }}>
              {src.lyricSentence}
            </T>
            <T
              style={{ fontWeight: '700', fontSize: compact ? 23 : 30, lineHeight: compact ? 35 : 44 }}
              selectable
            >
              <WordInLine line={en} word={word.word} />
            </T>
          </View>
          <View style={{ backgroundColor: C.cream, borderRadius: 13, padding: 17, gap: 8 }}>
            <View style={s.between}>
              <T selectable style={[s.title, s.flex]}>
                {word.word}
              </T>
              <Say text={word.word} />
            </View>
            <T style={{ fontSize: 17, lineHeight: 26 }}>{src.lyricTranslated || word.meaning}</T>
          </View>
          {last && demo && (
            <T style={s.muted}>
              开始练习后，《{song.title}》和全部 {pool.length} 个单词会加入曲库。本轮只练刚学的词。
            </T>
          )}
          <Btn
            busy={busy}
            label={!last ? '下一句' : demo ? '加入曲库并练习' : '练习刚学的词'}
            icon={last ? CirclePlay : ArrowRight}
            onPress={last ? start : () => move(index + 1)}
          />
        </Panel>
        <View style={s.between}>
          {index > 0 ? (
            <Link text="上一句" icon={ArrowLeft} onPress={() => move(index - 1)} />
          ) : (
            <View />
          )}
          <Link text="查看完整歌词" onPress={() => nav.push('Song', { id })} />
        </View>
      </View>
    </Page>
  );
}
