import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { RefreshControl } from '@/components/RefreshControl';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarDays, ChevronLeft } from 'lucide-react-native';
import { Card } from '@/components/Card';
import { HiddenScore } from '@/components/HiddenScore';
import { IconButton } from '@/components/IconButton';
import { LiveDot } from '@/components/LiveDot';
import { MvpLine } from '@/components/MvpLine';
import { Pressy } from '@/components/Pressy';
import { TeamBadge } from '@/components/TeamBadge';
import { Txt } from '@/components/Txt';
import { GIRONE } from '@/constants';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useTornaInCima } from '@/hooks/useTornaInCima';
import { fetchGiornata, fetchGiornateGirone } from '@/lib/api';
import { longDate, timeOf } from '@/lib/format';
import { setWinner } from '@/lib/volley';
import { useData } from '@/store/DataProvider';
import { useScoreHidden } from '@/store/PlayerProvider';
import { useTheme } from '@/theme/ThemeProvider';
import type { LeagueGame, Match } from '@/types';
import { space } from '@/theme/colors';
import { NevePosata, useSpazioNeve } from '@/components/natale/NevePosata';

/** Altezza della barra con freccia e titolo */
const HEADER_H = 44;

/**
 * Tutte le gare di una giornata del girone caricate su Supabase (tabella partite, anche tra avversarie).
 * Scorrendo a destra e a sinistra si passa alle altre giornate senza uscire dalla schermata (il titolo in alto segue la giornata).
 */
export default function Giornata() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ numero: string; girone?: string }>();
  const start = Number(params.numero);
  const girone = params.girone || GIRONE;
  // giornate del girone: finché non arrivano si mostra solo quella aperta
  const [days, setDays] = useState<number[] | null>(null);
  const [current, setCurrent] = useState(start);
  const list = useRef<FlatList<number>>(null);

  useEffect(() => {
    if (!Number.isFinite(start)) return;
    let active = true;
    fetchGiornateGirone(girone).then(
      (all) => active && setDays(all.includes(start) ? all : [...all, start].sort((a, b) => a - b)),
      () => active && setDays([start]),
    );
    return () => {
      active = false;
    };
  }, [start, girone]);

  const index = days ? Math.max(0, days.indexOf(current)) : 0;
  // initialScrollIndex sulle liste orizzontali a pagine non è affidabile nell'app nativa (nuova architettura): la lista
  // può partire dalla 1ª giornata e il primo evento di scroll (offset 0) cambierebbe la giornata scelta. Si posiziona
  // a mano a ogni misura del contenuto finché la lista non è davvero arrivata lì: sul web il primo contenuto misurato
  // può essere più corto (il browser riduce lo scroll, es. alla 2ª giornata), quindi gli eventi di scroll cambiano la
  // giornata corrente solo dopo che uno di essi ha confermato la posizione scelta.
  const positioned = useRef(false);
  const target = days ? Math.max(0, days.indexOf(start)) : 0;
  const position = () => {
    if (positioned.current || !days) return;
    list.current?.scrollToOffset({ offset: target * width, animated: false });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (!positioned.current) {
      if (i !== target) return;
      positioned.current = true;
    }
    if (days && days[i] != null && days[i] !== current) setCurrent(days[i]);
  };

  // cambiando la larghezza (rotazione, finestra del browser) la pagina resta sulla giornata scelta
  useEffect(() => {
    if (days) list.current?.scrollToOffset({ offset: index * width, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  return (
    <>
      {/* barra compatta disegnata qui (quella di sistema su iOS è più alta e non si può ridurre): più spazio per le partite */}
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ paddingTop: insets.top, backgroundColor: c.bg }}>
          <View style={{ height: HEADER_H, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
            <IconButton label="Indietro" size={34} onPress={() => (router.canGoBack() ? router.back() : router.replace('/risultati'))}>
              <ChevronLeft size={20} color={c.text} />
            </IconButton>
            <Txt w={700} size={17} display={false} center numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">
              {Number.isFinite(current) ? `${current}ª giornata` : 'Giornata'}
            </Txt>
            {/* spazio pari al pulsante: il titolo resta al centro */}
            <View style={{ width: 34 }} />
          </View>
        </View>
        {days && days.length > 1 ? (
          <FlatList
            ref={list}
            horizontal
            pagingEnabled
            data={days}
            keyExtractor={String}
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onContentSizeChange={position}
            onScroll={onScroll}
            scrollEventThrottle={32}
            showsHorizontalScrollIndicator={false}
            windowSize={3}
            initialNumToRender={1}
            renderItem={({ item }) => (
              <View style={{ width }}>
                <GiornataPage numero={item} girone={girone} />
              </View>
            )}
          />
        ) : (
          <GiornataPage numero={start} girone={girone} />
        )}
      </View>
    </>
  );
}

/** Gare di una giornata, con aggiornamento tirando verso il basso */
function GiornataPage({ numero, girone }: { numero: number; girone: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // nostre partite (con l'MVP votata, per quelle concluse)
  const { matches } = useData();
  const [games, setGames] = useState<LeagueGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchGames = useCallback(
    () =>
      fetchGiornata(numero, girone).then(
        (list) => {
          setGames(list);
          setError(null);
        },
        (e: unknown) => setError(e instanceof Error ? e.message : 'Errore di caricamento'),
      ),
    [numero, girone],
  );

  useEffect(() => {
    if (Number.isFinite(numero)) fetchGames();
  }, [numero, fetchGames]);

  const { refreshing, onRefresh } = usePullToRefresh(fetchGames);
  const scroll = useRef<ScrollViewInstance>(null);
  useTornaInCima(scroll);

  return (
    <ScrollView
      ref={scroll}
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: space.md, paddingTop: space.xs, gap: space.md, paddingBottom: insets.bottom + space.xl, width: '100%', maxWidth: 600, alignSelf: 'center' }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} colors={[c.accent]} />}
    >
      {error ? <Txt size={12.5} color="danger" center>{error}</Txt> : null}
      {games == null ? (
        error ? null : <ActivityIndicator color={c.accent} style={{ marginTop: space.xl }} />
      ) : games.length ? (
        ordina(games).map((g, i, all) => (
          <Fragment key={g.id}>
            {/* linea tra la nostra partita (in cima) e le altre */}
            {i > 0 && all[i - 1].matchId != null && g.matchId == null ? <View style={{ height: 1, backgroundColor: c.line, marginVertical: space.xs }} /> : null}
            <GameRow game={g} match={g.matchId ? matches.find((m) => m.id === g.matchId) : undefined}
              onPress={g.matchId && g.status === 'live' ? () => router.push('/live') : undefined} />
          </Fragment>
        ))
      ) : (
        <Card style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl }}>
          <CalendarDays size={26} color={c.accent} />
          <Txt color="muted" center>Nessuna partita caricata per questa giornata.</Txt>
        </Card>
      )}
    </ScrollView>
  );
}

