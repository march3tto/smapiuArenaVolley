/**
 * Decorazioni natalizie (25/12/2026 – 10/01/2027): neve che cade, lucine sotto la barra in alto, biglietto d'auguri in home.
 * Si accendono e spengono da sole con le date; per il rollback immediato basta NATALE_ATTIVO = false in src/lib/natale.ts.
 */
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { Snowflake } from 'lucide-react-native';
import { Card } from './Card';
import { Txt } from './Txt';
import { US_FULL } from '@/constants';
import { isNatale } from '@/lib/natale';
import { useTheme } from '@/theme/ThemeProvider';
import { blue, palette, space } from '@/theme/colors';

/** true nel periodo natalizio; si ricontrolla ogni minuto, così a mezzanotte del 25/12 e dell'11/01 cambia anche ad app aperta */
export function useNatale(): boolean {
  const [on, setOn] = useState(() => isNatale());
  useEffect(() => {
    const id = setInterval(() => setOn(isNatale()), 60_000);
    return () => clearInterval(id);
  }, []);
  return on;
}

/** Chi ha chiesto meno animazioni nelle impostazioni del telefono non vede la neve */
function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/** Colori delle lucine: su fondo chiaro più scuri, altrimenti si perdono */
function bulbColors(mode: 'dark' | 'light') {
  return mode === 'dark'
    ? [palette.gold, '#FF4D5E', '#3DDC97', blue[400]]
    : ['#E0A800', '#E5243A', '#10935B', blue[500]];
}

// ───────────────────────── neve ─────────────────────────

interface Flake {
  x: number;
  size: number;
  opacity: number;
  duration: number;
  drift: number;
  phase: number;
  icon: boolean;
}

/** Pseudo-casuale stabile: i fiocchi non cambiano posto a ogni render */
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function FallingFlake({ f, height, color }: { f: Flake; height: number; color: string }) {
  const v = useState(() => new Animated.Value(f.phase))[0];
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    // il primo giro parte da metà schermo (phase), poi ricomincia sempre dall'alto
    const first = Animated.timing(v, { toValue: 1, duration: f.duration * (1 - f.phase), easing: Easing.linear, useNativeDriver: true });
    first.start(({ finished }) => {
      if (!finished) return;
      v.setValue(0);
      loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: f.duration, easing: Easing.linear, useNativeDriver: true }));
      loop.start();
    });
    return () => {
      first.stop();
      loop?.stop();
    };
  }, [v, f]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-20, height + 20] });
  const translateX = v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, f.drift, 0, -f.drift, 0] });
  return (
    <Animated.View style={{ position: 'absolute', top: 0, left: f.x, opacity: f.opacity, transform: [{ translateY }, { translateX }] }}>
      {f.icon ? (
        <Snowflake size={f.size} color={color} strokeWidth={2} />
      ) : (
        <View style={{ width: f.size, height: f.size, borderRadius: f.size / 2, backgroundColor: color }} />
      )}
    </Animated.View>
  );
}

/** Neve leggera sopra le schermate: non intercetta i tocchi */
export function Nevicata() {
  const on = useNatale();
  const reduce = useReduceMotion();
  const { mode } = useTheme();
  const { width, height } = useWindowDimensions();
  const flakes = useMemo<Flake[]>(() => {
    const n = Math.round(Math.min(40, Math.max(16, width / 20)));
    return Array.from({ length: n }, (_, i) => {
      const icon = i % 6 === 0;
      return {
        x: rand(i + 1) * width,
        size: icon ? 10 + rand(i + 101) * 5 : 3 + rand(i + 201) * 4,
        opacity: 0.35 + rand(i + 301) * 0.45,
        duration: 9000 + rand(i + 401) * 9000,
        drift: 10 + rand(i + 501) * 22,
        phase: rand(i + 601),
        icon,
      };
    });
  }, [width]);
  if (!on || reduce) return null;
  // scuro: bianco; chiaro: azzurro del brand, il bianco sul fondo chiaro non si vedrebbe
  const color = mode === 'dark' ? '#FFFFFF' : blue[400];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flakes.map((f, i) => <FallingFlake key={i} f={f} height={height} color={color} />)}
    </View>
  );
}

// ───────────────────────── lucine ─────────────────────────

const LIGHTS_H = 22;
/** Larghezza di ogni festone del filo */
const SWAG_W = 64;
const SAG = 9;

