import { View } from 'react-native';
import { FireworksIcon } from './FireworksIcon';
import { Txt } from './Txt';
import { space } from '@/theme/colors';
import type { MatchMvp } from '@/types';

/** MVP votata in app: fuochi d'artificio, nome (o nomi, se condivisa) con il numero di maglia, squadra e voti sul totale */
export function MvpLine({ mvp, homeName, awayName, homeIsUs }: { mvp: MatchMvp; homeName: string; awayName: string; homeIsUs: boolean }) {
  const team = (side: 'us' | 'opp') => ((side === 'us') === homeIsUs ? homeName : awayName);
  const names = mvp.players.map((p) => `${p.name}${p.number != null ? ` #${p.number}` : ''}`).join(' · ');
  // squadre delle vincitrici, una volta sola (l'MVP condivisa può essere di entrambe)
  const teams = [...new Set(mvp.players.map((p) => team(p.side)))].join(' · ');
  const votes = `${mvp.votes}/${mvp.total} ${mvp.total === 1 ? 'voto' : 'voti'}${mvp.players.length > 1 ? ' ciascuna' : ''}`;
  return (
    <View accessible accessibilityLabel={`${mvp.players.length > 1 ? 'MVP condivisa' : 'MVP'}: ${mvp.players.map((p) => `${p.name}, ${team(p.side)}`).join('; ')}, ${votes}`}
      style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <FireworksIcon size={20} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w={800} size={10.5} color="muted" style={{ letterSpacing: 0.6 }}>{mvp.players.length > 1 ? 'MVP CONDIVISA' : 'MVP DEL PUBBLICO'}</Txt>
        <Txt w={800} size={13} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{names}</Txt>
        <Txt size={11.5} color="muted" numberOfLines={1}>{teams}</Txt>
      </View>
      <Txt w={700} size={12} tnum>{votes}</Txt>
    </View>
  );
}
