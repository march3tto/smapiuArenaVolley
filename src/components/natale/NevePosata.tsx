import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { nascostoAgliScreenReader, useNatale } from './NataleProvider';
import { useTheme } from '@/theme/ThemeProvider';

const NEVE = 'M1 24C1 9 11 1 27 2Q90 5 150 1T270 3Q310 0 334 2C349 2 359 10 359 23C354 27 349 15 340 15S329 22 320 20 308 12 296 13 282 18 270 16 246 11 232 12 214 19 202 17 184 11 168 12 148 17 134 16 114 11 100 12 84 20 72 18 58 12 46 13 34 21 26 19 14 14 10 19 4 28 1 24Z';

/** Spazio in più sopra il titolo delle card innevate, così la neve non lo tocca */
export const SPAZIO_NEVE = 6;

/** Neve posata sul bordo superiore di una card: va messa come primo figlio della card */
export function NevePosata() {
  const { attivo } = useNatale();
  const { mode } = useTheme();
  const [w, setW] = useState(0);
  if (!attivo) return null;
  // larga quanto la card più 2 px: sporge appena sul lato sinistro
  return (
    <View pointerEvents="none" {...nascostoAgliScreenReader} onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ position: 'absolute', top: -9, left: -2, right: 0, height: 28 }}>
      {w > 0 ? (
        <Svg width={w} height={28} viewBox="0 0 360 28" preserveAspectRatio="none">
          {mode === 'dark'
            ? <Path d={NEVE} fill="#FFFFFF" />
            : <Path d={NEVE} fill="#DCE8F8" stroke="#A9C3E6" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
        </Svg>
      ) : null}
    </View>
  );
}

/** Padding superiore delle card innevate */
export function useSpazioNeve(): number {
  return useNatale().attivo ? SPAZIO_NEVE : 0;
}
