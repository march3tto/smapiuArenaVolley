import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from 'expo-router';
import { caso, useInPrimoPiano, useRiduciMovimento } from './movimento';
import { nascostoAgliScreenReader, useNatale } from './NataleProvider';
import { useTheme } from '@/theme/ThemeProvider';

interface Fiocco {
  x: number;
  y: number;
  size: number;
  opacity: number;
  durata: number;
  oscillazione: number;
  fase: number;
}

/** Colore dei fiocchi: bianchi sul fondo scuro, azzurri su quello chiaro (il bianco lì non si vedrebbe) */
export function coloreFiocchi(mode: 'dark' | 'light') {
  return mode === 'dark' ? '#FFFFFF' : '#A9C3E6';
}

function FioccoCadente({ f, altezza, colore, inMovimento }: { f: Fiocco; altezza: number; colore: string; inMovimento: boolean }) {
  const [v] = useState(() => new Animated.Value(f.fase));
  useEffect(() => {
    if (!inMovimento) return;
    let fermo = false;
    let primo: Animated.CompositeAnimation | null = null;
    let giro: Animated.CompositeAnimation | null = null;
    // riparte da dove si era fermato, poi giri completi dall'alto
    v.stopAnimation((attuale) => {
      if (fermo) return;
      primo = Animated.timing(v, { toValue: 1, duration: f.durata * (1 - attuale), easing: Easing.linear, useNativeDriver: true });
      primo.start(({ finished }) => {
        if (!finished || fermo) return;
        v.setValue(0);
        giro = Animated.loop(Animated.timing(v, { toValue: 1, duration: f.durata, easing: Easing.linear, useNativeDriver: true }));
        giro.start();
      });
    });
    return () => {
      fermo = true;
      primo?.stop();
      giro?.stop();
    };
  }, [v, f, inMovimento]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-12, altezza + 12] });
  const translateX = v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, f.oscillazione, 0, -f.oscillazione, 0] });
  return (
    <Animated.View style={{ position: 'absolute', top: 0, left: f.x, width: f.size, height: f.size, borderRadius: f.size / 2,
      backgroundColor: colore, opacity: f.opacity, transform: [{ translateY }, { translateX }] }} />
  );
}

/**
 * Fiocchi di neve in un riquadro largo × alto. Con "Riduci movimento" restano fermi, sparsi.
 * inMovimento = false sospende la discesa (schermata non a fuoco, app in background).
 */
export function Fiocchi({ larghezza, altezza, colore, inMovimento = true, numero = 25 }: {
  larghezza: number; altezza: number; colore: string; inMovimento?: boolean; numero?: number;
}) {
  const riduci = useRiduciMovimento();
  const fiocchi = useMemo<Fiocco[]>(() => Array.from({ length: numero }, (_, i) => ({
    x: caso(i + 1) * larghezza,
    y: caso(i + 701) * altezza,
    size: 3 + caso(i + 201) * 3,
    opacity: 0.45 + caso(i + 301) * 0.45,
    durata: 7000 + caso(i + 401) * 4000,
    oscillazione: 6 + caso(i + 501) * 12,
    fase: caso(i + 601),
  })), [larghezza, altezza, numero]);
  if (!larghezza || !altezza) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} {...nascostoAgliScreenReader}>
      {fiocchi.map((f, i) => riduci ? (
        <View key={i} style={{ position: 'absolute', left: f.x, top: f.y, width: f.size, height: f.size, borderRadius: f.size / 2, backgroundColor: colore, opacity: f.opacity }} />
      ) : (
        <FioccoCadente key={i} f={f} altezza={altezza} colore={colore} inMovimento={inMovimento} />
      ))}
    </View>
  );
}

/** Neve della Home: sta tra lo sfondo e il contenuto (si vede solo tra una card e l'altra), ferma quando la Home non è a fuoco */
export function Neve() {
  const { attivo } = useNatale();
  const { mode } = useTheme();
  const aFuoco = useIsFocused();
  const primoPiano = useInPrimoPiano();
  const [dim, setDim] = useState({ w: 0, h: 0 });
  if (!attivo) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}
      onLayout={(e) => setDim({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Fiocchi larghezza={dim.w} altezza={dim.h} colore={coloreFiocchi(mode)} inMovimento={aFuoco && primoPiano} />
    </View>
  );
}

/** Neve della schermata di accesso: sempre bianca (la schermata è scura anche col tema chiaro), sulla foto a tutto schermo */
export function NeveLogin() {
  const { attivo } = useNatale();
  const { width, height } = useWindowDimensions();
  const aFuoco = useIsFocused();
  const primoPiano = useInPrimoPiano();
  if (!attivo) return null;
  return <Fiocchi larghezza={width} altezza={height} colore="#FFFFFF" inMovimento={aFuoco && primoPiano} numero={35} />;
}
