import Svg, { G, Path } from 'react-native-svg';

/** Megafono di lucide, rimpicciolito e spostato a sinistra per far posto alle onde del suono */
const SCALA = 0.8;
const MEGAFONO = [
  'M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
  'M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14',
  'M8 6v8',
];
/** Tre trattini davanti alla bocca, a ventaglio: il megafono "sta parlando" */
const ONDE = 'M19.7 6.4 21.9 4.8 M20 10h2.8 M19.7 13.6 21.9 15.2';

/** Icona "News": megafono con le onde del suono, stesse proprietà delle icone lucide della barra (griglia 24×24) */
export function MegaphoneIcon({ size = 24, color = 'currentColor', strokeWidth = 2 }: { size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
      {/* il tratto si divide per la scala, così resta spesso come nelle altre icone */}
      <G transform={`translate(0.4 2) scale(${SCALA})`} strokeWidth={strokeWidth / SCALA}>
        {MEGAFONO.map((d) => <Path key={d} d={d} />)}
      </G>
      <Path d={ONDE} strokeWidth={strokeWidth} />
    </Svg>
  );
}
