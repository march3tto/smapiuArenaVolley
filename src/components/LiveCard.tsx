import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AnimatedNumber } from './AnimatedNumber';
import { Button } from './Button';
import { HiddenScore } from './HiddenScore';
import { LiveSignal } from './LiveDot';
import { LiveTicker } from './LiveTicker';
import { SHOW_CRONACA } from '@/lib/features';
import { type MvpTeam } from './MvpPanel';
import { MvpSheet } from './MvpSheet';
import { Pressy } from './Pressy';
import { TeamBadge } from './TeamBadge';
import { Txt } from './Txt';
import { GIRONE, US } from '@/constants';
import { useLiveLineup } from '@/store/LineupProvider';
import { useLive } from '@/store/LiveProvider';
import { usePlayer, useScoreHidden } from '@/store/PlayerProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/colors';
import { LiveLogos } from './LiveLogos';
import { GiornataMini, useAltrePartite } from './GiornataMini';
import { FinishedMatchCard } from './FinishedMatchCard';
import { MvpPage } from './MvpPage';
import { useMatchMvp } from '@/hooks/useMatchMvp';
import { NevePosata, useSpazioNeve } from './natale/NevePosata';

/**
 * Card "In diretta" della home: compare solo se esiste una partita live. Finita la partita resta per un'ora
 * (DataProvider) come "Partita conclusa": il biglietto dei Risultati con parziali e MVP votata, aggiornata in tempo reale.
 */
