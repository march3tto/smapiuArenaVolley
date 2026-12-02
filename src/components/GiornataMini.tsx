import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { TeamBadge } from './TeamBadge';
import { Txt } from './Txt';
import { fetchGiornata } from '@/lib/api';
import { timeOf } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { LeagueGame } from '@/types';

/**
 * Le altre gare della giornata (senza la nostra), una riga ciascuna: casa, risultato in set, ospite.
 * Seconda pagina della card "Partita conclusa" in home.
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

  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, padding: space.md, gap: space.sm }}>
      <Txt w={600} size={13} color="muted" center>{giornata}ª giornata · le altre partite</Txt>
      {games == null ? (
        error ? <Txt size={12.5} color="muted" center>Risultati non disponibili al momento.</Txt> : <ActivityIndicator color={c.accent} style={{ marginTop: space.md }} />
      ) : games.length ? (
        <View style={{ gap: space.sm }}>
          {games.map((g) => <Row key={g.id} g={g} />)}
        </View>
      ) : (
        <Txt size={12.5} color="muted" center>Nessun&apos;altra partita in questa giornata.</Txt>
      )}
    </View>
  );
}

function Row({ g }: { g: LeagueGame }) {
  const { c } = useTheme();
  const played = g.status === 'finished';
  const playing = g.status === 'live';
  const hasScore = (played || playing) && g.homeSets != null && g.awaySets != null;
  const homeWon = played && hasScore && g.homeSets! > g.awaySets!;
  const awayWon = played && hasScore && g.awaySets! > g.homeSets!;
  const label = `${g.home} ${hasScore ? `${g.homeSets} a ${g.awaySets}` : 'contro'} ${g.away}${playing ? ', in corso' : g.status === 'postponed' ? ', rinviata' : ''}`;
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.xs }}>
        <Txt w={homeWon ? 800 : 600} size={12} numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>{g.home}</Txt>
        <TeamBadge name={g.home} logo={g.homeLogo} size={22} />
      </View>
      <View style={{ minWidth: 52, alignItems: 'center' }}>
        {hasScore ? (
          <Txt w={800} size={14} tnum color={playing ? c.live : undefined}>{g.homeSets} – {g.awaySets}</Txt>
        ) : (
          <Txt w={600} size={12} color="muted" tnum>{g.status === 'postponed' ? 'rinv.' : timeOf(g.date)}</Txt>
        )}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <TeamBadge name={g.away} logo={g.awayLogo} size={22} />
        <Txt w={awayWon ? 800 : 600} size={12} numberOfLines={1} style={{ flexShrink: 1 }}>{g.away}</Txt>
      </View>
    </View>
  );
}