/** Filo di lucine colorate che pende sotto la barra in alto, con le lampadine che brillano a turno */
export function Lucine() {
  const on = useNatale();
  const { c, mode } = useTheme();
  const { width } = useWindowDimensions();
  const twinkle = useState(() => [0, 1, 2].map(() => new Animated.Value(1)))[0];

  useEffect(() => {
    if (!on) return;
    const loops = twinkle.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 450),
      Animated.timing(v, { toValue: 0.35, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay((2 - i) * 450),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [on, twinkle]);

  const w = Math.min(width, 1120);
  const { wire, bulbs } = useMemo(() => {
    const n = Math.max(3, Math.round(w / SWAG_W));
    const sw = w / n;
    let d = `M0 2`;
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const x0 = i * sw;
      // festone: curva quadratica tra due ganci, con la pancia al centro
      d += ` Q${x0 + sw / 2} ${2 + SAG * 2} ${x0 + sw} 2`;
      for (const t of [0.25, 0.5, 0.75]) {
        const y = (1 - t) * (1 - t) * 2 + 2 * (1 - t) * t * (2 + SAG * 2) + t * t * 2;
        out.push({ x: x0 + t * sw, y });
      }
    }
    return { wire: d, bulbs: out };
  }, [w]);

  if (!on) return null;
  const colors = bulbColors(mode);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: -LIGHTS_H + 6, height: LIGHTS_H, alignItems: 'center' }}>
      <View style={{ width: w, height: LIGHTS_H }}>
        <Svg width={w} height={LIGHTS_H} style={{ position: 'absolute' }}>
          <Path d={wire} stroke={c.lineStrong} strokeWidth={1.2} fill="none" />
        </Svg>
        {bulbs.map((b, i) => (
          <Animated.View key={i} style={{ position: 'absolute', left: b.x - 3, top: b.y - 1, alignItems: 'center', opacity: twinkle[i % 3] }}>
            {/* attacco della lampadina */}
            <View style={{ width: 3, height: 2.5, backgroundColor: c.lineStrong, borderTopLeftRadius: 1, borderTopRightRadius: 1 }} />
            <View style={{ width: 6, height: 8, borderRadius: 4, backgroundColor: colors[i % colors.length] }} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

// ───────────────────────── biglietto d'auguri ─────────────────────────

/** Abete stilizzato con stella e palline (niente personaggi né cappellini) */
function Abete({ size = 64 }: { size?: number }) {
  const { mode } = useTheme();
  const tree = mode === 'dark' ? '#2FBF7F' : '#10935B';
  const trunk = mode === 'dark' ? '#B98A5A' : '#8A5A2B';
  const [gold, red, , azzurro] = bulbColors(mode);
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M29 52h6v8h-6z" fill={trunk} />
      <Polygon points="32,14 46,32 18,32" fill={tree} />
      <Polygon points="32,22 50,42 14,42" fill={tree} />
      <Polygon points="32,30 54,53 10,53" fill={tree} />
      <Polygon points="32,3 34.4,8.6 40.5,9.1 35.9,13 37.3,19 32,15.8 26.7,19 28.1,13 23.5,9.1 29.6,8.6" fill={gold} />
      <Circle cx={27} cy={29} r={2.4} fill={red} />
      <Circle cx={38} cy={38} r={2.4} fill={gold} />
      <Circle cx={24} cy={46} r={2.4} fill={azzurro} />
      <Circle cx={41} cy={49} r={2.4} fill={red} />
      <Circle cx={33} cy={44} r={1.8} fill={gold} />
    </Svg>
  );
}

/** Biglietto in cima alla home: fino al 31/12 Buon Natale, da Capodanno gli auguri per l'anno nuovo */
export function BigliettoAuguri() {
  const on = useNatale();
  const { c } = useTheme();
  if (!on) return null;
  const anno = new Date().getFullYear();
  const capodanno = new Date().getMonth() === 0;
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: c.accent, overflow: 'hidden' }}>
      <Abete />
      <View style={{ flex: 1, paddingRight: space.md }}>
        <Txt w={900} size={22} style={{ letterSpacing: 0.4 }}>{capodanno ? `Buon ${anno}!` : 'Buone feste!'}</Txt>
        <Txt size={13} color="muted" style={{ marginTop: space.xs }}>
          {capodanno
            ? `${US_FULL} augura a tutti i tifosi un anno pieno di punti e di emozioni.`
            : `${US_FULL} augura a tutti i tifosi un sereno Natale e un felice anno nuovo.`}
        </Txt>
      </View>
      <Snowflake size={18} color={c.cobalt} style={{ position: 'absolute', top: space.sm, right: space.sm, opacity: 0.6 }} />
    </Card>
  );
}
