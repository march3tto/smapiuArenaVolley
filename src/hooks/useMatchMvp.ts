import { useEffect, useState } from 'react';
import { fetchMatchMvps, resubscribable, subscribeMvpVotes } from '@/lib/api';
import type { Match, MatchMvp } from '@/types';

/** Voti arrivati entro questo tempo: una sola rilettura */
const DEBOUNCE_MS = 1500;
/** Rilettura di riserva (canale caduto, app tornata dal background) */
const REFRESH_MS = 30000;

/**
 * MVP votata di una partita conclusa, aggiornata in tempo reale: a ogni voto (voti_mvp_conteggi) si rilegge
 * mvp_partite, che applica gli spareggi. Parte dal valore già letto con le partite; null se non è attiva.
 */
export function useMatchMvp(match: Match | null, active: boolean): MatchMvp | null {
  const id = match?.id ?? null;
  const [mvp, setMvp] = useState<{ id: string; value: MatchMvp | null } | null>(null);

  useEffect(() => {
    if (!active || !id || match?.demoLive) return;
    let alive = true;
    const load = () => fetchMatchMvps([id])
      .then((m) => { if (alive) setMvp({ id, value: m.get(id) ?? null }); })
      .catch((e) => console.warn('MVP della partita non letta', e));
    load();
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const live = resubscribable(() => subscribeMvpVotes(id, () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(load, DEBOUNCE_MS);
    }));
    const t = setInterval(() => {
      live.ensure();
      load();
    }, REFRESH_MS);
    return () => {
      alive = false;
      if (debounce) clearTimeout(debounce);
      clearInterval(t);
      live.close();
    };
  }, [active, id, match?.demoLive]);

  if (!active || !match) return null;
  return mvp?.id === match.id ? mvp.value : match.mvp ?? null;
}