/** Prima la nostra partita, poi le altre per data e orario */
const ordina = (gs: LeagueGame[]) =>
  [...gs].sort((a, b) => Number(b.matchId != null) - Number(a.matchId != null) || new Date(a.date).getTime() - new Date(b.date).getTime());

/** match: la nostra partita corrispondente (se è nostra), da cui l'MVP votata */
function GameRow({ game: g, match, onPress }: { game: LeagueGame; match?: Match; onPress?: () => void }) {
  const { c } = useTheme();
  const spazioNeve = useSpazioNeve();
  const ours = g.matchId != null;
  // diretta (bordo rosso e pallino) solo per le nostre partite: le altre in corso mostrano solo il parziale
  const live = g.status === 'live' && ours;
  const playing = g.status === 'live';
  // video della diretta aperto: la nostra partita in corso resta coperta (risultato e parziali)
  const hidden = useScoreHidden() && live;
  const played = g.status === 'finished';
  const hasScore = (played || playing) && g.homeSets != null && g.awaySets != null;
  const border = live ? 'rgba(255,77,94,0.45)' : ours ? 'rgba(255,213,3,0.45)' : c.line;
  const conParziali = !!g.sets?.length && (played || playing) && !hidden;

  return (
    <Pressy onPress={onPress} disabled={!onPress} scaleTo={0.98} style={{ borderRadius: 22, backgroundColor: c.card, borderWidth: ours ? 3 : 1, borderColor: border, padding: ours ? space.md - 2 : space.md, paddingTop: (ours ? space.md - 2 : space.md) + spazioNeve, gap: space.sm }}>
      <NevePosata />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm }}>
        {live ? <LiveDot size={7} /> : null}
        <Txt w={600} size={13} color="muted" center>
          {longDate(g.date)} · {timeOf(g.date)}
          {g.status === 'postponed' ? ' · rinviata' : playing && !ours ? ' · in corso' : ''}
        </Txt>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Team name={g.home} logo={g.homeLogo} won={hasScore && (g.homeSets ?? 0) > (g.awaySets ?? 0) && played} />
        <View style={{ minWidth: 72, alignItems: 'center' }}>
          {hidden ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <HiddenScore width={22} height={26} radius={6} />
              <Txt w={800} size={22}>–</Txt>
              <HiddenScore width={22} height={26} radius={6} />
            </View>
          ) : hasScore ? (
            <Txt w={800} size={22} tnum style={{ letterSpacing: 0.5 }}>{g.homeSets} – {g.awaySets}</Txt>
          ) : (
            <View accessibilityLabel="contro" style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill, borderWidth: 1, borderColor: c.line }}>
              <Txt w={800} size={12} color="accent" style={{ letterSpacing: -0.3 }}>VS</Txt>
            </View>
          )}
        </View>
        <Team name={g.away} logo={g.awayLogo} won={hasScore && (g.awaySets ?? 0) > (g.homeSets ?? 0) && played} />
      </View>

      {conParziali && g.sets ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.xs }}>
          {g.sets.map((s, i) => {
            // in grassetto il punteggio più alto; in diretta il set aperto non ha ancora una vincitrice
            const chiuso = played ? (s.home > s.away ? 'us' : s.away > s.home ? 'opp' : null) : setWinner(i + 1, { our: s.home, opp: s.away });
            const vince = chiuso === 'us' ? 'home' : chiuso === 'opp' ? 'away' : null;
            return (
              <View key={i} accessibilityLabel={`Set ${i + 1}: ${s.home} a ${s.away}`}
                style={{ flexDirection: 'row', paddingHorizontal: space.sm - 2 }}>
                <Txt w={vince === 'home' ? 800 : 500} size={12} tnum>{s.home}</Txt>
                <Txt w={500} size={12}>–</Txt>
                <Txt w={vince === 'away' ? 800 : 500} size={12} tnum>{s.away}</Txt>
              </View>
            );
          })}
        </View>
      ) : null}
      {played && match?.mvp ? (
        <MvpLine mvp={match.mvp} homeName={g.home} awayName={g.away} homeIsUs={match.homeAway === 'casa'} />
      ) : null}
    </Pressy>
  );
}

function Team({ name, logo, won }: { name: string; logo?: LeagueGame['homeLogo']; won: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
      <TeamBadge name={name} logo={logo} size={44} />
      <Txt w={won ? 800 : 700} size={11.5} center numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{name}</Txt>
    </View>
  );
}
