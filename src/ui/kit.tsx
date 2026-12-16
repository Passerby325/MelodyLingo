import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Check, Search, Volume2, X, LucideIcon, ChevronRight, CircleAlert, ArrowRight } from './icons';
import * as Speech from 'expo-speech';
import { C, art } from '../constants';
import type { Song } from '../types';
import { useNav } from '../navigation/types';

export const useLayout = () => {
  const { width } = useWindowDimensions();
  const desktop = width >= 940;
  const side = desktop ? (width >= 1230 ? 222 : 195) : 0;
  const gutter = width < 380 ? 14 : width < 620 ? 18 : width < 1150 ? 28 : 44;
  const content = Math.min(width - side - 2 * gutter, 1152);
  return { desktop, side, gutter, width, content, compact: content < 640, tiny: width < 375 };
};
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  wrap: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  panel: { backgroundColor: C.white, borderWidth: 1.5, borderColor: C.ink, borderRadius: 17 },
  flex: { flex: 1, minWidth: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  group: { gap: 14 },
  line: { height: 1, backgroundColor: C.line },
  heading: { fontSize: 20, fontWeight: '800', color: C.ink, letterSpacing: -0.35 },
  title: { fontSize: 26, fontWeight: '900', color: C.ink, letterSpacing: -0.6 },
  bold: { fontWeight: '700' },
  muted: { color: C.muted, fontSize: 13, lineHeight: 20 },
  mono: {
    fontFamily: Platform.select({ android: 'monospace', ios: 'Menlo', default: 'Consolas, monospace' }),
    fontWeight: 'bold',
  },
});
export function T({ style, ...props }: TextProps) {
  return <Text style={[{ fontSize: 15, color: C.ink }, style]} {...props} />;
}

