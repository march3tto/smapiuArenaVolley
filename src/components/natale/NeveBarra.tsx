import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { nascostoAgliScreenReader, useNatale } from './NataleProvider';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Neve sul bordo superiore della barra in basso, a sinistra e a destra dell'incavo dell'assistente.
 * I tracciati sono disegnati per una barra larga 370 (incavo da 152 a 218): si allargano solo in orizzontale,
 * tenendo fisso il tratto vicino all'incavo, così non ci finiscono dentro.
 */
const SINISTRA = 'M1 20C1 4 12-6 28-5Q80-8 142-4C148-3 151 0 152 5 148 9 142 6 136 6S122 12 112 10 94 5 82 6 66 12 54 10 40 6 30 8 14 12 9 17 3 25 1 20Z';
const DESTRA = 'M369 20C369 4 358-6 342-5Q290-8 228-4C222-3 219 0 218 5 222 9 228 6 234 6S248 11 258 9 276 5 288 6 304 12 316 10 330 6 340 8 356 12 361 17 367 25 369 20Z';
/** Distanza tra il centro della barra e il punto in cui ciascun tratto di neve finisce */
const DAL_CENTRO = 185 - 152;
const SU = 8;
const ALTEZZA = 36;

export function NeveBarra({ barW }: { barW: number }) {
  const { attivo } = useNatale();
  const { mode } = useTheme();
  const lato = barW / 2 - DAL_CENTRO;
  if (!attivo || lato <= 0) return null;
  const tratto = (d: string) => mode === 'dark'
    ? <Path d={d} fill="#FFFFFF" />
    : <Path d={d} fill="#DCE8F8" stroke="#A9C3E6" strokeWidth={1} vectorEffect="non-scaling-stroke" />;
  return (
    <View pointerEvents="none" {...nascostoAgliScreenReader} style={{ position: 'absolute', top: -SU, left: 0, width: barW, height: ALTEZZA }}>
      <Svg width={lato} height={ALTEZZA} viewBox={`0 ${-SU} 152 ${ALTEZZA}`} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0 }}>
        {tratto(SINISTRA)}
      </Svg>
      <Svg width={lato} height={ALTEZZA} viewBox={`218 ${-SU} 152 ${ALTEZZA}`} preserveAspectRatio="none" style={{ position: 'absolute', right: 0, top: 0 }}>
        {tratto(DESTRA)}
      </Svg>
    </View>
  );
}
