import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { nascostoAgliScreenReader, useNatale } from './NataleProvider';
import { useTheme } from '@/theme/ThemeProvider';

const NEVE = 'M1 24C1 9 11 1 27 2Q90 5 150 1T270 3Q310 0 334 2C349 2 359 10 359 23C354 27 349 15 340 15S329 22 320 20 308 12 296 13 282 18 270 16 246 11 232 12 214 19 202 17 184 11 168 12 148 17 134 16 114 11 100 12 84 20 72 18 58 12 46 13 34 21 26 19 14 14 10 19 4 28 1 24Z';

/** Spazio in più sopra il contenuto delle card innevate, così la neve non tocca i titoli */
export const SPAZIO_NEVE = 6;

/**
 * Neve posata sul bordo superiore di una card o di un pannello.
 * Messa come primo figlio resta sotto il contenuto; dopo un'immagine ci si posa sopra.
 * dentro: per le card che ritagliano il contenuto (overflow hidden), dove la parte che sporge verrebbe tagliata:
 * la neve parte dal bordo, più bassa.
 */
export function NevePosata({ dentro = false }: { dentro?: boolean }) {
  const { attivo } = useNatale();
  const { mode } = useTheme();
  const [w, setW] = useState(0);
  if (!attivo) return null;
  // sulle card strette la neve è più sottile, altrimenti sembra un cuscino
  const h = dentro ? (w && w < 220 ? 16 : 20) : (w && w < 220 ? 22 : 28);
  const top = dentro ? -2 : -Math.round(h * 0.32);
  return (
    <View pointerEvents="none" {...nascostoAgliScreenReader} onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ position: 'absolute', top, left: dentro ? -1 : -2, right: dentro ? -1 : 0, height: h }}>
      {w > 0 ? (
        <Svg width={w} height={h} viewBox="0 0 360 28" preserveAspectRatio="none">
          {mode === 'dark'
            ? <Path d={NEVE} fill="#FFFFFF" />
            : <Path d={NEVE} fill="#DCE8F8" stroke="#A9C3E6" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
        </Svg>
      ) : null}
    </View>
  );
}

/** Padding superiore in più delle card innevate (0 fuori periodo o con il tema spento) */
export function useSpazioNeve(): number {
  return useNatale().attivo ? SPAZIO_NEVE : 0;
}
