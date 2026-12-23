import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { useIsFocused } from 'expo-router';
import { useInPrimoPiano, useRiduciMovimento } from './movimento';
import { nascostoAgliScreenReader, useNatale } from './NataleProvider';
import { space } from '@/theme/colors';

/** Un tratto di filo è largo 390: sugli schermi larghi se ne affiancano più d'uno, gli estremi combaciano */
const TRATTO = 390;
const ALTEZZA = 44;
const FILO = 'M-4 4 Q61 34 130 8 Q195 36 260 8 Q329 34 394 4';
const GIALLE: [number, number][] = [[24, 22], [108, 24], [195, 30], [282, 24], [366, 22]];
const AZZURRE: [number, number][] = [[66, 28], [238, 24]];
const BIANCHE: [number, number][] = [[152, 24], [324, 28]];
/** Durata di ogni dissolvenza tra i due gruppi di lampadine */
const RITMO = 2400;

/** Filo di luci in cima alla Home, sotto il logo, a tutta larghezza: scorre con la pagina. style: per altri contenitori (es. login) */
export function FiloLuci({ style }: { style?: StyleProp<ViewStyle> } = {}) {
  const { attivo } = useNatale();
  const aFuoco = useIsFocused();
  const primoPiano = useInPrimoPiano();
  const riduci = useRiduciMovimento();
  const [w, setW] = useState(0);
  const [v] = useState(() => new Animated.Value(0));
  const anima = attivo && aFuoco && primoPiano && !riduci;

  useEffect(() => {
    if (!anima) {
      v.stopAnimation();
      if (riduci) v.setValue(0);
      return;
    }
    const giro = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: RITMO, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: RITMO, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    giro.start();
    return () => giro.stop();
  }, [anima, riduci, v]);

  if (!attivo) return null;
  const n = Math.max(1, Math.round(w / TRATTO));
  const tratti = Array.from({ length: n }, (_, i) => i * TRATTO);
  const strato = (children: (x: number) => ReactNode) => (
    <Svg width={w} height={ALTEZZA} viewBox={`0 0 ${TRATTO * n} ${ALTEZZA}`} preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      {tratti.map((x) => <G key={x} transform={`translate(${x} 0)`}>{children(x)}</G>)}
    </Svg>
  );
  return (
    // annulla il padding laterale della schermata: il filo va da bordo a bordo
    <View pointerEvents="none" {...nascostoAgliScreenReader} onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[{ height: ALTEZZA, marginHorizontal: -space.md, marginBottom: -space.sm }, style]}>
      {w > 0 ? (
        <>
          {strato(() => <Path d={FILO} stroke="#5B75A6" strokeWidth={1.5} fill="none" />)}
          {/* i due gruppi si alternano: quando le gialle si abbassano, azzurre e bianche si accendono */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) }]}>
            {strato(() => GIALLE.map(([cx, cy]) => <Ellipse key={cx} cx={cx} cy={cy} rx={4.5} ry={6.5} fill="#FFD503" />))}
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }]}>
            {strato(() => (
              <>
                {AZZURRE.map(([cx, cy]) => <Ellipse key={cx} cx={cx} cy={cy} rx={4.5} ry={6.5} fill="#5AA2F0" />)}
                {BIANCHE.map(([cx, cy]) => <Ellipse key={cx} cx={cx} cy={cy} rx={4.5} ry={6.5} fill="#FFFFFF" stroke="#B9C6DC" strokeWidth={0.7} />)}
              </>
            ))}
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}
