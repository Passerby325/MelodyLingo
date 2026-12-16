import React, { ReactNode, RefObject } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  BookOpen,
  CirclePlay,
  Disc3,
  Home,
  ListRestart,
  Plus,
  Settings,
  LucideIcon,
  HardDrive,
} from './icons';
import { art, C } from '../constants';
import { Main, useNav } from '../navigation/types';
import { useAppStore } from '../store';
import { Btn, IconBtn, useLayout, s, T, Tap } from './kit';

const tabs: [Main, string, string, LucideIcon][] = [
  ['Home', '学习首页', '首页', Home],
  ['Library', '我的曲库', '曲库', Disc3],
  ['Practice', '练习室', '练习', CirclePlay],
  ['Words', '单词本', '词本', BookOpen],
  ['Review', '错题本', '错题', ListRestart],
];

function Brand({ small = false }) {
  const { tiny } = useLayout();
  const size = small ? (tiny ? 29 : 32) : 38;
  return (
    <View style={[s.row, { gap: small ? 7 : 10 }]}>
      <Image
        source={art.face}
        style={{ height: size, width: size, borderRadius: 10, borderWidth: 1.7, borderColor: C.ink }}
      />
      <T style={{ fontWeight: '900', fontSize: small ? (tiny ? 16 : 19) : 21, letterSpacing: -0.8 }}>
        MelodyLingo
      </T>
    </View>
  );
}
function Nav({ active }: { active: Main }) {
  const nav = useNav();
  const { desktop, side } = useLayout();
  const mistakes = useAppStore((state) => state.wrongAnswers.length);
  const items = desktop
    ? [...tabs, ['Settings', '设置', '设置', Settings] as (typeof tabs)[number]]
    : tabs;
  return (
    <View
      style={
        desktop
          ? {
              width: side,
              backgroundColor: C.white,
              paddingHorizontal: 17,
              paddingVertical: 30,
              borderRightColor: C.ink,
              borderRightWidth: 1.6,
              gap: 8,
            }
          : [
              s.row,
              {
                backgroundColor: C.white,
                borderTopWidth: 1.5,
                borderColor: C.ink,
                paddingVertical: 6,
                gap: 0,
              },
            ]
      }
    >
      {desktop && (
        <View style={{ alignItems: 'center', marginBottom: 35 }}>
          <Brand />
        </View>
      )}
      {items.map(([name, long, short, Icon]) => {
        const selected = active === name;
        const bottom = desktop && name === 'Settings';
        return (
          <Tap
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={desktop ? long : short}
            accessibilityState={{ selected }}
            onPress={() => nav.reset({ index: 0, routes: [{ name }] })}
            style={
              desktop
                ? [
                    s.row,
                    {
                      minHeight: 50,
                      borderRadius: 12,
                      gap: 14,
                      paddingHorizontal: 16,
                      marginTop: bottom ? 'auto' : 0,
                      backgroundColor: selected ? C.yellow : 'transparent',
                      borderColor: selected ? C.ink : 'transparent',
                      borderWidth: 1.7,
                      borderBottomWidth: 3,
                    },
                  ]
                : [s.center, s.flex, { gap: 2, minHeight: 54 }]
            }
          >
            <View
              style={[
                s.center,
                !desktop && {
                  backgroundColor: selected ? C.yellow : undefined,
                  borderRadius: 10,
                  width: 46,
                  height: 30,
                  borderWidth: 1.5,
                  borderColor: selected ? C.ink : 'transparent',
                },
              ]}
            >
              <Icon
                size={desktop ? 21 : 20}
                strokeWidth={selected ? 2.5 : 2}
                color={selected ? C.ink : '#595760'}
              />
              {!desktop && name === 'Review' && !!mistakes && (
                <View
                  style={{
                    position: 'absolute',
                    right: 1,
                    top: 0,
                    width: 8,
                    height: 8,
                    borderRadius: 5,
                    backgroundColor: '#ED6050',
                  }}
                />
              )}
            </View>
            <T
              style={{
                fontWeight: selected ? '800' : '600',
                fontSize: desktop ? 16 : 12,
                color: selected ? C.ink : '#53515B',
              }}
            >
              {desktop ? long : short}
            </T>
            {desktop && name === 'Review' && !!mistakes && (
              <View
                style={{
                  marginLeft: 'auto',
                  borderRadius: 9,
                  paddingHorizontal: 7,
                  paddingVertical: 3,
                  backgroundColor: C.blush,
                }}
              >
                <T style={{ fontSize: 12, color: C.red, fontWeight: 'bold' }}>{mistakes}</T>
              </View>
            )}
          </Tap>
        );
      })}
      {desktop && (
        <View
          style={[
            s.row,
            { borderTopWidth: 1, borderColor: C.line, paddingTop: 20, paddingLeft: 12, gap: 7 },
          ]}
        >
          <HardDrive size={15} color={C.muted} />
          <T style={s.muted}>本地存储 · v2.0</T>
        </View>
      )}
    </View>
  );
}

