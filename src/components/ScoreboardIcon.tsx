import Svg, { G, Line, Path, Rect } from 'react-native-svg';

/** Cornice del calendario (griglia 24×24) */
const FRAME = { x: 1.6, y: 5.6, width: 20.8, height: 13, rx: 2.6 };
/** Anelli: due coppie, a cavallo del bordo superiore */
const RINGS_X = [6.3, 9.3, 14.7, 17.7];
/** Cifre: larghezza, altezza, bordo superiore e bordo sinistro di ciascuna (2, 5, 2, 3); il trattino sta in mezzo */
const DIGIT = { w: 2.9, h: 6.2, y: 9 };
const DIGITS_X = [3.5, 7.3, 13.8, 17.6];

/**
 * Cifre disegnate a tratto su un riquadro 1×1 (x verso destra, y verso il basso): niente testo, così hanno la stessa
 * forma su iOS, Android e web e riempiono la cornice invece di dipendere dalla metrica del carattere.
 */
const GLYPHS = {
  '2': 'M 0 0.22 C 0 0.08 0.2 0 0.5 0 C 0.8 0 1 0.1 1 0.27 C 1 0.42 0.85 0.5 0.6 0.62 L 0 1 H 1',
  '3': 'M 0 0.12 C 0.1 0.04 0.3 0 0.5 0 C 0.8 0 1 0.1 1 0.25 C 1 0.4 0.8 0.47 0.45 0.47 C 0.8 0.47 1 0.56 1 0.73 C 1 0.9 0.8 1 0.5 1 C 0.25 1 0.08 0.95 0 0.86',
  '5': 'M 1 0 H 0.1 L 0 0.45 C 0.2 0.4 0.4 0.38 0.55 0.38 C 0.85 0.38 1 0.52 1 0.7 C 1 0.88 0.8 1 0.5 1 C 0.25 1 0.05 0.92 0 0.82',
} as const;

/** Porta una cifra dal riquadro 1×1 al rettangolo (x, y, w, h): le coordinate si alternano x/y, H ne ha solo una x */
function glyph(d: keyof typeof GLYPHS, x: number, y: number, w: number, h: number) {
  let isX = true;
  return GLYPHS[d].split(' ').map((t) => {
    if (/^[A-Z]$/.test(t)) {
      isX = t !== 'V';
      return t;
    }
    const v = Number(t);
    const out = (isX ? x + v * w : y + v * h).toFixed(2);
    isX = !isX;
    return out;
  }).join(' ');
}

const SCORE = ['2', '5', '2', '3'] as const;
const DIGITS_PATH = DIGITS_X.map((x, i) => glyph(SCORE[i], x, DIGIT.y, DIGIT.w, DIGIT.h)).join(' ');

/**
 * Icona "Risultati": calendario da tavolo con il punteggio 25-23 scritto dentro.
 * Monocromatica e senza riempimenti, con le stesse proprietà delle icone lucide della barra (size, color, strokeWidth),
 * su una griglia 24×24.
 */
export function ScoreboardIcon({ size = 24, color = 'currentColor', strokeWidth = 2 }: { size?: number; color?: string; strokeWidth?: number }) {
  // cornice e anelli spessi, cifre più sottili e distanziate: a misura di barra restano leggibili
  const tratto = strokeWidth * 0.7;
  const cifre = strokeWidth * 0.42;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
      <Rect {...FRAME} strokeWidth={tratto} />
      <G strokeWidth={tratto}>
        {RINGS_X.map((x) => <Line key={x} x1={x} y1={3.4} x2={x} y2={7.6} />)}
      </G>
      {/* trattino tra 25 e 23 */}
      <Line x1={11.4} y1={12.3} x2={12.6} y2={12.3} strokeWidth={cifre} />
      <Path d={DIGITS_PATH} strokeWidth={cifre} />
    </Svg>
  );
}
