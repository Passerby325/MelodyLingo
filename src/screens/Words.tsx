import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  Check,
  CirclePlay,
  ChevronRight,
  Trash2,
  RotateCcw,
  ListChecks,
  SlidersHorizontal,
} from '../ui/icons';
import { Props } from '../navigation/types';
import { C } from '../constants';
import { filterWords, wordsFor } from '../domain/catalog';
import { blankLyric, lyricSpan } from '../domain/arena';
import type { Source } from '../types';
import { useAppStore } from '../store';
import { Page } from '../ui/Page';
import {
  Btn,
  Choices,
  Empty,
  IconBtn,
  Notice,
  Panel,
  Pill,
  s,
  Say,
  SearchBar,
  Section,
  T,
  Tap,
  Link,
  Field,
  Tick,
  useFeedback,
} from '../ui/kit';

export function Words({ route, navigation: nav }: Props<'Words'>) {
  const { songId } = route.params || {};
  const data = useAppStore();
  const { confirm, toast } = useFeedback();
  const [status, setStatus] = useState('全部');
  const [order, setOrder] = useState('A–Z');
  const [query, setQuery] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selected, set] = useState<string[]>([]);
  const scroll = useRef<ScrollView>(null);
  const [sorting, setSorting] = useState(false);
  const [page, turn] = useState(0);
  const [initial, letter] = useState('');
  const filtered = filterWords(
    wordsFor(data, songId ? [songId] : []),
    data.sources,
    query,
    status,
    order,
  );
  const items = initial ? filtered.filter((w) => w.word[0]?.toUpperCase() === initial) : filtered;
  const pageSize = 36,
    current = Math.min(page, Math.max(0, Math.ceil(items.length / pageSize) - 1));
  const visible = items.slice(current * pageSize, (current + 1) * pageSize);
  const ids = items.map((w) => w.id);
  const chosen = ids.filter((id) => selected.includes(id));
  const song = data.songs.find((t) => t.id === songId);
  const toggle = (id: string) =>
    set(selected.includes(id) ? selected.filter((i) => i !== id) : [...selected, id]);
  const cancel = () => {
    setSelecting(false);
    set([]);
  };
  function remove() {
    confirm({
      title: '删除选中的单词？',
      message: '将从所有歌曲中移除这 ' + chosen.length + ' 个单词及其进度和错题，歌词保留。',
      label: '确认删除',
      action: async () => {
        await data.deleteWords(chosen);
        cancel();
        toast('已删除选中的单词');
      },
    });
  }
  return (
    <Page
      scrollRef={scroll}
      title={song?.title || '单词本'}
      active="Words"
      back={songId ? () => nav.goBack() : undefined}
      right={
        !!data.words.length && (
          <Btn
            small
            label={selecting ? '取消' : '多选'}
            kind="soft"
            icon={ListChecks}
            onPress={() => (selecting ? cancel() : setSelecting(true))}
          />
        )
      }
    >
      {!data.words.length ? (
        <Empty
          title="还没有单词"
          hint="将歌曲加入曲库，歌词里的单词会出现在这里。"
          action={<Btn label="去选一首歌" onPress={() => nav.push('Library', { tab: '精选曲目' })} />}
        />
      ) : (
        <>
          <SearchBar
            value={query}
            set={(v) => {
              setQuery(v);
              letter('');
              turn(0);
            }}
            placeholder="搜索单词、释义或歌名"
          />
          <View style={s.wrap}>
            <Choices
              value={status}
              set={(v) => {
                setStatus(v);
                letter('');
                turn(0);
              }}
              items={['全部', '学习中', '已掌握']}
            />
            <View style={{ flexGrow: 1 }} />
            <IconBtn
              icon={SlidersHorizontal}
              label="调整排序"
              bg={sorting ? C.cream : C.white}
              onPress={() => setSorting(!sorting)}
            />
          </View>
          {sorting && (
            <Choices
              value={order}
              set={(v) => {
                setOrder(v);
                letter('');
                turn(0);
                setSorting(false);
              }}
              items={['A–Z', '按歌曲', '最新']}
            />
          )}
          {selecting ? (
            <Panel style={{ gap: 9, backgroundColor: C.cream }}>
              <View style={s.between}>
                <Tap
                  style={[s.row, { minHeight: 44 }]}
                  accessibilityLabel="全选当前列表"
                  onPress={() => set(chosen.length === ids.length ? [] : ids)}
                >
                  <Tick value={chosen.length > 0 && chosen.length === ids.length} />
                  <T style={s.bold}>全选 · 已选 {chosen.length}</T>
                </Tap>
                <IconBtn
                  icon={Trash2}
                  color={C.red}
                  label="删除选中"
                  onPress={() => (chosen.length ? remove() : toast('请先选词'))}
                />
              </View>
              <Btn
                label="选中词去擂台"
                disabled={!chosen.length}
                kind="paper"
                onPress={() => nav.push('Arena', { ids: chosen, songId })}
              />
              <Btn
                label="练习选中单词"
                disabled={!chosen.length}
                icon={CirclePlay}
                onPress={() => nav.push('Practice', { ids: chosen, songId })}
              />
            </Panel>
          ) : (
            <View style={s.between}>
              <T style={s.muted}>
                共 {items.length} 词 · {order}
              </T>
              {!!items.length && (
                <Btn
                  small
                  label="练习当前列表"
                  icon={CirclePlay}
                  onPress={() => nav.push('Practice', { ids, songId })}
                />
              )}
            </View>
          )}
          {order === 'A–Z' && (filtered.length > pageSize || !!initial) && (
            <View style={s.wrap}>
              {['全', ...new Set(filtered.map((w) => w.word[0]?.toUpperCase()))].map((char) => (
                <Tap
                  key={char}
                  onPress={() => {
                    turn(0);
                    letter(char === '全' || initial === char ? '' : char);
                  }}
                  style={[
                    s.center,
                    {
                      width: 34,
                      height: 36,
                      backgroundColor: (initial || '全') === char ? C.yellow : C.cream,
                      borderRadius: 6,
                    },
                  ]}
                >
                  <T style={s.mono}>{char}</T>
                </Tap>
              ))}
            </View>
          )}
          {items.length ? (
            <Panel style={{ paddingVertical: 3, gap: 0 }}>
              {visible.map((w, i) => (
                <Tap
                  key={w.id}
                  style={[
                    s.row,
                    {
                      paddingVertical: 15,
                      borderColor: C.line,
                      borderBottomWidth: i < visible.length - 1 ? 1 : 0,
                    },
                  ]}
                  accessibilityLabel={w.word}
                  onLongPress={() => {
                    setSelecting(true);
                    toggle(w.id);
                  }}
                  onPress={() => (selecting ? toggle(w.id) : nav.push('Word', { id: w.id }))}
                >
                  {selecting && <Tick value={chosen.includes(w.id)} />}
                  <View style={[s.flex, { gap: 5 }]}>
                    <View style={s.wrap}>
                      <T style={s.heading}>{w.word}</T>
                      <Pill text={w.level} bg={C.lilac} />
                    </View>
                    <T style={{ color: C.muted, lineHeight: 22 }} numberOfLines={2}>
                      {w.meaning}
                    </T>
                    {order === '按歌曲' && (
                      <T style={s.muted}>
                        {data.sources
                          .filter((x) => x.wordId === w.id)
                          .map((x) => x.songTitle)
                          .join(' · ')}
                      </T>
                    )}
                  </View>
                  {w.isMastered ? (
                    <Pill text="已掌握" bg={C.mint} color={C.green} />
                  ) : (
                    <T style={s.muted}>连对 {w.progress?.correctStreak || 0}/3</T>
                  )}
                  {!selecting && <ChevronRight size={18} color={C.ink} />}
                </Tap>
              ))}
            </Panel>
          ) : (
            <Empty
              title="没有匹配的单词"
              hint="换个关键词或筛选条件试试。"
              action={
                <Btn
                  label="重置筛选"
                  onPress={() => {
                    setQuery('');
                    setStatus('全部');
                    letter('');
                    turn(0);
                  }}
                />
              }
            />
          )}
          {items.length > pageSize && (
            <View style={s.between}>
              <Btn
                label="上一页"
                small
                disabled={current === 0}
                onPress={() => {
                  turn(current - 1);
                  scroll.current?.scrollTo({ y: 0 });
                }}
              />
              <T>
                {current + 1} / {Math.ceil(items.length / pageSize)}
              </T>
              <Btn
                label="下一页"
                small
                disabled={(current + 1) * pageSize >= items.length}
                onPress={() => {
                  turn(current + 1);
                  scroll.current?.scrollTo({ y: 0 });
                }}
              />
            </View>
          )}
        </>
      )}
    </Page>
  );
}

