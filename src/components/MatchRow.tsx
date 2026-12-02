import { useState } from 'react';
import { View } from 'react-native';
import { Bus, House } from 'lucide-react-native';
import { FireworksIcon } from './FireworksIcon';
import { HiddenScore } from './HiddenScore';
import { LiveDot } from './LiveDot';
import { Pressy } from './Pressy';
import { TeamBadge } from './TeamBadge';
import { Txt } from './Txt';
import { US } from '@/constants';
import { longDate, timeOf } from '@/lib/format';
import { useScoreHidden } from '@/store/PlayerProvider';
import { useTheme } from '@/theme/ThemeProvider';
import type { Match, MatchMvp } from '@/types';
import { palette, space } from '@/theme/colors';

interface Props {
  match: Match;
  /** Punteggio set della diretta (se live) */
  liveSets?: { our: number; opp: number };
  /** Tocco sulla card: diretta se è live, altrimenti tutte le gare della giornata */
  onPress?: () => void;
  /** false: card semplice, senza matrice, perforazione e tacche del biglietto (es. partita conclusa in home) */
  ticket?: boolean;
  /** false: senza la riga casa/trasferta con la sede (es. partita conclusa in home) */
  venue?: boolean;
}

/** Riga partita: giornata e andata/ritorno in verticale a sinistra (se presente), data e ora centrate, stemmi, risultato, parziali e MVP votata */
export function MatchRow({ match: m, liveSets, onPress, ticket = true, venue = true }: Props) {
  const { c } = useTheme();
  const homeIsUs = m.homeAway === 'casa';
  const homeName = homeIsUs ? US : m.opponent;
  const awayName = homeIsUs ? m.opponent : US;
  const live = m.status === 'live';
  // video della diretta aperto: il risultato della partita live resta coperto
  const hidden = useScoreHidden() && live;
  const played = m.status === 'finished';
  const our = live ? liveSets?.our ?? 0 : m.ourSets ?? null;
  const opp = live ? liveSets?.opp ?? 0 : m.oppSets ?? null;
  const hasScore = (played || live) && our != null && opp != null;
  const homeScore = homeIsUs ? our : opp;
  const awayScore = homeIsUs ? opp : our;
  const won = hasScore && (our ?? 0) > (opp ?? 0);
  const ritorno = m.phase === 'ritorno';
  // Amichevole = partita senza girone; una partita di campionato può non avere ancora il numero di giornata
  const friendly = m.giornata == null && !m.girone;
  const label = m.giornata != null ? `${m.giornata}ª giornata · ${ritorno ? 'ritorno' : 'andata'}` : m.season || (friendly ? 'Amichevole' : 'Campionato');
  // giornata: oro all'andata, blu al ritorno; stagione e amichevoli: colore fisso dal nome
  const stubColor = m.giornata != null ? (ritorno ? GIORNATA_COLORS.ritorno : GIORNATA_COLORS.andata) : seasonColor(label);
  const border = live ? 'rgba(255,77,94,0.45)' : c.line;

  return (
    <Pressy onPress={onPress} disabled={!onPress} scaleTo={0.98} style={{ flexDirection: 'row', borderRadius: 22, overflow: 'hidden', backgroundColor: c.card, borderWidth: 1, borderColor: border }}>
      {ticket ? <SeasonLabel label={label} col={stubColor} /> : null}

      {ticket ? <Perforation color={border} /> : null}

      <View style={{ flex: 1, padding: space.md, gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm }}>
          {live ? <LiveDot size={7} /> : null}
          <Txt w={600} size={13} color="muted" center>{longDate(m.date)} · {timeOf(m.date)}</Txt>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Team name={homeName} logo={homeIsUs ? null : m.opponentLogo} />
          <View style={{ minWidth: 72, alignItems: 'center' }}>
            {hidden ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                <HiddenScore width={22} height={26} radius={6} />
                <Txt w={800} size={22}>–</Txt>
                <HiddenScore width={22} height={26} radius={6} />
              </View>
            ) : hasScore ? (
              <>
                <Txt w={800} size={22} tnum style={{ letterSpacing: 0.5 }}>{homeScore} – {awayScore}</Txt>
                {played ? (
                  <View style={{ marginTop: space.xs, paddingHorizontal: space.sm, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: won ? 'rgba(61,220,151,0.18)' : 'rgba(255,122,136,0.18)' }}>
                    <Txt w={800} size={11} color={won ? 'ok' : 'danger'}>{won ? 'Vinta' : 'Persa'}</Txt>
                  </View>
                ) : null}
              </>
            ) : (
              <View accessibilityLabel="contro" style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill, borderWidth: 1, borderColor: c.line }}>
                <Txt w={800} size={12} color="accent" style={{ letterSpacing: -0.3 }}>VS</Txt>
              </View>
            )}
          </View>
          <Team name={awayName} logo={homeIsUs ? m.opponentLogo : null} />
        </View>

        <View style={{ alignItems: 'center', gap: space.sm }}>
          {venue ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              {homeIsUs ? <House size={12} color={c.accent} fill={c.accent} accessibilityLabel="In casa" /> : <Bus size={12} color={c.accent} accessibilityLabel="In trasferta" />}
              <Txt size={12.5} color="muted">{m.venue}</Txt>
            </View>
          ) : null}
          {m.sets && m.sets.length && played ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.xs }}>
              {m.sets.map((s, i) => {
                // come nelle gare della giornata: in grassetto il punteggio più alto, senza sfondo né bordo
                const w = s.our > s.opp;
                const ours = <Txt w={w ? 800 : 500} size={12} tnum>{s.our}</Txt>;
                const theirs = <Txt w={s.opp > s.our ? 800 : 500} size={12} tnum>{s.opp}</Txt>;
                return (
                  <View key={i} accessibilityLabel={`Set ${i + 1}: ${homeIsUs ? s.our : s.opp}–${homeIsUs ? s.opp : s.our}${w ? ', vinto' : ', perso'}`}
                    style={{ flexDirection: 'row', paddingHorizontal: space.sm - 2 }}>
                    {homeIsUs ? ours : theirs}
                    <Txt w={500} size={12}>–</Txt>
                    {homeIsUs ? theirs : ours}
                  </View>
                );
              })}
            </View>
          ) : null}
          {played && m.mvp ? <MvpLine mvp={m.mvp} homeName={homeName} awayName={awayName} homeIsUs={homeIsUs} /> : null}
        </View>
      </View>

      {/* tacche del biglietto ai due capi della perforazione */}
      {ticket ? (
        <>
          <Notch left={STUB_WIDTH} top border={border} />
          <Notch left={STUB_WIDTH} border={border} />
        </>
      ) : null}
    </Pressy>
  );
}

