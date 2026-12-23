import { StyleSheet, View, type ViewProps } from 'react-native';
import { NevePosata, useSpazioNeve } from './natale/NevePosata';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/colors';

/** neve: false per le card senza fondo (es. banner sponsor), dove la neve resterebbe sospesa nel vuoto */
export function Card({ style, padded = true, neve = true, children, ...rest }: ViewProps & { padded?: boolean; neve?: boolean }) {
  const { c } = useTheme();
  const spazioNeve = useSpazioNeve();
  const piatto = StyleSheet.flatten(style) ?? {};
  const conNeve = neve && spazioNeve > 0 && piatto.backgroundColor !== 'transparent';
  // tema natalizio: le card ritagliate tengono la neve dentro il bordo, le altre la fanno sporgere e scendono un po' il contenuto
  const ritagliata = piatto.overflow === 'hidden';
  const paddingTop = piatto.paddingTop ?? piatto.paddingVertical ?? piatto.padding ?? (padded ? space.md : 0);
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: c.card,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: c.line,
          padding: padded ? space.md : 0,
        },
        style,
        conNeve && !ritagliata && typeof paddingTop === 'number' && paddingTop > 0 ? { paddingTop: paddingTop + spazioNeve } : null,
      ]}
    >
      {conNeve ? <NevePosata dentro={ritagliata} /> : null}
      {children}
    </View>
  );
}
