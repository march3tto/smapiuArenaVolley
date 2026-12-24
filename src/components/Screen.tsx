import { useRef, type ReactNode, type RefObject } from 'react';
import { ScrollView, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import { RefreshControl } from './RefreshControl';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTopBarHeight } from './TopBar';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useTornaInCima } from '@/hooks/useTornaInCima';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';

interface Props {
  children: ReactNode;
  /** Ricarica tirando verso il basso: la rotellina resta finché la promessa non si chiude */
  onRefresh?: () => Promise<void>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Per scorrere da codice (es. banner che portano a una sezione) */
  scrollRef?: RefObject<ScrollViewInstance | null>;
}

/** Contenitore scorrevole delle tab, con spazio per la barra inferiore; quando ci si torna riparte dall'inizio */
export function Screen({ children, onRefresh, contentStyle, scrollRef }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const top = useTopBarHeight();
  const own = useRef<ScrollViewInstance>(null);
  const ref = scrollRef ?? own;
  useTornaInCima(ref);
  const pull = usePullToRefresh(onRefresh);
  return (
    <ScrollView
      ref={ref}
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={[{ padding: space.md, paddingTop: top + space.sm, paddingBottom: insets.bottom + 112, gap: space.md, width: '100%', maxWidth: 1120, alignSelf: 'center' }, contentStyle]}
      showsVerticalScrollIndicator={false}
      scrollIndicatorInsets={{ top }}
      refreshControl={onRefresh ? <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} progressViewOffset={top} tintColor={c.accent} colors={[c.accent]} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}
