import { View } from 'react-native';
import { CircleCheck } from 'lucide-react-native';
import { AnimatedNumber } from './AnimatedNumber';
import { SetsHeader, TeamLine } from './GiornataMini';
import { MatchTeam } from './MatchRow';
import { NevePosata, useSpazioNeve } from './natale/NevePosata';
import { Txt } from './Txt';
import { US } from '@/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { Match } from '@/types';

/**
 * Prima pagina della card "Partita conclusa" in home: "Partita conclusa" in testa (senza sfondo), stemmi con il risultato,
 * il tabellone dei parziali (l'MVP ha la sua pagina, MvpPage).
 */
export function FinishedMatchCard({ match: m }: { match: Match }) {
  const { c } = useTheme();
  const spazioNeve = useSpazioNeve();
  const homeIsUs = m.homeAway === 'casa';
  const homeName = homeIsUs ? m.usName ?? US : m.opponent;
  const awayName = homeIsUs ? m.opponent : m.usName ?? US;
  const homeLogo = homeIsUs ? null : m.opponentLogo;
  const awayLogo = homeIsUs ? m.opponentLogo : null;
  const our = m.ourSets ?? null;
  const opp = m.oppSets ?? null;
  const hasScore = our != null && opp != null;
  const homeSets = homeIsUs ? our : opp;
  const awaySets = homeIsUs ? opp : our;
  const won = hasScore && our > opp;
  // parziali dal punto di vista della squadra di casa
  const sets = (m.sets ?? []).map((s) => (homeIsUs ? [s.our, s.opp] : [s.opp, s.our]) as [number, number]);

  const campionato = m.competition?.name || m.season || null;
  const header = [campionato, m.giornata != null ? `${m.giornata}ª giornata` : null].filter(Boolean).join(' · ');

  // bordo giallo come la card della diretta
  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1.5, borderColor: 'rgba(255,213,3,0.55)', padding: space.md, paddingTop: space.md + spazioNeve, gap: space.md }}>
      <NevePosata />
      {/* intestazione: stato partita · campionato · giornata */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
        <CircleCheck size={13} color={c.ok} strokeWidth={2.5} />
        <Txt w={800} size={12} style={{ letterSpacing: 0.6 }}>PARTITA CONCLUSA</Txt>
        {header ? <Txt w={600} size={12.5} color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>· {header}</Txt> : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <MatchTeam name={homeName} logo={homeLogo} />
        <View style={{ minWidth: 72, alignItems: 'center' }}>
          {hasScore ? (
            <>
              {/* set vinti con lo stesso carattere e misura dei punti del set in corso nella card della diretta */}
              <View accessible accessibilityLabel={`${homeSets} a ${awaySets}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <AnimatedNumber value={homeSets ?? 0} size={44} />
                <Txt w={800} size={36}>-</Txt>
                <AnimatedNumber value={awaySets ?? 0} size={44} />
              </View>
              <View style={{ marginTop: space.xs, paddingHorizontal: space.sm, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: won ? 'rgba(61,220,151,0.18)' : 'rgba(255,122,136,0.18)' }}>
                <Txt w={800} size={11} color={won ? 'ok' : 'danger'}>{won ? 'Vinta' : 'Persa'}</Txt>
              </View>
            </>
          ) : null}
        </View>
        <MatchTeam name={awayName} logo={awayLogo} />
      </View>

      {sets.length > 0 && hasScore ? (
        <>
          {/* tabellone dei set come nelle altre partite, allineato a destra: nome della squadra e parziali (stemmi e set vinti
              sono sopra, la colonna SET resta vuota), casa sopra; una linea tra intestazione e righe */}
          <View accessible accessibilityLabel={`Parziali: ${sets.map((x) => `${x[0]}-${x[1]}`).join(', ')}`} style={{ gap: 6 }}>
            <SetsHeader />
            <View style={{ height: 1, backgroundColor: c.line }} />
            <TeamLine noLogo noWon name={homeName} won={homeSets} lost={awaySets} sets={sets} hasScore final />
            <TeamLine noLogo noWon name={awayName} won={awaySets} lost={homeSets} sets={sets.map(([x, y]) => [y, x] as [number, number])} hasScore final />
          </View>
        </>
      ) : null}

    </View>
  );
}