export function Tap({
  style,
  disabled,
  children,
  ...props
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={({ pressed }) => [
        style,
        disabled
          ? { opacity: 0.47 }
          : pressed
            ? { opacity: 0.8, transform: [{ translateY: 2 }] }
            : hover && { opacity: 0.84 },
      ]}
      {...props}
    >
      {children}
    </Pressable>
  );
}
type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  kind?: 'main' | 'paper' | 'dark' | 'danger' | 'soft';
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};
export function Btn({
  label,
  onPress,
  icon: Icon,
  kind = 'main',
  busy,
  disabled,
  small,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const bg = { main: C.yellow, paper: C.white, dark: C.ink, danger: C.blush, soft: C.light }[kind];
  const color = kind === 'dark' ? C.white : kind === 'danger' ? C.red : C.ink;
  return (
    <Tap
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={accessibilityLabel || label}
      style={[
        s.row,
        s.center,
        {
          minHeight: small ? 38 : 48,
          paddingHorizontal: small ? 13 : 19,
          paddingVertical: 8,
          gap: 7,
          backgroundColor: bg,
          borderColor: kind === 'soft' ? C.line : C.ink,
          borderWidth: kind === 'soft' ? 1 : 1.7,
          borderBottomWidth: kind === 'soft' ? 1 : small ? 3 : 4,
          borderRadius: small ? 11 : 13,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color} size="small" />
      ) : Icon ? (
        <Icon color={color} size={small ? 17 : 19} strokeWidth={2.4} />
      ) : null}
      <T
        style={{
          color,
          fontWeight: '800',
          fontSize: small ? 14 : 15,
          flexShrink: 1,
          textAlign: 'center',
        }}
      >
        {label}
      </T>
    </Tap>
  );
}
export function IconBtn({
  icon: Icon,
  label,
  onPress,
  color = C.ink,
  bg,
  sz = 20,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  color?: string;
  bg?: string;
  sz?: number;
}) {
  return (
    <Tap
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={3}
      style={[s.center, { width: 44, height: 44, borderRadius: 12, backgroundColor: bg }]}
    >
      <Icon size={sz} color={color} strokeWidth={2.1} />
    </Tap>
  );
}

export function Link({
  text,
  onPress,
  icon: Icon = ChevronRight,
  color = C.muted,
}: {
  text: string;
  onPress: () => void;
  icon?: LucideIcon;
  color?: string;
}) {
  return (
    <Tap accessibilityLabel={text} onPress={onPress} style={[s.row, { gap: 4, minHeight: 40 }]}>
      <T style={{ fontSize: 14, color, fontWeight: '600' }}>{text}</T>
      <Icon color={color} size={16} />
    </Tap>
  );
}
export function Section({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={[s.between, { minHeight: 33 }]}>
      <T accessibilityRole="header" style={[s.heading, { flexShrink: 1 }]}>
        {title}
      </T>
      {right}
    </View>
  );
}
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { compact } = useLayout();
  return <View style={[s.panel, { padding: compact ? 16 : 22, gap: 15 }, style]}>{children}</View>;
}
export function Pill({
  text,
  bg = C.light,
  color = C.ink,
}: {
  text: string;
  bg?: string;
  color?: string;
}) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 4 }}>
      <T style={{ fontSize: 12, fontWeight: '700', color }}>{text}</T>
    </View>
  );
}
export function Chip({
  label,
  active,
  onPress,
  disabled,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[
        s.center,
        {
          borderWidth: 1.3,
          borderRadius: 11,
          paddingHorizontal: 14,
          minHeight: 39,
          paddingVertical: 7,
          backgroundColor: active ? C.ink : C.white,
          borderColor: active ? C.ink : C.darkLine,
          maxWidth: '100%',
        },
      ]}
    >
      <T style={{ fontWeight: '600', fontSize: 14, color: active ? C.white : C.ink }}>{label}</T>
    </Tap>
  );
}
export function Choices<TValue extends string>({
  items,
  value,
  set,
}: {
  items: readonly TValue[];
  value: TValue;
  set: (item: TValue) => void;
}) {
  return (
    <View style={s.wrap}>
      {items.map((i) => (
        <Chip key={i} label={i} active={i === value} onPress={() => set(i)} />
      ))}
    </View>
  );
}
export function Field({
  label,
  style,
  multiline,
  boxStyle,
  ...props
}: TextInputProps & { label?: string; boxStyle?: StyleProp<ViewStyle> }) {
  const [focused, focus] = useState(false);
  return (
    <View style={[{ gap: 8 }, boxStyle]}>
      {label && <T style={s.bold}>{label}</T>}
      <TextInput
        accessibilityLabel={label || props.placeholder}
        placeholderTextColor="#817E80"
        autoCapitalize="none"
        multiline={multiline}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        style={[
          {
            minHeight: multiline ? 150 : 47,
            textAlignVertical: multiline ? 'top' : 'center',
            fontSize: 16,
            lineHeight: 24,
            backgroundColor: C.white,
            color: C.ink,
            borderRadius: 11,
            paddingHorizontal: 13,
            paddingVertical: 11,
            borderWidth: 1.5,
            borderColor: focused ? C.ink : C.darkLine,
          },
          style,
        ]}
        {...props}
      />
    </View>
  );
}
export function SearchBar({
  value,
  set,
  placeholder,
}: {
  value: string;
  set: (v: string) => void;
  placeholder: string;
}) {
  return (
    <View
      style={[
        s.row,
        {
          paddingLeft: 14,
          paddingRight: 4,
          backgroundColor: C.white,
          borderColor: C.darkLine,
          borderWidth: 1.3,
          borderRadius: 12,
        },
      ]}
    >
      <Search color={C.muted} size={19} />
      <TextInput
        placeholderTextColor={C.muted}
        autoCapitalize="none"
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        style={[s.flex, { minHeight: 46, fontSize: 16, color: C.ink }]}
      />
      {!!value && <IconBtn icon={X} label="清除搜索" onPress={() => set('')} />}
    </View>
  );
}
export function Notice({ text, bad = false }: { text: string; bad?: boolean }) {
  if (!text) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[s.row, { padding: 13, borderRadius: 11, backgroundColor: bad ? C.blush : C.cream }]}
    >
      <CircleAlert color={bad ? C.red : C.ink} size={18} />
      <T style={[s.flex, { fontSize: 14, lineHeight: 21, color: bad ? C.red : C.ink }]}>{text}</T>
    </View>
  );
}
export function Tick({ value }: { value: boolean }) {
  return (
    <View
      style={[
        s.center,
        {
          width: 23,
          height: 23,
          borderWidth: 1.6,
          borderColor: C.ink,
          borderRadius: 7,
          backgroundColor: value ? C.yellow : C.white,
        },
      ]}
    >
      {value && <Check size={17} color={C.ink} strokeWidth={3} />}
    </View>
  );
}
export function Cover({ song, size = 52 }: { song: Song; size?: number }) {
  const key = song.cover ?? [...song.title].reduce((a, c) => a + c.charCodeAt(0), 0) % art.covers.length;
  return (
    <Image
      source={art.covers[key] || art.covers[0]}
      style={{ height: size, width: size, borderRadius: 10, borderColor: C.ink, borderWidth: 1.4 }}
    />
  );
}
export function Empty({ title, hint, action }: { title: string; hint: string; action?: ReactNode }) {
  return (
    <Panel style={[s.center, { minHeight: 244, gap: 12 }]}>
      <Image source={art.cat} style={{ width: 68, height: 68 }} />
      <T style={s.heading}>{title}</T>
      <T style={[s.muted, { textAlign: 'center' }]}>{hint}</T>
      {action}
    </Panel>
  );
}
export function ImportBtn({ small = true }: { small?: boolean }) {
  const nav = useNav();
  return <Btn label="导入歌曲" small={small} icon={ArrowRight} onPress={() => nav.navigate('Import')} />;
}

