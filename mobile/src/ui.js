import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { C, GRAD, R, T } from './theme';

export function Screen({ children, scroll = true, refreshing, onRefresh, pad = true, edges = ['top'] }) {
  const inner = (
    <View style={[{ gap: 16, paddingBottom: 32 }, pad && { paddingHorizontal: 20 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingTop: 8 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl tintColor={C.accent} refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
        >
          {inner}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingTop: 8 }, pad && { paddingHorizontal: 20 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export const Card = ({ children, style, accent }) => (
  <View style={[s.card, accent && { backgroundColor: 'rgba(255,106,0,0.08)', borderColor: C.accentDim }, style]}>{children}</View>
);

export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, small, style }) {
  const h = small ? 42 : 54;
  const fg = kind === 'primary' ? C.onAccent : kind === 'danger' ? C.danger : kind === 'ghost' ? C.accent : C.text;
  const content = (
    <View style={[s.btnInner, { height: h }]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Feather name={icon} size={18} color={fg} />}
          <Text style={[T.titleS, { color: fg, fontSize: small ? 13 : 15 }]}>{title}</Text>
        </>
      )}
    </View>
  );
  const press = () => { Haptics.selectionAsync().catch(() => {}); onPress?.(); };
  return (
    <Pressable onPress={press} disabled={disabled || loading} style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.85 : 1, borderRadius: h / 2, overflow: 'hidden' }, style]}>
      {kind === 'primary' ? (
        <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>{content}</LinearGradient>
      ) : (
        <View style={kind === 'secondary' ? s.btnSecondary : kind === 'danger' ? { backgroundColor: 'rgba(239,68,68,0.14)' } : null}>{content}</View>
      )}
    </Pressable>
  );
}

export const IconButton = ({ icon, onPress, size = 40, dot, color = C.text, bg = C.surface }) => (
  <Pressable onPress={onPress} hitSlop={8} style={[s.iconBtn, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
    <Feather name={icon} size={size * 0.48} color={color} />
    {dot && <View style={s.dot} />}
  </Pressable>
);

export const Chip = ({ label, on, onPress, icon }) => (
  <Pressable onPress={onPress} style={[s.chip, on && { backgroundColor: C.accent, borderColor: C.accent }]}>
    {icon && <Feather name={icon} size={14} color={on ? C.onAccent : C.text2} />}
    <Text style={[T.label, on && { color: C.onAccent }]}>{label}</Text>
  </Pressable>
);

export const Pill = ({ label, color = C.success, icon }) => (
  <View style={[s.pill, { backgroundColor: color + '29' }]}>
    {icon && <Feather name={icon} size={12} color={color} />}
    <Text style={{ fontSize: 11, fontWeight: '600', color }}>{label}</Text>
  </View>
);

export const Bar = ({ value, color = C.accent, height = 6, track = C.surface3 }) => (
  <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
    <View style={{ width: `${Math.max(0, Math.min(1, value || 0)) * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
  </View>
);

// Progress ring. `segments` lets you draw a macro split: [[0.22, color], ...]
export function Ring({ size = 120, stroke = 10, value = 0, color = C.accent, segments, children, track = C.surface3 }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const segs = segments || [[Math.min(1, Math.max(0, value)), color]];
  let offset = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {segs.map(([v, col], i) => {
          const len = circ * Math.max(0, v);
          const el = (
            <Circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={col} strokeWidth={stroke} fill="none"
              strokeDasharray={`${len} ${circ}`} strokeDashoffset={-offset} strokeLinecap={segments ? 'butt' : 'round'}
              transform={`rotate(-90 ${size / 2} ${size / 2})`} />
          );
          offset += len;
          return el;
        })}
      </Svg>
      {children}
    </View>
  );
}

export const Stat = ({ icon, label, value, unit, sub, color = C.accent, progress, style }) => (
  <Card style={[{ flex: 1, padding: 14, gap: 8 }, style]}>
    <View style={s.row}><Feather name={icon} size={16} color={color} /><Text style={T.caption}>{label}</Text></View>
    <View style={[s.row, { alignItems: 'baseline', gap: 4 }]}>
      <Text style={T.numM}>{value}</Text>{unit ? <Text style={T.bodyS}>{unit}</Text> : null}
    </View>
    {sub ? <Text style={T.caption}>{sub}</Text> : null}
    {progress != null && <Bar value={progress} color={color} height={4} />}
  </Card>
);

export function Field({ label, error, help, right, ...props }) {
  return (
    <View style={{ gap: 6 }}>
      {label && <Text style={T.label}>{label}</Text>}
      <View style={[s.field, props.multiline && { height: undefined, minHeight: 120, alignItems: 'flex-start', paddingVertical: 12 }, error && { borderColor: C.danger }]}>
        <TextInput placeholderTextColor={C.text3} {...props}
          style={[T.body, { color: C.text, flex: 1, paddingVertical: 0 }, props.multiline && { minHeight: 96, textAlignVertical: 'top', outlineStyle: 'none' }, props.style]} />
        {right}
      </View>
      {(error || help) && <Text style={[T.caption, error && { color: C.danger }]}>{error || help}</Text>}
    </View>
  );
}

export function Segmented({ items, value, onChange }) {
  return (
    <View style={s.seg}>
      {items.map((it) => {
        const v = it.value ?? it; const l = it.label ?? it;
        const on = v === value;
        return (
          <Pressable key={String(v)} onPress={() => onChange(v)} style={[s.segItem, on && { backgroundColor: C.surface3 }]}>
            <Text style={[T.label, { color: on ? C.text : C.text3 }]}>{l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const SectionHeader = ({ title, action, onAction }) => (
  <View style={[s.row, { justifyContent: 'space-between' }]}>
    <Text style={T.titleM}>{title}</Text>
    {action && <Text onPress={onAction} style={[T.label, { color: C.accent }]}>{action}</Text>}
  </View>
);

export const Tile = ({ icon, color = C.accent, size = 40 }) => (
  <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: color + '26', alignItems: 'center', justifyContent: 'center' }}>
    <Feather name={icon} size={size * 0.5} color={color} />
  </View>
);

export const ErrorText = ({ children }) => children ? (
  <View style={[s.row, { padding: 12, borderRadius: 12, backgroundColor: 'rgba(239,68,68,0.12)' }]}>
    <Feather name="alert-circle" size={16} color={C.danger} />
    <Text style={[T.bodyS, { color: C.danger, flex: 1 }]}>{children}</Text>
  </View>
) : null;

export const Loading = () => (
  <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
    <ActivityIndicator color={C.accent} size="large" />
  </View>
);

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: R.card, padding: 16, gap: 12 },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 22 },
  btnSecondary: { backgroundColor: C.surface2, borderColor: C.borderStrong, borderWidth: 1, borderRadius: 27 },
  iconBtn: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  dot: { position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 10, borderRadius: 12, alignSelf: 'flex-start' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, paddingHorizontal: 16, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  seg: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  segItem: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

export const Logo = ({ size = 22 }) => (
  <View style={s.row}>
    <Feather name="activity" size={size} color={C.accent} />
    <Text style={[T.displayM, { fontSize: size }]}>Fit<Text style={{ color: C.accent }}>GPT</Text></Text>
  </View>
);
