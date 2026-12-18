import { useCallback, type RefObject } from 'react';
import { useFocusEffect } from 'expo-router';
import type { ScrollViewInstance } from 'react-native';

/** Ogni volta che si torna sulla schermata (da un'altra tab o da una pagina di dettaglio) la riporta all'inizio */
export function useTornaInCima(ref: RefObject<ScrollViewInstance | null>) {
  useFocusEffect(useCallback(() => {
    ref.current?.scrollTo({ y: 0, animated: false });
  }, [ref]));
}
