import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { Txt } from './Txt';
import { palette, space } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

interface Props<T extends string> {
  /** dot: colore di un puntino prima dell'etichetta; icon: elemento al posto del puntino (es. stemma) */
  options: { value: T; label: string; dot?: string; icon?: ReactNode }[];
  /** null: nessuna tab selezionata (sottolineatura nascosta) */
  value: T | null;
  onChange: (v: T) => void;
  /** true: larghezza piena con tab uguali; false: scorrevole in orizzontale */
  stretch?: boolean;
  /** elemento fisso a destra, fuori dallo scorrimento (es. il pulsante della classifica) */
  trailing?: ReactNode;
  /** true: l'elemento a destra è la voce scelta e ha lui la sottolineatura gialla */
  trailingActive?: boolean;
}

/** Spessore della sottolineatura gialla della tab attiva e della linea base */
const UNDERLINE = 3;
const TRACK = 1;

/** Tab con sottolineatura gialla che scivola sotto la voce scelta, sopra una linea base continua */
export function SegmentedControl<T extends string>({ options, value, onChange, stretch, trailing, trailingActive }: Props<T>) {
  const { c } = useTheme();
  const [layouts, setLayouts] = useState<Record<string, { x: number; w: number }>>({});
  const x = useState(() => new Animated.Value(0))[0];
  const w = useState(() => new Animated.Value(0))[0];
  const scroll = useRef<ScrollViewInstance>(null);
  // tab sotto il mouse (web): il testo si scurisce come quello della tab attiva
  const [hover, setHover] = useState<T | null>(null);

  useEffect(() => {
    if (value == null) {
      w.setValue(0);
      return;
    }
    const l = layouts[value];
    if (!l) return;
    Animated.parallel([
      Animated.spring(x, { toValue: l.x, useNativeDriver: false, speed: 18, bounciness: 6 }),
      Animated.spring(w, { toValue: l.w, useNativeDriver: false, speed: 18, bounciness: 6 }),
    ]).start();
    if (!stretch) scroll.current?.scrollTo({ x: Math.max(0, l.x - 40), animated: true });
  }, [value, layouts, x, w, stretch]);

  const onItemLayout = (v: T) => (e: LayoutChangeEvent) => {
    const { x: lx, width } = e.nativeEvent.layout;
    setLayouts((p) => (p[v]?.x === lx && p[v]?.w === width ? p : { ...p, [v]: { x: lx, w: width } }));
  };

  const tabs = (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', flex: stretch ? 1 : undefined }}>
      {/* sottolineatura sul bordo inferiore: copre la linea base sotto la tab attiva */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 0, height: UNDERLINE, left: x, width: w, borderRadius: UNDERLINE / 2, backgroundColor: palette.gold, zIndex: 1 }} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onLayout={onItemLayout(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={o.label}
            onHoverIn={() => setHover(o.value)}
            onHoverOut={() => setHover((h) => (h === o.value ? null : h))}
            style={{ paddingHorizontal: space.md, paddingVertical: 10, flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center', flex: stretch ? 1 : undefined }}
          >
            {/* bordo sottile: i colori chiari (es. bianco) restano visibili */}
            {o.icon ?? (o.dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: o.dot, borderWidth: 1, borderColor: c.lineStrong }} /> : null)}
            <Txt w={active ? 700 : 600} size={14} numberOfLines={1} color={active || hover === o.value ? c.text : c.muted}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: space.sm }}>
      {/* linea base continua, sotto le tab e il pulsante a destra */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: TRACK, backgroundColor: c.lineStrong }} />
      {stretch ? (
        tabs
      ) : (
        <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 0 }}>
          {tabs}
        </ScrollView>
      )}
      {trailing ? (
        <View style={{ justifyContent: 'center', paddingVertical: 6, paddingHorizontal: space.xs }}>
          {trailing}
          {trailingActive ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: UNDERLINE, borderRadius: UNDERLINE / 2, backgroundColor: palette.gold }} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
