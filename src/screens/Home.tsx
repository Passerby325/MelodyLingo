import React from 'react';
import { Image, View } from 'react-native';
import {
  AudioLines, BookOpen, CalendarDays, ChevronRight, CirclePlay, Play, Plus,
  Settings, SlidersHorizontal, Check,
} from '../ui/icons';
import { art, C } from '../constants';
import { Props } from '../navigation/types';
import { useAppStore } from '../store';
import { catalog, latest, sampleFor, wordsFor } from '../domain/catalog';
import { currentStreak, dayKey } from '../domain/activity';
import { modes } from '../domain/session';
import { prepareArena } from '../domain/arena';
import { useLayout, s, T, Tap, Link, Section, Panel } from '../ui/kit';
import { Page } from '../ui/Page';
import { SongRow } from '../ui/SongRow';

function Progress() {
  const { settings, stats, wrongAnswers } = useAppStore();
  const goal = settings.dailyGoal || 10;
  const day = dayKey();
  const done = stats.daily?.[day] || 0;
  const weekStart = day - ((new Date().getDay() + 6) % 7);
  const { compact } = useLayout();
  return (
    <Panel style={{ padding: compact ? 17 : 22, gap: 16 }}>
      <View style={s.between}>
        <View style={s.row}>
          <CalendarDays color={C.ink} size={19} />
          <T style={s.bold}>今日目标</T>
        </View>
        <T style={[s.mono, { fontSize: 16 }]}>
          {done} / {goal} 题
        </T>
      </View>
      <View
        style={{
          borderWidth: 1.6,
          borderColor: C.ink,
          borderRadius: 6,
          backgroundColor: C.light,
          height: 14,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            backgroundColor: '#7ECC9E',
            height: '100%',
            width: (Math.min(1, done / goal) * 100 + '%') as `${number}%`,
          }}
        />
      </View>
      <View style={s.between}>
        {['一', '二', '三', '四', '五', '六', '日'].map((d, i) => {
          const n = stats.daily?.[weekStart + i] || 0;
          const today = weekStart + i === day;
          return (
            <View key={d} style={{ alignItems: 'center', gap: 8 }}>
              <T style={[s.muted, today && { color: C.ink, fontWeight: '800' }]}>{d}</T>
              <View
                style={[
                  s.center,
                  {
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    borderWidth: today ? 1.7 : 1,
                    borderColor: today ? C.ink : C.line,
                    backgroundColor: n >= goal ? C.mint : today ? C.yellow : n ? C.cream : C.light,
                  },
                ]}
              >
                {n >= goal ? (
                  <Check size={15} color={C.green} />
                ) : (
                  <T style={[s.mono, { fontSize: 13 }]}>{n || '·'}</T>
                )}
              </View>
            </View>
          );
        })}
      </View>
      <View style={s.line} />
      <View style={s.between}>
        {[
          [stats.totalWords, '总词汇'],
          [stats.masteredWords, '已掌握'],
          [wrongAnswers.length, '待复习'],
        ].map(([n, label]) => (
          <View key={label} style={[s.center, s.flex, { gap: 2 }]}>
            <T style={[s.mono, { fontSize: 22 }]}>{n}</T>
            <T style={s.muted}>{label}</T>
          </View>
        ))}
      </View>
    </Panel>
  );
}

