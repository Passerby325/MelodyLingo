import React, { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { CirclePlay, Settings, SlidersHorizontal, Disc3, Sparkles } from '../ui/icons';
import { Fold } from '../ui/Fold';
import { PracticeMode, getPracticeAvailability } from '../domain/practice';
import { buildSession, choiceBank, hasTranslations, modes } from '../domain/session';
import { catalog, latest, preview, sampleFor, wordsFor } from '../domain/catalog';
import { resolveAIProvider, getAIProviderCapability } from '../domain/aiProvider';
import { useAppStore } from '../store';
import { Props, useNav } from '../navigation/types';
import { prepareArena } from '../domain/arena';
import { art, C } from '../constants';
import {
  Btn,
  Chip,
  Choices,
  Field,
  useLayout,
  Link,
  Notice,
  Panel,
  s,
  SearchBar,
  T,
  Tap,
  useFeedback,
} from '../ui/kit';
import { SongRow } from '../ui/SongRow';
import { Page } from '../ui/Page';

// The two routes share filters and counts, not their question sources.
// Arena always uses saved lyrics. Only Practice can opt into new examples.
export function Practice({ route }: Props<'Practice'> | Props<'Arena'>) {
  const nav = useNav();
  const arena = route.name === 'Arena';
  const customize = route.name === 'Practice' && route.params?.customize;
  const state = useAppStore();
  const { toast } = useFeedback();
  const { compact } = useLayout();
  const { songId, ids } = route.params || {};
  const initial =
    ids?.length ??
    (songId && state.songs.some((s) => s.id === songId)
      ? wordsFor(state, [songId]).length
      : state.words.length || 8);
  const [mode, setMode] = useState<PracticeMode>(
    route.params?.mode || (!arena && initial < 4 ? 'fill' : '4choice'),
  );
  const [range, setRange] = useState(() =>
    arena && !ids && wordsFor(state, songId ? [songId] : []).some((w) => !w.isMastered)
      ? '学习中' : '全部',
  );
  const [count, setCount] = useState('5');
  const [custom, setCustom] = useState('');
  const [songs, setSongs] = useState<string[]>(songId ? [songId] : []);
  const [search, find] = useState('');
  const [example, choose] = useState(
    () =>
      songId ||
      catalog.find(
        (item) =>
          !state.songs.some((s) => s.id === item.song.id) &&
          sampleFor(item.song.id, state.blacklist)?.vocabulary.length,
      )?.song.id ||
      catalog[0].song.id,
  );
  const [aiMode, change] = useState('歌词原句');
  const [busy, lock] = useState(false);
  const [judge, setJudge] = useState(arena ? '本地核对' : 'AI 评分');
  const aiReady =
    !!resolveAIProvider(state.settings).apiKey &&
    getAIProviderCapability(state.settings.apiProvider, Platform.OS).supported;
  const fresh = !arena && aiReady && aiMode === 'AI 新句';
  const demo =
    (!state.words.length && !ids && !songId) || (songId && !state.songs.some((s) => s.id === songId));
  const sample = demo ? sampleFor(example, state.blacklist) : undefined;
  const data = sample ? preview(state, example, state.blacklist) : state;
  const selectedSongs = sample ? [example] : songs;
  const candidates = wordsFor(data, selectedSongs).filter(
    (w) => (!ids || ids.includes(w.id)) && (range === '全部' || w.isMastered === (range === '已掌握')),
  );
  const original = arena ? prepareArena(data, candidates, selectedSongs, state.blacklist) : undefined;
  const pool = original?.words || candidates;
  const skipped = candidates.length - pool.length;
  const size = Math.min(Number(count === '自定' ? custom : count), pool.length);
  const choices = original?.choices || (fresh ? choiceBank(pool, data.words, state.blacklist) : undefined);
  const ready = choices && mode === '4choice'
    ? !!pool.length && choices.canChoose
    : getPracticeAvailability(mode, pool.length).canStart;
  const translate = mode === 'translate';
  const canTranslate = fresh || !translate || hasTranslations(data, pool, selectedSongs);
  const start = async () => {
    if (busy || !ready || !size || !canTranslate) return;
    lock(true);
    try {
      if (sample)
        await state.importSongVocabulary({ ...sample.song, createdAt: Date.now() }, sample.vocabulary);
      const questions = original && mode !== 'translate'
        ? original.build(mode, size)
        : buildSession(data, pool, selectedSongs, mode, size, choices);
      const ai = aiReady && (fresh || (mode !== '4choice' && judge === 'AI 评分'));
      nav.push('Session', { questions, ai, fresh });
    } catch {
      toast('曲库保存失败，请检查可用存储空间。');
    } finally {
      lock(false);
    }
  };
  const selected = latest(state.songs).filter((s) =>
    (s.title + ' ' + s.artist).toLowerCase().includes(search.trim().toLowerCase()),
  );
  const source = sample
    ? sample.song.title
    : ids
      ? '手选 ' + ids.length + ' 个单词'
      : songs.length === 1
        ? state.songs.find((s) => s.id === songs[0])?.title
        : songs.length
          ? '混合 ' + songs.length + ' 首歌'
          : '全部歌曲';
  const info = fresh
    ? 'AI 新句'
    : mode === '4choice' || !aiReady || judge === '本地核对'
      ? '本地核对'
      : 'AI 评分';
  const startButton = (
    <Btn
      label={arena ? (sample ? '加入曲库并挑战' : '开始挑战') : sample ? '加入曲库并练习' : '开始练习'}
      icon={CirclePlay}
      onPress={start}
      disabled={!size || !ready || !canTranslate}
      busy={busy}
    />
  );
  return (
    <Page
      title={arena ? '原词擂台' : '练习室'}
      active={arena ? undefined : 'Practice'}
      narrow
      back={arena || songId || ids ? () => nav.goBack() : undefined}
    >
      {arena && <T>猜歌词：对照中文原句和英文译文，补出两处空格对应的英文词。</T>}
      <View style={[s.row, { gap: compact ? 8 : 16 }]}>
        {modes.filter((m) => !arena || m.key !== 'translate').map((m, i) => (
          <Tap
            key={m.key}
            accessibilityLabel={m.name}
            accessibilityState={{ selected: mode === m.key }}
            onPress={() => setMode(m.key)}
            style={[
              s.flex,
              s.center,
              s.panel,
              {
                paddingVertical: 15,
                gap: 10,
                backgroundColor: mode === m.key ? [C.peach, C.mint, C.lilac][i] : C.white,
                borderColor: mode === m.key ? C.ink : C.darkLine,
                borderBottomWidth: mode === m.key ? 4 : 1.5,
              },
            ]}
          >
            <Image source={art[m.key]} style={{ width: 42, height: 42 }} />
            <T style={s.bold}>{m.name}</T>
          </Tap>
        ))}
      </View>
      <Panel>
        <View style={s.between}>
          <View style={[s.flex, { gap: 6 }]}>
            <T style={s.heading} numberOfLines={1}>
              {source}
            </T>
            <T style={s.muted}>
              {sample ? '示例曲目' : range} · {pool.length} 词可用 · {info}
            </T>
          </View>
          <T style={[s.mono, { fontSize: 21 }]}>{size || 0} 题</T>
        </View>
        {sample && <T style={s.muted}>练习时将保存这首歌和 {pool.length} 个词。</T>}
        {!!skipped && (
          <Notice text={skipped + ' 个词暂时无法定位原文，已跳过。可在单词本核对歌词出处，或改用练习室。'} />
        )}
        {choices?.borrowed && mode === '4choice' && !!pool.length && (
          <T style={s.muted}>范围内不足四词，仅借用本地词库或精选词作其他选项，不计入学习进度。</T>
        )}
        {!ready && (!skipped || !!pool.length) && (
          <Notice
            text={
              !pool.length
                ? '没有可练的单词，请调整练习范围。'
                : '四选一至少需要 4 个不同单词，可以改练歌词填空。'
            }
          />
        )}
        {!canTranslate && <Notice bad text="此范围有单词缺少双语例句，请换个范围或使用 AI 新句。" />}
        {!!pool.length && !size && <Notice bad text="请在题量中输入大于 0 的数字。" />}
        {translate && info === '本地核对' && (
          <T style={s.muted}>本地练习按参考句核对，忽略标点和大小写。</T>
        )}
        {info === 'AI 评分' && <T style={s.muted}>答案与参考不同时，会把题目和答案发送给所选 AI。</T>}
        {startButton}
      </Panel>
      <Panel style={{ borderColor: C.darkLine }}>
        <Fold
          title="练习范围"
          icon={Disc3}
          subtitle={source}
          initial={!!customize || !pool.length}
        >
          {sample ? (
            <>
              <View style={s.wrap}>
                {catalog
                  .filter((t) => !state.songs.some((s) => s.id === t.song.id))
                  .map((t) => (
                    <Chip
                      key={t.song.id}
                      label={t.song.title}
                      active={example === t.song.id}
                      onPress={() => choose(t.song.id)}
                    />
                  ))}
              </View>
            </>
          ) : (
            <>
              {ids ? <T style={s.bold}>单词本已选 · {ids.length} 词</T> : null}
              <Choices value={range} set={setRange} items={['全部', '学习中', '已掌握']} />
              {!ids && !!state.songs.length && (
                <>
                  <View style={s.line} />
                  <View style={s.between}>
                    <T style={s.bold}>{songs.length ? '已选 ' + songs.length + ' 首' : '全部歌曲'}</T>
                    {songs.length ? (
                      <Link text="恢复全部" onPress={() => setSongs([])} />
                    ) : (
                      <T style={s.muted}>可选择一首或多首</T>
                    )}
                  </View>
                  <SearchBar value={search} set={find} placeholder="搜索歌名或歌手" />
                  <View>
                    {selected.map((song, i) => (
                      <SongRow
                        key={song.id}
                        song={song}
                        count={wordsFor(state, [song.id]).length}
                        last={i === selected.length - 1}
                        selected={songs.includes(song.id)}
                        onPress={() =>
                          setSongs(
                            songs.includes(song.id)
                              ? songs.filter((id) => id !== song.id)
                              : [...songs, song.id],
                          )
                        }
                      />
                    ))}
                    {!selected.length && <T style={s.muted}>没有找到歌曲</T>}
                  </View>
                </>
              )}
            </>
          )}
        </Fold>
        <View style={s.line} />
        <Fold
          title="题量"
          subtitle={count === '自定' ? '自定 ' + custom + ' 题' : count + ' 题'}
          icon={SlidersHorizontal}
          initial={!!customize}
        >
          <Choices items={['5', '10', '15', '20', '自定']} value={count} set={setCount} />
          {count === '自定' && (
            <Field
              keyboardType="number-pad"
              value={custom}
              maxLength={4}
              onChangeText={(v) => setCustom(v.replace(/\D/g, ''))}
              placeholder="输入正整数"
            />
          )}
          <T style={s.muted}>本轮 {size || 0} 题，每个单词只出现一次。</T>
        </Fold>
        {arena && mode === 'fill' && (
          <>
            <View style={s.line} />
            <Fold title="拼写评分" icon={Sparkles} subtitle={info}>
              {aiReady ? (
                <>
                  <Choices value={judge} set={setJudge} items={['本地核对', 'AI 评分']} />
                  <T style={s.muted}>AI 评分只在拼写不同时发送原题和作答，不生成新句。</T>
                </>
              ) : (
                <Link text="设置 AI 评分" icon={Settings} onPress={() => nav.push('Settings', { ai: true })} />
              )}
            </Fold>
          </>
        )}
        {!arena && (
          <>
            <View style={s.line} />
            <Fold
              title="出题与评分"
              icon={Sparkles}
              initial={!!ids}
              subtitle={(fresh ? '新例句' : '歌词原句') + ' · ' + info + (!fresh ? ' · 可选 AI 新句' : '')}
            >
              {aiReady ? (
                <>
                  <Choices value={aiMode} set={change} items={['歌词原句', 'AI 新句']} />
                  {!fresh && mode !== '4choice' && (
                    <Choices value={judge} set={setJudge} items={['AI 评分', '本地核对']} />
                  )}
                  <T style={s.muted}>
                    {fresh
                      ? '将向所选 AI 发送目标词和释义，逐题生成新例句。'
                      : mode === '4choice'
                        ? '使用已保存的例句，本地核对。'
                        : judge === 'AI 评分'
                          ? '答案与参考不同，才发送题目和答案给 AI 评分。'
                          : '仅与本地参考答案比对。'}
                  </T>
                </>
              ) : (
                <View style={s.group}>
                  <T style={s.muted}>
                    {translate
                      ? '本地核对只接受参考译文，忽略大小写及标点。开启 AI 可判断其他译法。'
                      : '使用歌词或已保存的例句进行离线练习。配置 AI 可生成新例句。'}
                  </T>
                  <Link text="设置 AI" icon={Settings} onPress={() => nav.push('Settings', { ai: true })} />
                </View>
              )}
            </Fold>
          </>
        )}
      </Panel>
      {arena ? (
        <View style={s.wrap}>
          <Link text="查看错题" onPress={() => nav.push('Review')} />
          <Link text="查看曲库" onPress={() => nav.push('Library')} />
          <Link text="去练习室" onPress={() => nav.push('Practice', { songId, ids })} />
        </View>
      ) : (
        <Link text="去原词擂台猜歌词" onPress={() => nav.push('Arena', { songId, ids })} />
      )}
    </Page>
  );
}