export function Page({
  title,
  active,
  back,
  children,
  right,
  narrow = false,
  scrollRef,
  focus = false,
}: {
  title: string;
  active?: Main;
  back?: () => void;
  children: ReactNode;
  right?: ReactNode;
  narrow?: boolean;
  scrollRef?: RefObject<ScrollView | null>;
  focus?: boolean;
}) {
  const nav = useNav();
  const { desktop, compact, gutter } = useLayout();
  const root = !!active && !back && active !== 'Settings';
  const sidebar = desktop && !focus;
  return (
    <SafeAreaView style={[s.flex, { backgroundColor: root && !desktop ? C.white : C.paper }]}>
      <KeyboardAvoidingView
        style={[s.flex, { flexDirection: 'row', backgroundColor: C.paper }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {sidebar && <Nav active={active || 'Home'} />}
        <View style={s.flex}>
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: gutter,
              alignItems: 'center',
              paddingTop: desktop ? 28 : 13,
              paddingBottom: 36,
            }}
          >
            <View style={{ width: '100%', maxWidth: narrow ? 790 : 1152, gap: compact ? 18 : 24 }}>
              <View style={[s.between, { minHeight: compact ? 42 : 48, gap: 6 }]}>
                <View style={[s.row, s.flex, { gap: 6 }]}>
                  {!!back && <IconBtn icon={ArrowLeft} label="返回" onPress={back} bg={C.white} />}
                  {root && active === 'Home' && !desktop ? (
                    <Brand small />
                  ) : (
                    <T
                      accessibilityRole="header"
                      numberOfLines={1}
                      style={[s.title, { flexShrink: 1, fontSize: compact ? 22 : 28 }]}
                    >
                      {title}
                    </T>
                  )}
                </View>
                {right}
                {root && !desktop && active !== 'Home' && (
                  <IconBtn icon={Settings} label="设置" onPress={() => nav.push('Settings')} />
                )}
              </View>
              {children}
            </View>
          </ScrollView>
          {!desktop && root && <Nav active={active} />}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function AddSong({ secondary = false }: { secondary?: boolean }) {
  const nav = useNav();
  const { desktop, tiny } = useLayout();
  if (secondary)
    return (
      <Tap
        style={[s.row, { minHeight: 44, gap: 4, paddingHorizontal: 6 }]}
        accessibilityLabel="导入歌曲"
        onPress={() => nav.push('Import')}
      >
        <Plus size={19} color={C.ink} />
        <T style={{ fontWeight: '700', fontSize: 15 }}>{tiny ? '导入' : '导入歌曲'}</T>
      </Tap>
    );
  return (
    <Btn
      icon={Plus}
      small={!desktop}
      label={tiny ? '导入' : '导入歌曲'}
      accessibilityLabel="导入歌曲"
      onPress={() => nav.push('Import')}
    />
  );
}
