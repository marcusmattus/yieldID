import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color, radius, space, touchMin } from '@/lib/theme';
import type { DataSource } from '@shared/rates';

export function Screen({ children, scroll = true, onRefresh }: { children: ReactNode; scroll?: boolean; onRefresh?: ReactNode }) {
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={s.scroll} refreshControl={onRefresh as never}>
          {children}
        </ScrollView>
      ) : (
        <View style={[s.scroll, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return <Text style={s.h1}>{children}</Text>;
}
export function H2({ children }: { children: ReactNode }) {
  return <Text style={s.h2}>{children}</Text>;
}
export function P({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.p, muted && { color: color.muted }, style]}>{children}</Text>;
}
export function Mono({ children, style, selectable }: { children: ReactNode; style?: StyleProp<TextStyle>; selectable?: boolean }) {
  return (
    <Text selectable={selectable} style={[s.mono, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, style, outlined }: { children: ReactNode; style?: StyleProp<ViewStyle>; outlined?: boolean }) {
  return <View style={[s.card, outlined && s.cardOutlined, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  busy,
  accessibilityHint,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  accessibilityHint?: string;
}) {
  const bg = kind === 'primary' ? color.ember : kind === 'danger' ? 'transparent' : color.surface;
  const fg = kind === 'primary' ? color.onEmber : kind === 'danger' ? color.danger : color.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!busy }}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, borderColor: kind === 'primary' ? color.ember : kind === 'danger' ? color.danger : color.borderStrong },
        (disabled || busy) && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Badge({ source }: { source: DataSource }) {
  const c = source === 'live' ? color.live : source === 'sample' ? color.sample : color.unverified;
  return (
    <View style={[s.badge, { borderColor: c }]} accessibilityLabel={`Data status ${source}`}>
      <Text style={[s.badgeText, { color: c }]}>{source.toUpperCase()}</Text>
    </View>
  );
}

/** Sample data always sits inside this outlined region with the badge, as on the web. */
export function SampleRegion({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <View style={s.sample}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], marginBottom: space[2] }}>
        <Badge source="sample" />
        <Text style={[s.p, { color: color.muted, flex: 1, fontSize: 12 }]}>{note ?? 'Illustrative figures. No live venue is connected yet.'}</Text>
      </View>
      {children}
    </View>
  );
}

export function Row({ label, value, mono, onPress }: { label: string; value?: ReactNode; mono?: boolean; onPress?: () => void }) {
  const body = (
    <View style={s.row}>
      <Text style={[s.p, { color: color.ink2, flex: 1 }]}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? <Text style={[mono ? s.mono : s.p, { color: color.ink }]}>{value}</Text> : value}
      {onPress ? <Text style={{ color: color.muted, marginLeft: space[2] }}>›</Text> : null}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function Notice({ kind = 'info', children }: { kind?: 'info' | 'danger' | 'warning'; children: ReactNode }) {
  const c = kind === 'danger' ? color.danger : kind === 'warning' ? color.amber : color.info;
  return (
    <View style={[s.notice, { borderLeftColor: c }]}>
      <Text style={[s.p, { fontSize: 13 }]}>{children}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  scroll: { padding: space[4], paddingBottom: space[10], gap: space[4] },
  h1: { color: color.ink, fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  h2: { color: color.ink, fontSize: 18, fontWeight: '600' },
  p: { color: color.ink2, fontSize: 15, lineHeight: 21 },
  mono: { color: color.ink, fontFamily: 'Menlo', fontSize: 13 },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space[4], gap: space[3], borderWidth: 1, borderColor: color.border },
  cardOutlined: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: color.borderStrong },
  btn: { minHeight: touchMin + 4, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[4], borderWidth: 1 },
  btnText: { fontSize: 16, fontWeight: '600' },
  badge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space[2], paddingVertical: 2 },
  badgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  sample: { borderWidth: 1, borderStyle: 'dashed', borderColor: color.sample, borderRadius: radius.lg, padding: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: touchMin, gap: space[2] },
  notice: { borderLeftWidth: 3, paddingLeft: space[3], paddingVertical: space[2], backgroundColor: color.sunken, borderRadius: radius.sm },
});
