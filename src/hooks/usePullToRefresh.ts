import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

/** Oltre questo tempo la rotellina si chiude anche se la lettura non è finita (i dati arrivano quando arrivano) */
const SPINNER_MAX_MS = 20000;

/**
 * Stato della rotellina del pull-to-refresh, proprio di ogni schermata: si accende solo se l'utente ha trascinato lì.
 * Con uno stato condiviso si accendeva anche nelle tab nascoste, e su iOS restava ferma in vista al ritorno.
 * Si spegne a lettura finita, dopo SPINNER_MAX_MS o quando si lascia la schermata.
 */
export function usePullToRefresh(load?: () => unknown) {
  const [refreshing, setRefreshing] = useState(false);
  // numero dell'ultimo trascinamento: uno vecchio che finisce tardi non spegne la rotellina di quello nuovo
  const run = useRef(0);

  const onRefresh = useCallback(async () => {
    if (!load) return;
    const n = ++run.current;
    setRefreshing(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([load(), new Promise<void>((r) => { timer = setTimeout(r, SPINNER_MAX_MS); })]);
    } catch (e) {
      console.warn('Aggiornamento non riuscito', e);
    } finally {
      clearTimeout(timer);
      if (n === run.current) setRefreshing(false);
    }
  }, [load]);

  useFocusEffect(useCallback(() => () => {
    run.current++;
    setRefreshing(false);
  }, []));

  return { refreshing, onRefresh };
}
