import { View } from 'react-native';
import { CircleCheck } from 'lucide-react-native';
import { FireworksIcon } from './FireworksIcon';
import { MatchTeam } from './MatchRow';
import { Txt } from './Txt';
import { US } from '@/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { Match, MatchMvp } from '@/types';

/**
 * Prima pagina della card "Partita conclusa" in home: "Partita conclusa" in testa (senza sfondo), stemmi con il risultato,
 * i parziali su una riga e, sotto una linea, l'MVP votata.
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

  const campionato = m.competition?.name || m.season || null;
  const header = [campionato, m.giornata != null ? `${m.giornata}ª giornata` : null].filter(Boolean).join(' · ');

  // bordo giallo come la card della diretta
  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1.5, borderColor: 'rgba(255,213,3,0.55)', padding: space.md, gap: space.md }}>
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
          <MvpBlock mvp={mvp} team={(side) => ((side === 'us') === homeIsUs ? homeName : awayName)} />
        </>
      ) : null}
    </View>
  );
}

/** MVP votata: titolo come "Partita conclusa" con i fuochi d'artificio multicolore a sinistra, poi nome e numero, squadra e sotto i voti, tutto al centro */
function MvpBlock({ mvp, team }: { mvp: MatchMvp; team: (side: 'us' | 'opp') => string }) {
  const shared = mvp.players.length > 1;
  const names = mvp.players.map((p) => `${p.name}${p.number != null ? ` #${p.number}` : ''}`).join(' · ');
  const teams = [...new Set(mvp.players.map((p) => team(p.side)))].join(' · ');
  const votes = `${mvp.votes}/${mvp.total} ${mvp.total === 1 ? 'voto' : 'voti'}${shared ? ' ciascuna' : ''}`;
  return (
    <View accessible accessibilityLabel={`${shared ? 'MVP condivisa' : 'MVP del match'}: ${mvp.players.map((p) => `${p.name}, ${team(p.side)}`).join('; ')}, ${votes}`}
      style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
        <FireworksIcon size={16} />
        <Txt w={800} size={12} style={{ letterSpacing: 0.6 }}>{shared ? 'MVP CONDIVISA' : 'MVP DEL MATCH'}</Txt>
      </View>
      <Txt w={800} size={19.5} display={false} center numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} style={{ marginTop: space.xs }}>{names}</Txt>
      <Txt w={600} size={13} color="muted" center numberOfLines={1}>{teams}</Txt>
      <Txt w={700} size={13} center tnum>{votes}</Txt>
    </View>
  );
}

/** Linea sottile tra i parziali e l'MVP */
function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.line }} />;
}