export function LiveCard() {
  const { c } = useTheme();
  const spazioNeve = useSpazioNeve();
  const router = useRouter();
  const live = useLive();
  const player = usePlayer();
  // video della diretta aperto: punteggio coperto anche qui
  const hidden = useScoreHidden();
  const lineup = useLiveLineup();
  // voto MVP aperto dal pulsante della card, sopra la Home
  const [mvpOpen, setMvpOpen] = useState(false);
  // Larghezza della colonna del punteggio: la riga "set vinti" la replica, così i numeri cadono sotto le squadre
  const [centerW, setCenterW] = useState(0);
  // partita conclusa: carosello a pagine (nostra partita, altre gare della giornata) con i puntini sotto
  const [pageW, setPageW] = useState(0);
  const [page, setPage] = useState(0);
  const m = live.match;
  const concluded = m?.status === 'finished';
  const mvp = useMatchMvp(m, concluded);
  // altre gare della giornata, una pagina per giorno dopo la nostra partita
  const altre = useAltrePartite(concluded && m?.giornata != null ? m.giornata : null, m?.girone || GIRONE);
  if (!m) return null;
  const home = m.homeAway === 'casa';
  const us = m.usName ?? US;
  const left = { name: home ? us : m.opponent, logo: home ? null : m.opponentLogo, sets: home ? live.ourSets : live.oppSets, pts: home ? live.our : live.opp };
  const right = { name: home ? m.opponent : us, logo: home ? m.opponentLogo : null, sets: home ? live.oppSets : live.ourSets, pts: home ? live.opp : live.our };
  // come nella scheda "Vota MVP" della diretta: casa a sinistra, ospite a destra
  const mvpTeams: MvpTeam[] = [{ t: left, side: home ? 'us' : 'opp' } as const, { t: right, side: home ? 'opp' : 'us' } as const]
    .map(({ t, side }) => ({ side, name: t.name, logo: t.logo, players: side === 'us' ? lineup.us : lineup.opp }));

  // intestazione: campionato · giornata (come nella card "Partita conclusa")
  const header = [m.competition?.name || m.season || null, m.giornata != null ? `${m.giornata}ª giornata` : null].filter(Boolean).join(' · ');
  const mvpSheet = <MvpSheet open={mvpOpen} onClose={() => setMvpOpen(false)} match={m} events={live.events} set={live.set} finished={concluded || live.finished} teams={mvpTeams} />;

  if (concluded) {
    // pagine del carosello: 1ª la partita ("Partita conclusa", risultato, parziali); 2ª l'MVP votata, se c'è;
    // poi (solo partite di campionato) le altre gare della giornata, una pagina per giorno (in attesa, errore o nessuna
    // gara: una pagina sola che lo dice). Le pagine hanno la stessa altezza; non si toccano.
    const pages = [
      <FinishedMatchCard key="partita" match={m} />,
      ...(mvp ? [<MvpPage key="mvp" match={m} mvp={mvp} />] : []),
      ...(m.giornata == null ? []
        : altre.days?.length ? altre.days.map((d) => <GiornataMini key={d.day} day={d} />)
        : [<GiornataMini key="altre" day={altre.days ? undefined : null} error={altre.error} />]),
    ];
    return (
      <View style={{ gap: space.sm }}>
        {pages.length > 1 ? (
          <>
            <View onLayout={(e) => setPageW(e.nativeEvent.layout.width)}>
              {pageW ? (
                <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
                  onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}>
                  {pages.map((p) => <View key={p.key} style={{ width: pageW }}>{p}</View>)}
                </ScrollView>
              ) : null}
            </View>
            <PageDots count={pages.length} active={page} />
          </>
        ) : pages[0]}
      </View>
    );
  }
  // la cronaca è dalla più recente
  const last = live.events[0];

  return (
    <>
    <Pressy onPress={() => router.push('/live')} scaleTo={0.98} accessibilityRole="link" accessibilityLabel="Segui la diretta">
      <View
        style={{ backgroundColor: c.card, borderRadius: 22, padding: space.md, paddingTop: space.md + spazioNeve, gap: space.md, borderWidth: 1.5, borderColor: 'rgba(255,213,3,0.55)' }}
      >
        <NevePosata />
        {/* intestazione come nella card "Partita conclusa": stato · campionato · giornata, senza sfondo */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
          <LiveSignal size={13} color={c.live} />
          <Txt w={800} size={12} style={{ letterSpacing: 0.6 }}>LIVE</Txt>
          {header ? <Txt w={600} size={12.5} color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>· {header}</Txt> : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TeamCol name={left.name} logo={left.logo} />
          <View style={{ alignItems: 'center', gap: space.xs }} onLayout={(e) => setCenterW(e.nativeEvent.layout.width)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              {hidden ? <HiddenScore width={48} height={50} radius={12} /> : <AnimatedNumber value={left.pts} size={44} />}
              <Txt w={800} size={36}>-</Txt>
              {hidden ? <HiddenScore width={48} height={50} radius={12} /> : <AnimatedNumber value={right.pts} size={44} />}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Txt w={700} size={12.5}>Set {live.set}</Txt>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.ok }} />
            </View>
          </View>
          <TeamCol name={right.name} logo={right.logo} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityLabel={hidden ? 'Set vinti nascosti mentre guardi il video' : `Set vinti ${left.sets} a ${right.sets}`}>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {hidden ? <HiddenScore width={26} height={28} radius={7} /> : <AnimatedNumber value={left.sets} size={24} />}
          </View>
          <View style={{ width: centerW || undefined, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
            <Txt w={700} size={10.5} color="muted" style={{ letterSpacing: 0.6 }}>SET VINTI</Txt>
            <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
          </View>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {hidden ? <HiddenScore width={26} height={28} radius={7} /> : <AnimatedNumber value={right.sets} size={24} />}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {m.youtubeLiveId ? (
            <Button
              label={hidden ? 'Diretta aperta' : 'Guarda la diretta'}
              sublabel={hidden ? '(punteggio oscurato)' : undefined}
              size="sm"
              icon={<LiveLogos />}
              // il video si apre nella schermata Live, dentro l'app
              // player già aperto: il tocco non fa nulla (no-op esplicito, così non passa alla card che apre la Live)
              onPress={hidden ? () => {} : () => { player.open(m.youtubeLiveId!, `${left.name} – ${right.name}`); router.push('/live'); }}
              accessibilityLabel={hidden ? 'Diretta aperta, punteggio oscurato' : 'Guarda la diretta video'}
              style={{ flex: 1, paddingHorizontal: space.sm }}
            />
          ) : null}
          <Button label="Vota la tua MVP" size="sm" onPress={() => setMvpOpen(true)} style={{ flex: 1, paddingHorizontal: space.sm }} />
        </View>

        {SHOW_CRONACA && last ? <LiveTicker text={`${last.set}° set${hidden ? '' : ` ${home ? `${last.our}–${last.opp}` : `${last.opp}–${last.our}`}`} · ${last.text}`} /> : null}
      </View>
    </Pressy>
    {mvpSheet}
    </>
  );
}

/** Puntini delle pagine sotto il carosello (stile Instagram): quello della pagina visibile pieno, gli altri attenuati */
function PageDots({ count, active }: { count: number; active: number }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`Pagina ${active + 1} di ${count}`} style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === active ? c.accent : c.muted, opacity: i === active ? 1 : 0.4 }} />
      ))}
    </View>
  );
}

function TeamCol({ name, logo }: { name: string; logo?: string | number | null }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
      <TeamBadge name={name} logo={logo} size={48} />
      <Txt w={800} size={11} center numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} style={{ letterSpacing: 0.2 }}>
        {name.toUpperCase()}
      </Txt>
    </View>
  );
}