export function Home({ navigation: nav }: Props<'Home'>) {
  const state = useAppStore();
  const { compact, desktop, content, tiny } = useLayout();
  const recent = latest(state.songs).slice(0, 3);
  const last = state.songs.find((s) => s.id === state.stats.lastSongId);
  const newest = recent[0];
  const resume = last && (state.stats.lastPracticeDate || 0) >= (newest?.createdAt || 0) ? last : newest;
  const sample = catalog
    .map((t) => sampleFor(t.song.id, state.blacklist))
    .find((t) => t?.vocabulary.length);
  const feature = resume || sample?.song || catalog[0].song;
  const pool = wordsFor(state, [feature.id]);
  const remaining = pool.filter((w) => !w.isMastered);
  const round = remaining.length ? remaining : pool;
  const cta = resume ? (pool.length ? '继续练习' : '查看歌词') : sample ? '开始试学' : '导入歌曲';
  const streak = currentStreak(state.stats);
  const heroWidth = content;
  const big = heroWidth >= 660;
  const target = () => {
    if (!resume)
      return sample ? nav.push('Lesson', { id: feature.id, intro: true }) : nav.push('Import');
    if (!pool.length) return nav.push('Song', { id: feature.id });
    const arena = prepareArena(state, round, [feature.id], state.blacklist);
    if (!arena.words.length) return nav.push('Arena', { songId: feature.id });
    const questions = arena.build(arena.canChoose ? '4choice' : 'fill', 5);
    nav.push('Session', { questions, ai: false, fresh: false });
  };
  const height = big
    ? Math.max(240, Math.round(heroWidth * 0.288))
    : Math.min(286, Math.max(201, Math.round(heroWidth * 0.635)));
  return (
    <Page
      title="学习首页"
      active="Home"
      right={
        desktop && streak > 0 && (
          <View style={[s.row, { gap: 4 }]}>
            <Image source={art.fire} style={{ height: 31, width: 31, marginTop: 6 }} />
            <T style={s.bold}>连续学习 {streak} 天</T>
          </View>
        )
      }
    >
      <View
        style={[
          s.panel,
          { overflow: 'hidden', height, backgroundColor: C.sky, borderWidth: 2, borderRadius: 20 },
        ]}
      >
        <Image
          source={big ? art.scene : art.phone}
          resizeMode="stretch"
          style={{ width: '100%', height: '100%', position: 'absolute' }}
        />
        <View
          style={{
            position: 'absolute',
            top: big ? '10%' : '9%',
            left: big ? '4.4%' : '5.5%',
            maxWidth: big ? '42%' : '56%',
            alignItems: 'flex-start',
          }}
        >
          <View
            style={[
              s.row,
              {
                gap: 6,
                backgroundColor: C.white,
                borderWidth: 1.5,
                borderRadius: 20,
                borderColor: C.ink,
                paddingHorizontal: 11,
                paddingVertical: 4,
              },
            ]}
          >
            <AudioLines color={C.ink} size={big ? 17 : 14} strokeWidth={2.4} />
            <T style={{ fontSize: big ? 13 : 12, fontWeight: '800' }}>
              {resume ? '最近学习' : '第一课'}
            </T>
          </View>
          <T
            numberOfLines={1}
            style={{
              fontSize: big ? Math.min(47, heroWidth * 0.05) : tiny ? 21 : 26,
              fontWeight: '900',
              marginTop: big ? 11 : 8,
              letterSpacing: 0.2,
            }}
          >
            {resume ? feature.title : '跟歌词学英语'}
          </T>
          <T
            numberOfLines={1}
            style={{
              fontSize: big ? 17 : 13,
              color: '#234650',
              fontWeight: '600',
              marginTop: big ? 6 : 3,
            }}
          >
            {resume
              ? '已掌握 ' + (pool.length - remaining.length) + ' / ' + pool.length + ' 词'
              : sample
                ? feature.title + ' · 先学 ' + Math.min(3, sample.vocabulary.length) + ' 句'
                : '从你喜欢的歌开始'}
          </T>
        </View>
        <Tap
          accessibilityLabel={cta}
          onPress={target}
          style={[
            s.row,
            s.center,
            {
              position: 'absolute',
              left: big ? '4.4%' : '5.5%',
              bottom: '16%',
              backgroundColor: C.ink,
              borderWidth: 1.8,
              borderRadius: 12,
              minHeight: big ? 54 : 47,
              paddingHorizontal: big ? 30 : tiny ? 14 : 20,
              gap: 8,
              borderColor: C.ink,
            },
          ]}
        >
          <Play color={C.yellow} fill={C.yellow} size={big ? 17 : 15} />
          <T style={{ fontSize: big ? 18 : 16, color: C.white, fontWeight: '800' }}>{cta}</T>
        </Tap>
      </View>
      <View style={[s.row, s.panel, { gap: 0, paddingVertical: 7, borderColor: C.darkLine }]}>
        {([
          ['导入歌曲', '导入', Plus, () => nav.push('Import')],
          ['原词擂台', '擂台', CirclePlay, () => nav.push('Arena')],
          ['单词库', '词库', BookOpen, () => nav.push('Words')],
          ['设置', '设置', Settings, () => nav.push('Settings')],
        ] as const).map(([label, short, Icon, go], i) => (
          <Tap
            key={label}
            accessibilityLabel={label}
            onPress={go}
            style={[
              s.flex, s.center,
              {
                flexDirection: compact ? 'column' : 'row',
                minHeight: compact ? 50 : 44,
                gap: compact ? 4 : 10,
                borderLeftWidth: i ? 1 : 0,
                borderColor: C.line,
              },
            ]}
          >
            <Icon color={C.ink} size={20} />
            <T style={[s.bold, { fontSize: compact ? 14 : 16 }]}>{tiny ? short : label}</T>
          </Tap>
        ))}
      </View>
      <View style={{ gap: 12 }}>
        <Section
          title="快速练习"
          right={
            <Link
              text="自定义练习"
              icon={SlidersHorizontal}
              onPress={() => nav.push('Practice', { customize: true })}
            />
          }
        />
        <View style={[s.row, { gap: compact ? 9 : 18 }]}>
          {modes.map((m, i) => (
            <Tap
              key={m.key}
              accessibilityLabel={m.name}
              onPress={() => m.key === 'translate'
                ? nav.push('Practice', { mode: m.key })
                : nav.push('Arena', { mode: m.key })
              }
              style={[
                s.flex,
                s.panel,
                s.center,
                {
                  backgroundColor: [C.peach, C.mint, C.lilac][i],
                  borderBottomWidth: 2.5,
                  flexDirection: compact ? 'column' : 'row',
                  paddingHorizontal: compact ? 3 : content < 830 ? 13 : 22,
                  paddingVertical: compact ? 11 : 17,
                  gap: compact ? 7 : content < 830 ? 10 : 18,
                  borderRadius: 15,
                },
              ]}
            >
              <Image
                source={art[m.key]}
                style={{
                  width: compact ? 35 : content < 830 ? 40 : 49,
                  height: compact ? 35 : content < 830 ? 40 : 49,
                }}
              />
              <View style={!compact && [s.flex, { gap: 5 }]}>
                <T style={{ fontWeight: '800', fontSize: compact ? 15 : 18 }}>{m.name}</T>
                {!compact && <T style={[s.muted, { color: '#595563' }]}>{m.description}</T>}
              </View>
              {!compact && content >= 810 && <ChevronRight color={C.ink} size={20} />}
            </Tap>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: content < 735 ? 'column' : 'row', gap: compact ? 18 : 24 }}>
        <View style={[content >= 735 && { flex: 1.6 }, { gap: 12 }]}>
          <Section
            title={recent.length ? '最近添加' : '精选曲目'}
            right={<Link text="查看曲库" onPress={() => nav.push('Library')} />}
          />
          <Panel style={{ paddingVertical: 5, gap: 0 }}>
            {(recent.length ? recent : catalog.map((t) => t.song)).map((song, index, items) => (
              <SongRow
                key={song.id}
                song={song}
                count={
                  recent.length ? wordsFor(state, [song.id]).length : catalog[index].vocabulary.length
                }
                last={index === items.length - 1}
              />
            ))}
          </Panel>
        </View>
        <View style={[content >= 735 && { flex: 1, minWidth: 315 }, { gap: 12 }]}>
          <Section
            title="学习进度"
            right={
              !desktop && streak > 0 ? (
                <T style={s.muted}>连续学习 {streak} 天</T>
              ) : (
                <View style={{ height: 40 }} />
              )
            }
          />
          <Progress />
        </View>
      </View>
    </Page>
  );
}
