import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useIsFocused } from 'expo-router';
import { BallSprite } from '../BallSprite';
import { Txt } from '../Txt';
import { useInPrimoPiano, useRiduciMovimento } from './movimento';
import { nascostoAgliScreenReader, useNatale } from './NataleProvider';
import { dayMonth } from '@/lib/format';
import { radius, space } from '@/theme/colors';

const ALTEZZA = 156;
const PALLONE = 64;
const CAPPUCCIO_W = 16;
const CAPPUCCIO_H = 9;
/** Lunghezza del filo che regge il pallone */
const FILO = 22;
/** Centro del pallone dal bordo destro del banner */
const DA_DESTRA = 66;

/** Pallone appeso come una pallina di Natale: dondola attorno al punto in cui il filo è legato */
function PalloneAppeso({ attivo }: { attivo: boolean }) {
  const riduci = useRiduciMovimento();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!attivo || riduci) {
      v.stopAnimation();
      if (riduci) v.setValue(0);
      return;
    }
    const giro = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: -1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    giro.start();
    return () => giro.stop();
  }, [attivo, riduci, v]);
  const altezza = FILO + CAPPUCCIO_H + PALLONE;
  return (
    <Animated.View style={{ position: 'absolute', top: 0, right: DA_DESTRA - PALLONE / 2, width: PALLONE, height: altezza, alignItems: 'center',
      transformOrigin: 'top', transform: [{ rotate: v.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] }) }] }}>
      <View style={{ width: 1.5, height: FILO, backgroundColor: '#FFD503' }} />
      <View style={{ width: CAPPUCCIO_W, height: CAPPUCCIO_H, backgroundColor: '#FFD503', borderTopLeftRadius: 3, borderTopRightRadius: 3, marginBottom: -2, zIndex: 1 }} />
      <BallSprite size={PALLONE} spinning={false} />
    </Animated.View>
  );
}

/** Banner "Buone feste" della Home: uguale nei due temi; sotto il titolo la data della prossima partita, se c'è */
export function BannerFeste({ prossima }: { prossima?: string }) {
  const { attivo } = useNatale();
  const aFuoco = useIsFocused();
  const primoPiano = useInPrimoPiano();
  const [w, setW] = useState(0);
  if (!attivo) return null;
  // il titolo resta a sinistra del pallone anche sugli schermi da 360 px
  const spazioTesto = Math.max(0, w - space.lg - DA_DESTRA - PALLONE / 2 - space.sm);
  const titolo = Math.min(36, spazioTesto / 5.6);
  // il sottotitolo si ferma prima del primo abete (che parte da x 170 del disegno, ancorato a destra): se serve va a capo
  const scala = Math.min(1, w / 358);
  const primoAbete = w - 358 * scala + 170 * scala;
  const spazioSottotitolo = Math.max(0, Math.min(spazioTesto, primoAbete - space.lg - space.sm));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height: ALTEZZA, borderRadius: radius.lg, backgroundColor: '#0D4A8C', overflow: 'hidden' }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill} {...nascostoAgliScreenReader}>
        {/* collina azzurra: si allarga con il banner */}
        <Svg width="100%" height="100%" viewBox="0 0 358 156" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Path d="M0 120 Q70 96 150 116 T358 100 V156 H0Z" fill="#5AA2F0" />
        </Svg>
        {/* abeti e stella: proporzioni fisse, ancorati in basso a destra */}
        <Svg width="100%" height="100%" viewBox="0 0 358 156" preserveAspectRatio="xMaxYMax meet" style={StyleSheet.absoluteFill}>
          <Path d="M196 74l13 20h-7l12 17h-8l12 18h-44l12-18h-8l12-17h-7z" fill="#0B3166" />
          <Path d="M334 82l10 16h-5l10 14h-6l10 15h-38l10-15h-6l10-14h-5z" fill="#0B3166" />
          <Path d="M196 66l2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.7 5.4-.7z" fill="#FFD503" />
        </Svg>
        <Svg width="100%" height="100%" viewBox="0 0 358 156" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Path d="M0 134 Q90 112 190 130 T358 122 V156 H0Z" fill="#FFFFFF" />
        </Svg>
        {w > 0 ? <PalloneAppeso attivo={aFuoco && primoPiano} /> : null}
      </View>
      {w > 0 ? (
        <View style={{ paddingTop: space.md + 2, paddingLeft: space.lg, width: spazioTesto + space.lg }}>
          <Txt w={900} size={titolo} color="#FFFFFF" numberOfLines={1} accessibilityRole="header">Buone feste</Txt>
          {prossima ? <Txt w={600} size={14} color="#FFFFFF" style={{ maxWidth: spazioSottotitolo }}>Si torna in campo il {dayMonth(prossima)}</Txt> : null}
        </View>
      ) : null}
    </View>
  );
}
