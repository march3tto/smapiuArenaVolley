import { View } from 'react-native';
import { CircleCheck } from 'lucide-react-native';
import { MatchTeam, MvpLine } from './MatchRow';
import { Txt } from './Txt';
import { US } from '@/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { Match, MatchMvp } from '@/types';

/**
 * Prima pagina della card "Partita conclusa" in home: "Partita conclusa" in testa (senza sfondo), stemmi con il risultato,
 * i parziali su una riga e l'MVP votata, separati da una linea.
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

  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, padding: space.md, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
        <CircleCheck size={13} color={c.ok} strokeWidth={2.5} />
        <Txt w={800} size={12} style={{ letterSpacing: 0.6 }}>PARTITA CONCLUSA</Txt>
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

      {sets.length > 0 && hasScore ? (
        <>
          <Divider />
          {/* parziali su una riga (casa–ospite), in grassetto il punteggio più alto di ogni set */}
          <View accessible accessibilityLabel={`Parziali: ${sets.map((x) => `${x[0]}-${x[1]}`).join(', ')}`}
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.md, rowGap: space.xs }}>
            {sets.map(([h, a], i) => (
              <View key={i} style={{ flexDirection: 'row' }}>
                <Txt w={h > a ? 800 : 500} size={14} tnum color={h > a ? c.text : 'muted'}>{h}</Txt>
                <Txt w={500} size={14} color="muted">-</Txt>
                <Txt w={a > h ? 800 : 500} size={14} tnum color={a > h ? c.text : 'muted'}>{a}</Txt>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {mvp ? (
        <>
          <Divider />
          <MvpLine mvp={mvp} homeName={homeName} awayName={awayName} homeIsUs={homeIsUs} />
        </>
      ) : null}
    </View>
  );
}

/** Linea sottile tra risultato, tabellone dei set e MVP */
function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.line }} />;
}
