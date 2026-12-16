import React, { ReactNode, useState } from 'react';
import { View } from 'react-native';
import { C } from '../constants';
import { ChevronDown, ChevronUp, LucideIcon } from './icons';
import { s, T, Tap } from './kit';

// Keep the current choice visible while the controls are collapsed.
export function Fold({
  title,
  subtitle,
  icon: Icon,
  initial = false,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  initial?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initial);
  const Marker = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ gap: open ? 13 : 0 }}>
      <Tap
        style={[s.row, { minHeight: 50, gap: 12 }]}
        onPress={() => setOpen(!open)}
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
      >
        <Icon color={C.muted} size={20} />
        <View style={[s.flex, { gap: 4 }]}>
          <T style={{ fontWeight: '700', fontSize: 16 }}>{title}</T>
          {!!subtitle && (
            <T style={s.muted} numberOfLines={2}>
              {subtitle}
            </T>
          )}
        </View>
        <Marker size={19} color={C.muted} />
      </Tap>
      {open && <View style={s.group}>{children}</View>}
    </View>
  );
}
