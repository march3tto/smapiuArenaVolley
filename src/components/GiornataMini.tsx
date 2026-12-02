import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { TeamBadge } from './TeamBadge';
import { Txt } from './Txt';
import { fetchGiornata } from '@/lib/api';
import { longDate, timeOf } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { LeagueGame } from '@/types';

/** Colonne dei parziali: sempre cinque, così i set restano allineati fra tutte le gare */
const SETS = [1, 2, 3, 4, 5];
const SET_W = 22;
const WON_W = 20;

/**
 * Le altre gare della giornata (senza la nostra), come un tabellone: due righe per gara, una per squadra, con stemma,
 * nome intero (va a capo se lungo), set vinti e parziali; in evidenza la vincente e il punteggio più alto di ogni set.
 * Gare per giorno, in ordine di data e ora. Seconda pagina della card "Partita conclusa" in home.
 */
export function GiornataMini({ giornata, girone }: { giornata: number; girone: string }) {
  const { c } = useTheme();
  const [games, setGames] = useState<LeagueGame[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchGiornata(giornata, girone).then(
      (list) => { if (alive) { setGames(list.filter((g) => g.matchId == null)); setError(false); } },
      () => { if (alive) setError(true); },
    );
    return () => {
      alive = false;
    };
  }, [giornata, girone]);

  // bordo giallo come la card della diretta
  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1.5, borderColor: 'rgba(255,213,3,0.55)', padding: space.md, gap: space.md }}>
      <SetsHeader title="Le altre partite" />
      {games == null ? (
        error ? <Txt size={12.5} color="muted" center>Risultati non disponibili al momento.</Txt> : <ActivityIndicator color={c.accent} style={{ marginTop: space.md }} />
      ) : games.length ? (
        byDay(games).map(({ day, list }) => (
          <View key={day} style={{ gap: space.md }}>
            {/* giorno della gara: le gare non ancora giocate mostrano poi l'orario */}
            <Txt w={700} size={11} color="muted" style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>{day}</Txt>
            {list.map((g) => <Game key={g.id} g={g} />)}
          </View>
        ))
      ) : (
        <Txt size={12.5} color="muted" center>Nessun&apos;altra partita in questa giornata.</Txt>
      )}
    </View>
  );
}

/** Gare in ordine di data e ora, raggruppate per giorno (es. "sabato 28 novembre") */
function byDay(games: LeagueGame[]): { day: string; list: LeagueGame[] }[] {
  const out: { day: string; list: LeagueGame[] }[] = [];
  for (const g of [...games].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    const day = longDate(g.date);
    const last = out[out.length - 1];
    if (last?.day === day) last.list.push(g);
    else out.push({ day, list: [g] });
  }
  return out;
}

/** Intestazione del tabellone: titolo a sinistra, sopra le colonne "SET" (set vinti) e numeri dei parziali */
export function SetsHeader({ title, bare }: { title?: string; bare?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {bare ? null : <Txt w={600} size={13} color="muted" style={{ flex: 1 }}>{title ?? ''}</Txt>}
      <Txt w={700} size={10} color="muted" center style={{ width: WON_W, letterSpacing: 0.4 }}>SET</Txt>
      <View style={{ flexDirection: 'row', gap: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {SETS.map((n) => <Txt key={n} w={600} size={10} color="muted" center style={{ width: SET_W }}>{n}</Txt>)}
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
 * bare: solo set vinti e parziali, senza stemma e nome (la squadra si legge già sopra, es. prima pagina della card)
 */
export function TeamLine({ name, logo, won, lost, sets, hasScore, final, bare }: {
  name: string; logo?: LeagueGame['homeLogo']; won?: number | null; lost?: number | null; sets: [number, number][]; hasScore: boolean; final: boolean; bare?: boolean;
}) {
  const { c } = useTheme();
  // a partita finita la perdente si attenua; in corso nessuna
  const winner = final && hasScore && (won ?? 0) > (lost ?? 0);
  const dim = final && hasScore && !winner;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {bare ? null : (
        <>
          <TeamBadge name={name} logo={logo} size={22} />
          <Txt w={winner ? 800 : 600} size={12.5} color={dim ? 'muted' : undefined} style={{ flex: 1, minWidth: 0 }}>{name}</Txt>
        </>
      )}
      <Txt w={800} display size={17} center tnum color={dim ? 'muted' : undefined} style={{ width: WON_W }}>{hasScore ? won : ''}</Txt>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {SETS.map((n, i) => {
          const s = sets[i];
          const best = !!s && s[0] > s[1];
          return (
            <Txt key={n} w={best ? 800 : 500} size={12} center tnum color={best ? c.text : 'muted'} style={{ width: SET_W }}>{s ? s[0] : ''}</Txt>
          );
        })}
      </View>
    </View>
  );
}
