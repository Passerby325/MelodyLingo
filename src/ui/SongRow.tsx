import React from 'react';
import { View } from 'react-native';
import { ChevronRight } from './icons';
import { C } from '../constants';
import { Song } from '../types';
import { catalog } from '../domain/catalog';
import { useNav } from '../navigation/types';
import { Cover, Pill, s, T, Tap, Tick } from './kit';

export function SongRow({
  song,
  count,
  selected,
  onPress,
  last = false,
  preview = false,
}: {
  song: Song;
  count: number;
  selected?: boolean;
  onPress?: () => void;
  last?: boolean;
  preview?: boolean;
}) {
  const nav = useNav();
  const track = catalog.find((t) => t.song.id === song.id);
  return (
    <Tap
      style={[
        s.row,
        { gap: 14, paddingVertical: 13, borderBottomWidth: last ? 0 : 1, borderColor: C.line },
      ]}
      accessibilityLabel={song.title}
      onPress={onPress || (() => nav.push('Song', { id: song.id }))}
    >
      <Cover song={song} size={50} />
      <View style={[s.flex, { gap: 4 }]}>
        <T style={{ fontSize: 16, fontWeight: '800' }} numberOfLines={1}>
          {song.title}
        </T>
        <T style={s.muted} numberOfLines={1}>
          {track?.english || song.artist || new Date(song.createdAt).toLocaleDateString('zh-CN')}
        </T>
      </View>
      {preview && <Pill text="示例" bg={C.cream} />}
      <T style={s.muted}>{count} 词</T>
      {selected === undefined ? <ChevronRight size={19} color={C.ink} /> : <Tick value={selected} />}
    </Tap>
  );
}