function EditBlank({ source }: { source: Source }) {
  const save = useAppStore((s) => s.updateLyricSpan);
  const { toast } = useFeedback();
  const [editing, edit] = useState(false);
  const [busy, lock] = useState(false);
  const { lyricSentence: line, replaceWord, lyricTranslated } = source;
  const saved = lyricSpan(line, replaceWord, lyricTranslated);
  const [value, change] = useState(saved || '');
  const span = editing ? lyricSpan(line, value, '') : saved;
  if (!line) return null;
  return (
    <>
      <View style={s.between}>
        <T style={[s.flex, s.muted]}>{span ? blankLyric(line, span) : '擂台未匹配到中文原词'}</T>
        <Link
          text={editing ? '取消' : '调整挖空'}
          onPress={() => {
            change(saved || '');
            edit(!editing);
          }}
        />
      </View>
      {editing && (
        <>
          <Field label="中文原词" value={value} onChangeText={change} editable={!busy} />
          <Btn
            small
            label="保存挖空"
            disabled={!span}
            busy={busy}
            onPress={async () => {
              if (!span) return;
              lock(true);
              try {
                await save(source.id, span);
                edit(false);
              } catch {
                toast('原词保存失败，请重试。');
              } finally {
                lock(false);
              }
            }}
          />
        </>
      )}
    </>
  );
}