type Confirmation = {
  title: string;
  message: string;
  label: string;
  action: () => void | Promise<void>;
};
type Feedback = { confirm: (c: Confirmation) => void; toast: (msg: string) => void };
const Context = createContext<Feedback>({ confirm: () => {}, toast: () => {} });
export const useFeedback = () => useContext(Context);
export function Messages({ children }: { children: ReactNode }) {
  const [dialog, confirm] = useState<Confirmation>();
  const [message, set] = useState('');
  const [busy, lock] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function toast(msg: string) {
    clearTimeout(timer.current);
    set(msg);
    timer.current = setTimeout(() => set(''), 3000);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  const close = () => {
    if (!busy) confirm(undefined);
  };
  async function accept() {
    if (!dialog || busy) return;
    lock(true);
    try {
      await dialog.action();
    } catch {
      toast('操作未完成，请检查可用存储空间。');
    } finally {
      lock(false);
      confirm(undefined);
    }
  }
  return (
    <Context.Provider value={{ confirm, toast }}>
      {children}
      {!!message && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: 104,
            alignSelf: 'center',
            paddingHorizontal: 20,
            zIndex: 100,
          }}
        >
          <View style={{ backgroundColor: C.ink, padding: 15, borderRadius: 12 }}>
            <T accessibilityLiveRegion="polite" style={{ color: C.white, fontSize: 14 }}>
              {message}
            </T>
          </View>
        </View>
      )}
      <Modal
        visible={!!dialog}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={close}
      >
        <View style={[s.flex, s.center, { padding: 24, backgroundColor: '#1e1c2a77' }]}>
          <Panel style={{ maxWidth: 402, width: '100%', padding: 22 }}>
            <T style={s.heading}>{dialog?.title}</T>
            <T style={{ lineHeight: 24 }}>{dialog?.message}</T>
            <View style={[s.row, { justifyContent: 'flex-end', marginTop: 6 }]}>
              <Btn label="取消" kind="paper" onPress={close} />
              <Btn label={dialog?.label || '确认'} kind="danger" busy={busy} onPress={accept} />
            </View>
          </Panel>
        </View>
      </Modal>
    </Context.Provider>
  );
}
export function Say({ text }: { text: string }) {
  const { toast } = useFeedback();
  const [speaking, set] = useState(false);
  async function say() {
    const stop = () => set(false);
    const fail = () => {
      stop();
      toast('朗读不可用，请检查设备的英语语音包。');
    };
    try {
      await Speech.stop();
      if (speaking) return stop();
      set(true);
      Speech.speak(text, {
        language: 'en-US',
        rate: 0.85,
        onDone: stop,
        onStopped: stop,
        onError: fail,
      });
    } catch {
      fail();
    }
  }
  return (
    <IconBtn icon={Volume2} bg={speaking ? C.yellow : C.light} label={'朗读 ' + text} onPress={say} />
  );
}
