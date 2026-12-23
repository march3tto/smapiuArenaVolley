import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { HiddenScore } from './HiddenScore';
import { TeamBadge } from './TeamBadge';
import { Txt } from './Txt';
import { fetchGiornata } from '@/lib/api';
import { longDate, timeOf } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { LeagueGame } from '@/types';
import { NevePosata, useSpazioNeve } from './natale/NevePosata';

/** Colonne dei parziali: sempre cinque, così i set restano allineati fra tutte le gare */
const SETS = [1, 2, 3, 4, 5];
const SET_W = 22;
const WON_W = 20;

/** Gare di un giorno: giorno (es. "sabato 28 novembre") e gare in ordine di ora */
export interface GiornoGare { day: string; list: LeagueGame[] }

/**
 * Le altre gare della giornata (senza la nostra), raggruppate per giorno e in ordine di data e ora.
 * days null finché la lettura non arriva (o se è fallita: error); giornata null: niente lettura.
 */
export function useAltrePartite(giornata: number | null, girone: string): { days: GiornoGare[] | null; error: boolean } {
  const [res, setRes] = useState<{ key: string; days: GiornoGare[] | null; error: boolean } | null>(null);
  const key = `${giornata}|${girone}`;
  useEffect(() => {
    if (giornata == null) return;
    let alive = true;
    fetchGiornata(giornata, girone).then(
      (list) => { if (alive) setRes({ key, days: byDay(list.filter((g) => g.matchId == null)), error: false }); },
      () => { if (alive) setRes({ key, days: null, error: true }); },
    );
    return () => {
      alive = false;
    };
  }, [giornata, girone, key]);
  return res?.key === key ? { days: res.days, error: res.error } : { days: null, error: false };
}

/**
 * Pagina "Le altre partite" della card "Partita conclusa" in home: le gare di un giorno come un tabellone, due righe per
 * gara, una per squadra, con stemma, nome intero (va a capo se lungo), set vinti e parziali; in evidenza la vincente e il
 * punteggio più alto di ogni set. Una pagina per giorno; senza giorno mostra caricamento, errore o nessuna gara.
 */
export function GiornataMini({ day, error }: { day?: GiornoGare | null; error?: boolean }) {
  const { c } = useTheme();
  const spazioNeve = useSpazioNeve();
  // bordo giallo come la card della diretta
  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1.5, borderColor: 'rgba(255,213,3,0.55)', padding: space.md, paddingTop: space.md + spazioNeve, gap: space.md }}>
      <NevePosata />
      {/* titolo con il giorno delle gare, sotto l'intestazione delle colonne dei set */}
      <View style={{ gap: space.sm }}>
        <Txt w={600} size={13} color="muted" numberOfLines={1}>Le altre partite{day ? ` · ${day.day}` : ''}</Txt>
        {day ? <SetsHeader /> : null}
      </View>
      {day ? (
        <View style={{ gap: space.md }}>
          {day.list.map((g) => <Game key={g.id} g={g} />)}
        </View>
      ) : error ? (
        <Txt size={12.5} color="muted" center>Risultati non disponibili al momento.</Txt>
      ) : day === null ? (
        <ActivityIndicator color={c.accent} style={{ marginTop: space.md }} />
      ) : (
        <Txt size={12.5} color="muted" center>Nessun&apos;altra partita in questa giornata.</Txt>
      )}
    </View>
  );
}

/** Gare in ordine di data e ora, raggruppate per giorno (es. "sabato 28 novembre") */
function byDay(games: LeagueGame[]): GiornoGare[] {
  const out: GiornoGare[] = [];
  for (const g of [...games].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    const day = longDate(g.date);
    const last = out[out.length - 1];
    if (last?.day === day) last.list.push(g);
    else out.push({ day, list: [g] });
  }
  return out;
}

/**
 * Intestazione del tabellone: titolo a sinistra, sopra le colonne "SET" (set vinti) e numeri dei parziali.
 * current: indice del set in corso (diretta), il suo numero in giallo
 */