/** MVP votata in app: fuochi d'artificio, nome (o nomi, se condivisa) con il numero di maglia, squadra e voti sul totale */
function MvpLine({ mvp, homeName, awayName, homeIsUs }: { mvp: MatchMvp; homeName: string; awayName: string; homeIsUs: boolean }) {
  const team = (side: 'us' | 'opp') => ((side === 'us') === homeIsUs ? homeName : awayName);
  const names = mvp.players.map((p) => `${p.name}${p.number != null ? ` #${p.number}` : ''}`).join(' · ');
  // squadre delle vincitrici, una volta sola (l'MVP condivisa può essere di entrambe)
  const teams = [...new Set(mvp.players.map((p) => team(p.side)))].join(' · ');
  const votes = `${mvp.votes}/${mvp.total} ${mvp.total === 1 ? 'voto' : 'voti'}${mvp.players.length > 1 ? ' ciascuna' : ''}`;
  return (
    <View accessible accessibilityLabel={`${mvp.players.length > 1 ? 'MVP condivisa' : 'MVP'}: ${mvp.players.map((p) => `${p.name}, ${team(p.side)}`).join('; ')}, ${votes}`}
      style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <FireworksIcon size={20} color={palette.gold} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt w={800} size={10.5} color="muted" style={{ letterSpacing: 0.6 }}>{mvp.players.length > 1 ? 'MVP CONDIVISA' : 'MVP DEL MATCH'}</Txt>
        <Txt w={800} size={13} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{names}</Txt>
        <Txt size={11.5} color="muted" numberOfLines={1}>{teams}</Txt>
      </View>
      <Txt w={700} size={12} tnum>{votes}</Txt>
    </View>
  );
}

/** Colori delle etichette stagione: ogni stagione ne prende uno fisso in base al nome */
const SEASON_COLORS = [
  { fg: '#F2B800', bg: 'rgba(255,213,3,0.16)' },
  { fg: '#7FD8FF', bg: 'rgba(127,216,255,0.16)' },
  { fg: '#3DDC97', bg: 'rgba(61,220,151,0.16)' },
  { fg: '#FF8A9A', bg: 'rgba(255,138,154,0.16)' },
  { fg: '#C9A2FF', bg: 'rgba(201,162,255,0.16)' },
  { fg: '#FFA94D', bg: 'rgba(255,169,77,0.16)' },
];

const GIORNATA_COLORS = {
  andata: { fg: '#F2B800', bg: 'rgba(255,213,3,0.16)' },
  ritorno: { fg: '#7C9BFF', bg: 'rgba(124,155,255,0.18)' },
};

function seasonColor(label: string) {
  let h = 0;
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0;
  return SEASON_COLORS[h % SEASON_COLORS.length];
}

const STUB_WIDTH = 40;
const NOTCH = 16;

/** Linea tratteggiata tra matrice e biglietto */
function Perforation({ color }: { color: string }) {
  return (
    <View style={{ width: 1.5 }}>
      {/* assoluta: i trattini non devono contribuire all'altezza della card */}
      <View style={{ position: 'absolute', top: NOTCH / 2 + 3, bottom: NOTCH / 2 + 3, left: 0, right: 0, gap: space.xs, overflow: 'hidden' }}>
        {Array.from({ length: 40 }, (_, i) => (
          <View key={i} style={{ height: 5, backgroundColor: color }} />
        ))}
      </View>
    </View>
  );
}

/** Semicerchio "ritagliato" dal bordo della card, sopra o sotto la perforazione */
function Notch({ left, top, border }: { left: number; top?: boolean; border: string }) {
  const { c } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute', left: left + 0.75 - NOTCH / 2, [top ? 'top' : 'bottom']: -NOTCH / 2 - 1,
        width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2, backgroundColor: c.bg, borderWidth: 1, borderColor: border,
      }}
    />
  );
}

/** Matrice del biglietto con giornata o stagione scritta in verticale: occupa l'altezza della card senza allungarla */
function SeasonLabel({ label, col }: { label: string; col: { fg: string; bg: string } }) {
  const [h, setH] = useState(0);
  return (
    <View
      onLayout={(e) => setH(e.nativeEvent.layout.height)}
      accessibilityLabel={label}
      style={{ width: STUB_WIDTH, backgroundColor: col.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
    >
      {h ? (
        <View style={{ position: 'absolute', width: h - NOTCH - 12, height: STUB_WIDTH, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-90deg' }] }}>
          <Txt w={800} size={10.5} color={col.fg} center numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={{ letterSpacing: 0.6 }}>
            {label.toUpperCase()}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

function Team({ name, logo }: { name: string; logo?: string | number | null }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
      <TeamBadge name={name} logo={logo} size={44} />
      <Txt w={700} size={11.5} center numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{name}</Txt>
    </View>
  );
}
