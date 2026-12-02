import { View } from 'react-native';
import { CircleCheck } from 'lucide-react-native';
import { SetsHeader, TeamLine } from './GiornataMini';
import { MatchTeam, MvpLine } from './MatchRow';
import { Txt } from './Txt';
import { US } from '@/constants';
import { longDate, timeOf } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { Match, MatchMvp } from '@/types';

/**
 * Prima pagina della card "Partita conclusa" in home: "Partita conclusa" e campionato in testa (senza sfondo), data,
 * stemmi con il risultato, i set a tabellone come nella seconda pagina (righe di GiornataMini) e l'MVP votata.
 */
export function FinishedMatchCard({ match: m, mvp }: { match: Match; mvp: MatchMvp | null }) {
  const { c } = useTheme();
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
  const season = m.season || m.competition?.name || 'Campionato';

  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, padding: space.md, gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <CircleCheck size={13} color={c.ok} strokeWidth={2.5} />
            <Txt w={800} size={12} style={{ letterSpacing: 0.6 }}>PARTITA CONCLUSA</Txt>
          </View>
          <Txt w={600} size={12.5} color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{season}</Txt>
        </View>
        <Txt w={600} size={13} color="muted" center>{longDate(m.date)} · {timeOf(m.date)}</Txt>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <MatchTeam name={homeName} logo={homeLogo} />
        <View style={{ minWidth: 72, alignItems: 'center' }}>
          {hasScore ? (
            <>
              <Txt w={800} size={22} tnum style={{ letterSpacing: 0.5 }}>{homeSets} – {awaySets}</Txt>
              <View style={{ marginTop: space.xs, paddingHorizontal: space.sm, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: won ? 'rgba(61,220,151,0.18)' : 'rgba(255,122,136,0.18)' }}>
                <Txt w={800} size={11} color={won ? 'ok' : 'danger'}>{won ? 'Vinta' : 'Persa'}</Txt>
              </View>
            </>
          ) : null}
        </View>
        <MatchTeam name={awayName} logo={awayLogo} />
      </View>

      {sets.length && hasScore ? (
        <View accessible accessibilityLabel={`Parziali: ${sets.map((s) => `${s[0]}-${s[1]}`).join(', ')}`} style={{ gap: 6 }}>
          <SetsHeader />
          <TeamLine name={homeName} logo={homeLogo} won={homeSets} lost={awaySets} sets={sets} hasScore final />
          <TeamLine name={awayName} logo={awayLogo} won={awaySets} lost={homeSets} sets={sets.map(([a, b]) => [b, a] as [number, number])} hasScore final />
        </View>
      ) : null}

      {mvp ? <MvpLine mvp={mvp} homeName={homeName} awayName={awayName} homeIsUs={homeIsUs} /> : null}
    </View>
  );
}