export function WordScreen({ route, navigation: nav }: Props<'Word'>) {
  const { id } = route.params;
  const data = useAppStore();
  const word = data.words.find((w) => w.id === id);
  const { toast, confirm } = useFeedback();
  const sources = data.sources.filter((s) => s.wordId === id);
  const back = () => nav.goBack();
  if (!word)
    return (
      <Page title="单词详情" back={back}>
        <Notice text="单词已移除。" />
      </Page>
    );
  const remove = () =>
    confirm({
      title: '删除单词？',
      message: '将移除 ' + word.word + ' 的所有来源、进度及错题。',
      label: '删除',
      action: async () => {
        await data.deleteWords([id]);
        back();
      },
    });
  const progress = word.progress;
  return (
    <Page
      title="单词详情"
      active="Words"
      back={back}
      narrow
      right={<IconBtn label="删除单词" icon={Trash2} color={C.red} onPress={remove} />}
    >
      <Panel style={{ backgroundColor: C.cream }}>
        <View style={s.row}>
          <Pill bg={C.white} text={word.level} />
          <Pill text={word.isMastered ? '已掌握' : '学习中'} bg={word.isMastered ? C.mint : C.white} />
        </View>
        <View style={s.between}>
          <T selectable style={[s.title, s.flex, { fontSize: 35 }]}>
            {word.word}
          </T>
          <Say text={word.word} />
        </View>
        <T selectable style={{ fontSize: 17, lineHeight: 26 }}>
          {word.meaning}
        </T>
        <View style={s.wrap}>
          <Btn
            label="单词练习"
            icon={CirclePlay}
            onPress={() => nav.push('Practice', { mode: 'fill', ids: [word.id] })}
          />
          <Btn
            label={word.isMastered ? '重新学习' : '标为已掌握'}
            kind="paper"
            icon={word.isMastered ? RotateCcw : Check}
            onPress={async () => {
              try {
                await data.updateWord(id, {
                  isMastered: !word.isMastered,
                  ...(word.isMastered && progress
                    ? { progress: { ...progress, correctStreak: 0 } }
                    : {}),
                });
              } catch {
                toast('保存失败，请重试。');
              }
            }}
          />
        </View>
      </Panel>
      <Panel>
        <View style={s.between}>
          {[
            [progress?.totalAttempts, '答题次数'],
            [progress?.correctAttempts, '答对次数'],
            [progress?.correctStreak, '连续答对'],
          ].map(([n, l]) => (
            <View key={l} style={[s.center, s.flex]}>
              <T style={s.title}>{n || 0}</T>
              <T style={s.muted}>{l}</T>
            </View>
          ))}
        </View>
        <T style={s.muted}>
          连续答对 3 次自动掌握 ·{' '}
          {progress
            ? '最近练习于 ' + new Date(progress.lastPracticedAt).toLocaleDateString('zh-CN')
            : '还没有练习过'}
        </T>
      </Panel>
      {!!sources.length && (
        <Link text="去原词擂台" icon={CirclePlay} onPress={() => nav.push('Arena', { ids: [id] })} />
      )}
      {!!word.example && (
        <Panel>
          <Section title="例句" right={<Say text={word.example} />} />
          <T selectable style={{ fontSize: 18, lineHeight: 28 }}>
            {word.example}
          </T>
          <T style={s.muted}>{word.exampleZh}</T>
        </Panel>
      )}
      {!!sources.length && <Section title={'歌词出处 · ' + sources.length} />}
      {sources.map((x) => (
        <Panel key={x.id}>
          <View style={s.between}>
            <T style={[s.bold, s.flex]}>
              {x.songTitle} {x.artist}
            </T>
            {!!x.lyricSentenceEn && <Say text={x.lyricSentenceEn} />}
          </View>
          <T selectable style={{ fontSize: 17, lineHeight: 25 }}>
            {x.lyricSentenceEn}
          </T>
          <T selectable>{x.lyricSentence}</T>
          <EditBlank source={x} />
          {x.lyricTranslated !== word.meaning && <T style={s.muted}>{x.lyricTranslated}</T>}
        </Panel>
      ))}
    </Page>
  );
}
