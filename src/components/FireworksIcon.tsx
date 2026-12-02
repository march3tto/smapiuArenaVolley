import Svg, { Circle, Path } from 'react-native-svg';

/** Colori dei raggi, come i fuochi veri: rosso, giallo, azzurro, verde, viola, arancio */
const RAYS = ['#FF4D5E', '#FFD503', '#4FC3FF', '#3DDC97', '#B57BFF', '#FF9F43', '#FF4D5E', '#4FC3FF'];

/** Raggi dello scoppio grande attorno a (10, 10): su, giù, sinistra, destra e le diagonali */
const BIG = ['M10 2.5v3', 'M10 14.5v3', 'M2.5 10h3', 'M14.5 10h3', 'M4.7 4.7l2.1 2.1', 'M13.2 13.2l2.1 2.1', 'M4.7 15.3l2.1-2.1', 'M13.2 6.8l2.1-2.1'];
/** Scoppio piccolo in basso a destra, attorno a (19, 19.5) */
const SMALL = ['M19 16.5v1.5', 'M19 21v1.5', 'M15.5 19.5H17', 'M21 19.5h1.5'];

/**
 * Fuochi d'artificio (lucide non ne ha uno): uno scoppio grande e uno piccolo, a tratto come le icone lucide.
 * Senza color: multicolore (ogni raggio il suo colore); con color: tutto di quel colore.
 */
export function FireworksIcon({ size = 18, color }: { size?: number; color?: string }) {
  const ray = (i: number) => color ?? RAYS[i % RAYS.length];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BIG.map((d, i) => <Path key={d} d={d} stroke={ray(i)} />)}
      <Circle cx={10} cy={10} r={1} fill={color ?? '#FFD503'} />
      {SMALL.map((d, i) => <Path key={d} d={d} stroke={color ?? (i % 2 ? '#4FC3FF' : '#FF9F43')} />)}
    </Svg>
  );
}