export function SetsHeader({ title, current }: { title?: string; current?: number | null }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Txt w={600} size={13} color="muted" style={{ flex: 1 }}>{title ?? ''}</Txt>
      <Txt w={700} size={10} color="muted" center style={{ width: WON_W, letterSpacing: 0.4 }}>SET</Txt>
      <View style={{ flexDirection: 'row', gap: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {SETS.map((n, i) => <Txt key={n} w={i === current ? 800 : 600} size={10} color={i === current ? 'accent' : 'muted'} center style={{ width: SET_W }}>{n}</Txt>)}
      </View>
    </View>
  );
}

function Game({ g }: { g: LeagueGame }) {
  const { c } = useTheme();
  const played = g.status === 'finished';
  const playing = g.status === 'live';
  const hasScore = (played || playing) && g.homeSets != null && g.awaySets != null;
  const sets = hasScore ? g.sets ?? [] : [];
  const note = playing ? 'in corso' : g.status === 'postponed' ? 'rinviata' : !hasScore ? timeOf(g.date) : null;
  const label = `${g.home} ${hasScore ? `${g.homeSets} a ${g.awaySets}` : 'contro'} ${g.away}`
    + (sets.length ? `, parziali ${sets.map((s) => `${s.home}-${s.away}`).join(', ')}` : '') + (note ? `, ${note}` : '');
  return (
    <View accessible accessibilityLabel={label} style={{ gap: 6, paddingTop: space.md, borderTopWidth: 1, borderTopColor: c.line }}>
      <TeamLine name={g.home} logo={g.homeLogo} won={g.homeSets} lost={g.awaySets} sets={sets.map((s) => [s.home, s.away])} hasScore={hasScore} final={played} />
      <TeamLine name={g.away} logo={g.awayLogo} won={g.awaySets} lost={g.homeSets} sets={sets.map((s) => [s.away, s.home])} hasScore={hasScore} final={played} />
      {note ? <Txt size={11} color={playing ? 'live' : 'muted'} style={{ paddingLeft: 22 + space.sm }}>{note}</Txt> : null}
    </View>
  );
}

/**
 * Riga di una squadra nel tabellone: stemma, nome intero, set vinti e i parziali (suo punteggio per set).
 * noLogo: senza stemma, solo il nome; noWon: colonna dei set vinti vuota (es. prima pagina della card e diretta, dove
 * squadre e set vinti si leggono già sopra). current: indice del set in corso (punteggio in giallo, nessuna vincitrice);
 * hidden: punteggi coperti (video della diretta aperto).
 */
export function TeamLine({ name, logo, won, lost, sets, hasScore, final, noLogo, noWon, current, hidden }: {
  name: string; logo?: LeagueGame['homeLogo']; won?: number | null; lost?: number | null; sets: [number, number][]; hasScore: boolean; final: boolean;
  noLogo?: boolean; noWon?: boolean; current?: number | null; hidden?: boolean;
}) {
  const { c } = useTheme();
  // a partita finita la perdente si attenua; in corso nessuna
  const winner = final && hasScore && (won ?? 0) > (lost ?? 0);
  const dim = final && hasScore && !winner;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {noLogo ? null : <TeamBadge name={name} logo={logo} size={22} />}
      <Txt w={winner ? 800 : 600} size={12.5} color={dim ? 'muted' : undefined} style={{ flex: 1, minWidth: 0 }}>{name}</Txt>
      <Txt w={800} display size={17} center tnum color={dim ? 'muted' : undefined} style={{ width: WON_W }}>{hasScore && !noWon ? won : ''}</Txt>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {SETS.map((n, i) => {
          const s = sets[i];
          if (s && hidden) return <View key={n} style={{ width: SET_W, alignItems: 'center' }}><HiddenScore width={18} height={16} radius={4} /></View>;
          const live = i === current;
          const best = !!s && !live && s[0] > s[1];
          return (
            <Txt key={n} w={best || live ? 800 : 500} size={12} center tnum color={live ? 'accent' : best ? c.text : 'muted'} style={{ width: SET_W }}>{s ? s[0] : ''}</Txt>
          );
        })}
      </View>
    </View>
  );
}
