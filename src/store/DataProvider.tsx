import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { demoData, emptyData, fetchStandings, loadAll, resubscribable, subscribeMatches, subscribeStandings, type AppData } from '@/lib/api';
import { demoMode } from '@/lib/supabase';
import * as mock from '@/data/mock';
import { useApp } from './AppProvider';
import type { Match } from '@/types';

interface DataCtx extends AppData {
  loading: boolean;
  error: string | null;
  /** Ricarica tutti i dati; prima riapre i canali Realtime caduti (es. app tornata dal background su iOS) */
  refresh: () => Promise<void>;
  /** Partita con status 'live', oppure conclusa da meno di un'ora (la home mostra la card della diretta solo se esiste) */
  liveMatch: Match | null;
}

const Ctx = createContext<DataCtx | null>(null);

/** Modifiche alle partite entro questo tempo: una sola ricarica */
const MATCHES_DEBOUNCE_MS = 1500;
/** Oltre questo tempo lo spinner del pull-to-refresh si chiude anche se la lettura non è finita */
const SPINNER_MAX_MS = 20000;
/** Per quanto la home mostra la partita appena conclusa (da partite.conclusa_il) */
const FINISHED_SHOWN_MS = 60 * 60 * 1000;

export function DataProvider({ children }: { children: ReactNode }) {
  const { demoLive } = useApp();
  const [data, setData] = useState<AppData>(() => (demoMode ? demoData() : emptyData()));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // riapre i canali Realtime di partite e classifica se non sono più SUBSCRIBED
  const ensureRealtime = useRef<() => void>(() => {});

  // Ogni lettura ha un numero progressivo: si applica solo se è più recente dell'ultima applicata
  // (niente risposte fuori ordine che riportano indietro i dati)
  const seq = useRef(0);
  const applied = useRef(0);
  const loadOnce = useCallback(async () => {
    const n = ++seq.current;
    try {
      const d = await loadAll();
      if (n < applied.current) return;
      applied.current = n;
      setData(d);
      setError(null);
    } catch (e) {
      // con Supabase si tengono gli ultimi dati caricati e si mostra l'errore
      if (n >= applied.current) setError(e instanceof Error ? e.message : 'Errore di caricamento');
    }
  }, []);

  // Ricariche silenziose (Realtime): una alla volta, chi arriva mentre è in corso ne fa ripartire una subito dopo
  const inFlight = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const reload = useCallback((): Promise<void> => {
    if (inFlight.current) {
      again.current = true;
      return inFlight.current;
    }
    const run = (async () => {
      do {
        again.current = false;
        await loadOnce();
      } while (again.current);
    })().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = run;
    return run;
  }, [loadOnce]);

  // Ricarica chiesta dall'utente (trascinando verso il basso) o all'apertura: solo questa mostra lo spinner.
  // Aspetta solo la propria lettura, non la coda delle ricariche Realtime: in diretta l'agente aggiorna le partite
  // ogni pochi secondi e la coda può non svuotarsi mai, lasciando lo spinner bloccato.
  // In più lo spinner si chiude comunque dopo SPINNER_MAX_MS (la lettura, se arriva, aggiorna i dati lo stesso).
  const pending = useRef(0);
  const refresh = useCallback(async () => {
    ensureRealtime.current();
    pending.current++;
    setLoading(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([loadOnce(), new Promise<void>((r) => { timer = setTimeout(r, SPINNER_MAX_MS); })]);
    } finally {
      clearTimeout(timer);
      if (--pending.current === 0) setLoading(false);
    }
  }, [loadOnce]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- caricamento dati da Supabase all'apertura (lo stato si aggiorna a fetch finita)
    refresh();
    // Se una partita cambia (es. diventa 'live' o l'agente scrive un punteggio) si ricarica in silenzio.
    // In diretta l'agente aggiorna tutte le gare del girone ogni pochi secondi: le modifiche ravvicinate diventano una lettura sola.
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const matches = resubscribable(() => subscribeMatches(() => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        debounce = null;
        reload();
      }, MATCHES_DEBOUNCE_MS);
    }));
    // La classifica la ricalcola il database a ogni risultato: si ricarica solo lei
    const standings = resubscribable(() => subscribeStandings(() => {
      fetchStandings()
        .then((rows) => {
          if (rows) setData((d) => ({ ...d, standings: rows }));
        })
        .catch((e) => console.warn('Classifica non aggiornata', e));
    }));
    ensureRealtime.current = () => {
      matches.ensure();
      standings.ensure();
    };
    return () => {
      if (debounce) clearTimeout(debounce);
      ensureRealtime.current = () => {};
      matches.close();
      standings.close();
    };
  }, [refresh, reload]);

  // Partita appena conclusa: resta nella card della home (chiusa) per FINISHED_SHOWN_MS da conclusa_il.
  // now si aggiorna allo scadere, così la card sparisce da sola anche senza nuove letture.
  const [now, setNow] = useState(() => Date.now());
  const justFinished = useMemo(() => {
    const recent = data.matches
      .filter((m) => m.status === 'finished' && m.finishedAt && now - Date.parse(m.finishedAt) < FINISHED_SHOWN_MS)
      .sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!));
    return recent[0] ?? null;
  }, [data.matches, now]);
  useEffect(() => {
    if (!justFinished) return;
    const t = setTimeout(() => setNow(Date.now()), Math.max(0, Date.parse(justFinished.finishedAt!) + FINISHED_SHOWN_MS - Date.now()) + 1000);
    return () => clearTimeout(t);
  }, [justFinished]);
  // le letture nuove ricalcolano la finestra con l'ora attuale
  // eslint-disable-next-line react-hooks/set-state-in-effect -- allinea l'ora usata per la finestra ai dati appena letti
  useEffect(() => setNow(Date.now()), [data.matches]);

  const liveMatch = useMemo(() => {
    const real = data.matches.find((m) => m.status === 'live');
    if (real) return real;
    if (justFinished) return justFinished;
    // La partita demo non è nel calendario: se l'anteprima è attiva diventa la diretta
    return demoLive ? { ...mock.demoMatch, status: 'live' as const } : null;
  }, [data.matches, demoLive, justFinished]);

  const value = useMemo<DataCtx>(
    () => ({ ...data, liveMatch, loading, error, refresh }),
    [data, liveMatch, loading, error, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData deve stare dentro DataProvider');
  return v;
}
