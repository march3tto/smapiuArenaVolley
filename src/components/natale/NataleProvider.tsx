import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { inPeriodoNatale } from '@/lib/natale';
import { loadJSON, saveJSON } from '@/lib/storage';

interface NataleCtx {
  /** Siamo nelle date del tema natalizio */
  periodo: boolean;
  /** Decorazioni visibili: nel periodo e con l'interruttore acceso (acceso se l'utente non ha mai scelto) */
  attivo: boolean;
  setAttivo: (v: boolean) => void;
  /** La scelta salvata è stata letta: prima di allora le decorazioni non si mostrano, così non compaiono e spariscono a metà */
  pronto: boolean;
  /** Una schermata ha già la sua neve (il caricamento): quella che cade su tutta l'app si nasconde */
  nevePropria: boolean;
  setNevePropria: (v: boolean) => void;
}

const Ctx = createContext<NataleCtx | null>(null);
const KEY = 'av-natale';

/** Tema natalizio: decorazioni sopra i temi scuro e chiaro, solo nel periodo e solo se l'utente non le ha spente */
export function NataleProvider({ children }: { children: ReactNode }) {
  const [periodo, setPeriodo] = useState(() => inPeriodoNatale(new Date()));
  const [scelta, setScelta] = useState<boolean | null>(null);
  const [pronto, setPronto] = useState(false);
  const [nevePropria, setNevePropria] = useState(false);

  useEffect(() => {
    loadJSON<boolean>(KEY).then((v) => {
      if (typeof v === 'boolean') setScelta(v);
      setPronto(true);
    });
  }, []);

  // l'app può restare aperta a cavallo dell'inizio o della fine: si ricontrolla al ritorno in primo piano
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setPeriodo(inPeriodoNatale(new Date()));
    });
    return () => sub.remove();
  }, []);

  const setAttivo = useCallback((v: boolean) => {
    setScelta(v);
    saveJSON(KEY, v);
  }, []);

  const value = useMemo(() => ({ periodo, attivo: pronto && periodo && scelta !== false, setAttivo, pronto, nevePropria, setNevePropria }),
    [periodo, scelta, setAttivo, pronto, nevePropria]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNatale(): NataleCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useNatale deve stare dentro NataleProvider');
  return v;
}

/** Proprietà comuni delle decorazioni: invisibili agli screen reader */
export const nascostoAgliScreenReader = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
} as const;
