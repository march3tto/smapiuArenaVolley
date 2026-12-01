import Svg, { Circle, Path } from 'react-native-svg';

/** Fuochi d'artificio (lucide non ne ha uno): uno scoppio grande e uno piccolo, a tratto come le icone lucide */
export function FireworksIcon({ size = 18, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* scoppio grande: raggi attorno al centro (10, 10) */}
      <Path d="M10 2.5v3M10 14.5v3M2.5 10h3M14.5 10h3M4.7 4.7l2.1 2.1M13.2 13.2l2.1 2.1M4.7 15.3l2.1-2.1M13.2 6.8l2.1-2.1" />
      <Circle cx={10} cy={10} r={1} fill={color} />
      {/* scoppio piccolo in basso a destra */}
      <Path d="M19 16.5v1.5M19 21v1.5M15.5 19.5H17M21 19.5h1.5" />
    </Svg>
  );
}
