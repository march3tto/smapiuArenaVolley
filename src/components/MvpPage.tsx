import { View } from 'react-native';
import { FireworksIcon } from './FireworksIcon';
import { Txt } from './Txt';
import { US } from '@/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import type { Match, MatchMvp } from '@/types';
import { NevePosata, useSpazioNeve } from './natale/NevePosata';

/**
 * Pagina MVP della card "Partita conclusa" in home (seconda del carosello): titolo come "Partita conclusa", al centro
 * della pagina nome e numero, squadra, voti e sotto i fuochi d'artificio grandi.
 */
export function MvpPage({ match: m, mvp }: { match: Match; mvp: MatchMvp }) {
  const { c } = useTheme();
  const spazioNeve = useSpazioNeve();
  const homeIsUs = m.homeAway === 'casa';
  const us = m.usName ?? US;
  const team = (side: 'us' | 'opp') => (side === 'us' ? us : m.opponent);
  const shared = mvp.players.length > 1;
  const names = mvp.players.map((p) => `${p.name}${p.number != null ? ` #${p.number}` : ''}`).join(' · ');
  // squadre delle vincitrici, una volta sola (l'MVP condivisa può essere di entrambe), casa prima
  const teams = [...new Set(mvp.players.map((p) => team(p.side)))]
    .sort((a, b) => Number(b === (homeIsUs ? us : m.opponent)) - Number(a === (homeIsUs ? us : m.opponent))).join(' · ');
  const votes = `${mvp.votes}/${mvp.total} ${mvp.total === 1 ? 'voto' : 'voti'} in app${shared ? ', ciascuna' : ''}`;
  const title = shared ? 'MVP CONDIVISA' : 'MVP DEL PUBBLICO';

  // bordo giallo come la card della diretta
  return (
    <View accessible accessibilityLabel={`${title}: ${mvp.players.map((p) => `${p.name}, ${team(p.side)}`).join('; ')}, ${votes}`}
      style={{ flex: 1, borderRadius: 22, backgroundColor: c.card, borderWidth: 1.5, borderColor: 'rgba(255,213,3,0.55)', padding: space.md, paddingTop: space.md + spazioNeve, gap: space.md }}>
      <NevePosata />
      <Txt w={800} size={12} center style={{ letterSpacing: 0.6 }}>{title}</Txt>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm }}>
        <Txt w={800} size={22} display={false} center numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{names}</Txt>
        <Txt w={600} size={14} color="muted" center numberOfLines={1}>{teams}</Txt>
        <Txt w={800} size={14} center tnum style={{ marginTop: space.xs }}>{votes}</Txt>
        <FireworksIcon size={56} />
      </View>
    </View>
  );
}
