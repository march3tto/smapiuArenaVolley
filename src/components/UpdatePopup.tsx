import { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { usePathname } from 'expo-router';
import { CircleArrowUp, X } from 'lucide-react-native';
import { Pressy } from './Pressy';
import { Txt } from './Txt';
import { loadJSON, saveJSON } from '@/lib/storage';
import { apriStore, cercaAggiornamento, type Aggiornamento } from '@/services/aggiornamenti';
import { useData } from '@/store/DataProvider';
import { palette, space } from '@/theme/colors';

/** Attesa dopo il caricamento dei dati: prima della pubblicità (4 s), così le due finestre non si sovrappongono */
const FIRST_DELAY = 3000;
/** Dopo "Più tardi" la stessa versione non si ripropone per un giorno */
const PAUSA = 24 * 60 * 60 * 1000;
/** Ultima versione proposta e quando l'utente l'ha rimandata */
const K_RIMANDATO = 'av-aggiornamento-rimandato';

/** Stessi colori della pubblicità: riquadro giallo, testi blu, uguale in modalità chiara e scura */
const INK = palette.navy;

/**
 * Avviso "Aggiornamento disponibile" in Home, se sullo store c'è una versione più nuova di quella installata.
 * Una volta per apertura dell'app; rimandato, la stessa versione torna dopo un giorno.
 * Come la pubblicità non blocca l'app: solo il riquadro riceve i tocchi.
 * onAperto: mentre è aperto la pubblicità aspetta.
 */
export function UpdatePopup({ onAperto }: { onAperto?: (aperto: boolean) => void }) {
  const { loading } = useData();
  const pathname = usePathname();
  const [trovato, setTrovato] = useState<Aggiornamento | null>(null);
  const [mostra, setMostra] = useState<Aggiornamento | null>(null);
  const [anim] = useState(() => new Animated.Value(0));
  const proposto = useRef(false);

  // la ricerca parte subito, la finestra aspetta la Home
  useEffect(() => {
    let attivo = true;
    (async () => {
      const a = await cercaAggiornamento();
      if (!a || !attivo) return;
      const rimandato = await loadJSON<{ versione: string; at: number }>(K_RIMANDATO);
      if (rimandato?.versione === a.versione && Date.now() - rimandato.at < PAUSA) return;
      if (attivo) setTrovato(a);
    })();
    return () => { attivo = false; };
  }, []);

  const pronto = !!trovato && !loading && pathname === '/';
  useEffect(() => {
    if (!pronto || proposto.current) return;
    const t = setTimeout(() => {
      proposto.current = true;
      setMostra(trovato);
    }, FIRST_DELAY);
    return () => clearTimeout(t);
  }, [pronto, trovato]);

  useEffect(() => {
    onAperto?.(!!mostra);
    if (mostra) Animated.spring(anim, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 6 }).start();
  }, [mostra, anim, onAperto]);

  if (!mostra) return null;
  const chiudi = (rimanda: boolean) => {
    if (rimanda) saveJSON(K_RIMANDATO, { versione: mostra.versione, at: Date.now() });
    Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMostra(null));
  };
  const aggiorna = () => {
    apriStore(mostra);
    chiudi(false);
  };

  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: space.lg, opacity: anim }}>
      <Animated.View accessibilityRole="alert" style={{
        width: '100%', maxWidth: 340, borderRadius: 22, backgroundColor: palette.gold, padding: space.md, gap: space.md,
        transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
      }}>
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', paddingRight: space.lg }}>
          <CircleArrowUp size={40} color={INK} strokeWidth={1.8} />
          <View style={{ flex: 1, gap: space.xs }}>
            <Txt display w={900} size={18} color={INK}>Aggiornamento disponibile</Txt>
            <Txt size={12.5} color={INK} style={{ lineHeight: 17 }}>
              È uscita la versione {mostra.versione} dell’app: aggiornala per avere le ultime novità e correzioni.
            </Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Pressy onPress={aggiorna} scaleTo={0.96} accessibilityRole="link" accessibilityLabel="Aggiorna dallo store"
            style={{ flex: 1, height: 40, borderRadius: 20, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }}>
            <Txt w={800} size={14} color={palette.gold}>Aggiorna</Txt>
          </Pressy>
          <Pressy onPress={() => chiudi(true)} scaleTo={0.96} accessibilityRole="button"
            style={{ flex: 1, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: INK, alignItems: 'center', justifyContent: 'center' }}>
            <Txt w={800} size={14} color={INK}>Più tardi</Txt>
          </Pressy>
        </View>
        <Pressy onPress={() => chiudi(true)} scaleTo={0.85} hitSlop={8} accessibilityRole="button" accessibilityLabel="Chiudi"
          style={{ position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(6,26,58,0.12)' }}>
          <X size={15} color={INK} />
        </Pressy>
      </Animated.View>
    </Animated.View>
  );
}
