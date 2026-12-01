import type { RealtimeChannel } from '@supabase/supabase-js';
import { demoMode, storageUrl, supabase } from './supabase';
import { slugify } from './format';
import { daBase64, preparaImmagine } from './immagini';
import type { Tabellino } from '../../supabase/functions/_shared/tabellino.ts';
import * as mock from '@/data/mock';
import { VENUES } from '@/data/altro';
import { COMPETITION_LOGOS, COMPETITION_LOGOS_LIGHT, OPPONENT_LOGOS, SPONSOR_LOGOS, STAFF_PHOTOS } from '@/data/assets';
import type {
  Ad, Competition, Convenzione, ImgSrc, LeagueGame, LineupPlayer, LiveEvent, Match, MatchMvp, MatchStatus, MediaItem, NewsItem, NewsSource, Player, PlayerRole, PointAction, PointDetail, PointPhase, RegionalRoster, SetScore, Sponsor, SponsorTier, StaffMember, Standing, Venue, YouthTeam,
} from '@/types';

/** Tabelle dello schema Supabase (in italiano) */
export const T = {
  stagioni: 'stagioni',
  campionati: 'campionati',
  partite: 'partite',
  setPartita: 'set_partita',
  eventiLive: 'eventi_live',
  azioniPunto: 'azioni_punto',
  formazioni: 'formazioni_partita',
  votiMvp: 'voti_mvp',
  votiMvpConteggi: 'voti_mvp_conteggi',
  classifiche: 'classifiche',
  giocatrici: 'giocatrici',
  staff: 'staff',
  categorie: 'categorie_giovanili',
  notizie: 'notizie',
  sponsor: 'sponsor',
  /** Convenzioni dell'Arena Volley Card (migrazione 20261023000100_convenzioni_arena_card) */
  convenzioni: 'convenzioni',
  /** Pubblicità al centro dello schermo (migrazione 20261023000300_pubblicita) */
  pubblicita: 'pubblicita',
  media: 'media',
  /** Stato della partita demo condivisa (migrazione 20261025000100_demo_diretta) */
  demoDiretta: 'demo_diretta',
  /** Log dell'agente livescore e ultimo segnale per agente (migrazione 20261101000100_log_agente) */
  logAgente: 'log_agente',
  statoAgenti: 'stato_agenti',
  /** Foto dei tabellini DataVolley e statistiche d'attacco confermate (migrazione 20261114000200_tabellino_attacco) */
  tabellini: 'tabellini',
  statisticheAttacco: 'statistiche_attacco',
  attaccoPartita: 'attacco_giocatrici_partita',
} as const;

export interface AppData {
  matches: Match[];
  standings: Standing[];
  players: Player[];
  news: NewsItem[];
  sponsors: Sponsor[];
  convenzioni: Convenzione[];
  ads: Ad[];
  youth: YouthTeam[];
  /** Squadre regionali per nome della categoria giovanile (es. "Serie B2") */
  rosters: Record<string, RegionalRoster>;
  staff: StaffMember[];
  venues: Venue[];
  media: MediaItem[];
  source: 'supabase' | 'demo';
}

// Le righe arrivano senza tipi generati: vengono lette in modo difensivo nei mapper.
type Row = Record<string, unknown>;
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : v == null ? d : String(v));
const num = (v: unknown): number | null => (typeof v === 'number' ? v : v == null || v === '' ? null : Number(v));

export function emptyData(): AppData {
  return { matches: [], standings: [], players: [], news: [], sponsors: [], convenzioni: [], ads: [], youth: [], rosters: {}, staff: [], venues: VENUES, media: [], source: 'supabase' };
}

export function demoData(): AppData {
  return {
    matches: mock.matches.map((m) => ({ ...m, competition: m.girone ? SERIE_A3 : null })),
    standings: mock.standings,
    players: mock.players,
    news: mock.news,
    sponsors: mock.sponsors,
    convenzioni: [],
    ads: [],
    youth: mock.youth,
    rosters: {},
    staff: [],
    venues: VENUES,
    media: [],
    source: 'demo',
  };
}

// ---------- mapper ----------

const STATO: Record<string, MatchStatus> = { programmata: 'scheduled', live: 'live', conclusa: 'finished', rinviata: 'postponed' };
const FONTI_NOTIZIA: NewsSource[] = ['instagram', 'sito_web', 'app'];
const CATEGORIA_NOTIZIA: Record<string, string> = { societa: 'Società', prima_squadra: 'Serie A3', giovanili: 'Giovanili', sponsor: 'Sponsor' };
const LIVELLO_SPONSOR: Record<string, SponsorTier> = {
  'title sponsor': 'title', gold: 'title',
  'main sponsor': 'main', silver: 'main',
  sponsor: 'sponsor', bronze: 'sponsor',
  'charity partner': 'charity',
};

/**
 * Immagine da un campo del database: URL completo, oppure percorso "bucket/file" nello Storage (bucket pubblici).
 * La copia inclusa nell'app (stesso nome file, o nome della giocatrice/sponsor) serve solo se il campo è vuoto.
 */
function image(url: unknown, local: Record<string, number>, ...keys: string[]): ImgSrc {
  if (typeof url === 'string' && url) return storageUrl(url);
  for (const k of keys) if (k && local[k] != null) return local[k];
  return '';
}

function mapSets(r: Row): SetScore[] | undefined {
  if (!Array.isArray(r.set_partita)) return undefined;
  return (r.set_partita as Row[])
    .sort((a, b) => (num(a.numero_set) ?? 0) - (num(b.numero_set) ?? 0))
    .map((s) => ({ our: num(s.punti_nostri) ?? 0, opp: num(s.punti_avversario) ?? 0 }));
}

/** Campionato usato per le partite con girone quando la tabella campionati non c'è o la partita non è collegata */
const SERIE_A3: Competition = { name: 'Serie A3 Femminile', federation: 'FIPAV', logo: COMPETITION_LOGOS['serie-a3-femminile'], logoLight: COMPETITION_LOGOS_LIGHT['serie-a3-femminile'] };

function mapCompetition(r: Row): Competition {
  const name = str(r.nome);
  const logo = image(r.logo_url, COMPETITION_LOGOS, slugify(name));
  // variante chiara dallo storage (logo_chiaro_url); quella inclusa nell'app vale solo se nemmeno il logo arriva dallo storage
  const logoLight = typeof r.logo_chiaro_url === 'string' && r.logo_chiaro_url
    ? storageUrl(r.logo_chiaro_url)
    : typeof logo === 'number' ? COMPETITION_LOGOS_LIGHT[slugify(name)] ?? null : null;
  return { name, federation: (r.federazione as string | null) ?? null, logo, logoLight };
}

function mapMatch(r: Row, competitions: Map<string, Competition> = new Map(), seasons: Map<string, string> = new Map()): Match {
  return {
    id: str(r.id),
    giornata: num(r.giornata),
    girone: (r.girone as string | null) ?? null,
    phase: str(r.fase).toLowerCase() === 'ritorno' ? 'ritorno' : 'andata',
    date: str(r.data_partita),
    homeAway: r.casa_trasferta === 'trasferta' ? 'trasferta' : 'casa',
    opponent: str(r.avversario),
    opponentTeamId: (r.squadra_avversaria_id as string | null) ?? null,
    opponentLogo: image(r.logo_avversario_url ?? r.opponent_logo_url, OPPONENT_LOGOS, slugify(str(r.avversario))) || null,
    venue: str(r.sede),
    season: seasons.get(str(r.stagione_id)) || null,
    competition: (r.campionato_id ? competitions.get(str(r.campionato_id)) : undefined) ?? (r.girone ? SERIE_A3 : null),
    status: STATO[str(r.stato)] ?? 'scheduled',
    ourSets: num(r.nostri_set_vinti),
    oppSets: num(r.set_vinti_avversario),
    sets: mapSets(r),
    youtubeLiveId: (r.id_video_youtube_live as string | null) || null,
    finishedAt: (r.conclusa_il as string | null) ?? null,
  };
}

function mapStanding(r: Row): Standing {
  return {
    team: str(r.nome_squadra),
    position: num(r.posizione) ?? 0,
    played: num(r.giocate) ?? 0,
    won: num(r.vinte) ?? 0,
    lost: num(r.perse) ?? 0,
    points: num(r.punti) ?? 0,
    isUs: r.nostra_squadra === true,
    won30: num(r.vinte_3_0_3_1) ?? 0,
    won32: num(r.vinte_3_2) ?? 0,
    lost23: num(r.perse_2_3) ?? 0,
    lost03: num(r.perse_0_3_1_3) ?? 0,
    setsWon: num(r.set_vinti) ?? 0,
    setsLost: num(r.set_persi) ?? 0,
    setRatio: num(r.quoziente_set),
    pointsFor: num(r.punti_fatti) ?? 0,
    pointsAgainst: num(r.punti_subiti) ?? 0,
    pointRatio: num(r.quoziente_punti),
    penalty: num(r.penalita) ?? 0,
  };
}

/**
 * Colonne di giocatrici leggibili da tutti (migrazione 20261120000100_giocatrici_tabella_unica): data di nascita e dati
 * della liberatoria sono riservati, quindi niente select('*'). Foto e bio ci sono solo con la liberatoria (vincolo).
 */
const COLONNE_GIOCATRICI = 'id, stagione_id, squadra_id, livello_squadra, categoria_giovanile_id, nome, cognome, numero_maglia, ruolo, capitana, attiva, ordine, foto_url, bio, consenso_foto, anno_nascita, altezza_cm, punti, ace, muri';

function mapPlayer(r: Row): Player {
  const first = str(r.nome);
  const last = str(r.cognome);
  // la data di nascita non è pubblica: si mostra solo l'anno
  const born = num(r.anno_nascita) ?? (typeof r.data_nascita === 'string' ? Number(r.data_nascita.slice(0, 4)) : null);
  return {
    id: str(r.id),
    firstName: first,
    lastName: last,
    role: (str(r.ruolo, 'schiacciatrice') as PlayerRole),
    number: num(r.numero_maglia),
    // foto solo dallo Storage e solo con liberatoria (l'app non contiene foto delle atlete): altrimenti segnaposto con il numero
    photo: r.consenso_foto === true ? image(r.foto_url, {}) : '',
    bio: (r.bio as string | null) ?? null,
    status: null,
    born,
    birthDate: typeof r.data_nascita === 'string' ? r.data_nascita : null,
    isCaptain: r.capitana === true,
    heightCm: num(r.altezza_cm),
    points: num(r.punti),
    aces: num(r.ace),
    blocks: num(r.muri),
  };
}

function mapNews(r: Row): NewsItem {
  const body = str(r.corpo);
  return {
    id: str(r.id),
    title: str(r.titolo),
    category: CATEGORIA_NOTIZIA[str(r.categoria)] ?? str(r.categoria),
    date: str(r.pubblicato_il),
    // copertina sempre dallo Storage Supabase (bucket "news"), nessuna immagine inclusa nell'app
    image: image(r.url_immagine_copertina, {}),
    excerpt: body.length > 160 ? `${body.slice(0, 157)}…` : body,
    body,
    source: FONTI_NOTIZIA.includes(r.fonte as NewsSource) ? (r.fonte as NewsSource) : null,
  };
}

function mapSponsor(r: Row): Sponsor {
  const name = str(r.nome);
  return {
    id: str(r.id),
    name,
    tier: LIVELLO_SPONSOR[str(r.livello).toLowerCase()] ?? 'sponsor',
    logo: image(r.url_logo, SPONSOR_LOGOS, slugify(name)),
    url: (r.url_sito as string | null) || null,
  };
}

function mapConvenzione(r: Row): Convenzione {
  return {
    id: str(r.id),
    name: str(r.nome),
    promo: str(r.promozione),
    // logo sempre dallo Storage Supabase (bucket "convenzioni"), nessuna immagine inclusa nell'app
    logo: image(r.url_logo, {}),
    url: (r.url_sito as string | null) || null,
  };
}

function mapAd(r: Row): Ad {
  return {
    id: str(r.id),
    title: str(r.titolo),
    subtitle: (r.sottotitolo as string | null) || null,
    text: (r.testo as string | null) || null,
    // immagine sempre dallo Storage Supabase (bucket "pubblicita")
    image: image(r.url_immagine, {}),
    url: (r.url_link as string | null) || null,
    linkLabel: (r.etichetta_link as string | null) || null,
    everyMinutes: Math.max(1, num(r.frequenza_minuti) ?? 30),
  };
}

const RUOLO_STAFF: Record<string, string> = { allenatore: 'Allenatore', dirigente: 'Dirigente', staff_sanitario: 'Staff sanitario' };

function mapStaff(r: Row): StaffMember {
  const ruolo = str(r.ruolo);
  const name = `${str(r.nome)} ${str(r.cognome)}`.trim();
  return {
    id: str(r.id),
    name,
    // "qualifica" è la dicitura precisa (es. "Primo Allenatore"), il ruolo la categoria generale
    role: str(r.qualifica) || RUOLO_STAFF[ruolo] || ruolo.replace(/_/g, ' ').replace(/^./, (ch) => ch.toUpperCase()),
    photo: image(r.foto_url, STAFF_PHOTOS, slugify(name)),
  };
}

function mapMedia(r: Row): MediaItem {
  return {
    id: str(r.id),
    type: r.tipo === 'podcast' ? 'podcast' : 'video',
    title: str(r.titolo),
    ref: str(r.riferimento_esterno),
    cover: (r.url_immagine_copertina as string | null) ?? null,
    label: (r.etichetta as string | null) ?? null,
    date: str(r.pubblicato_il),
  };
}

/** Categorie giovanili + allenatori (staff) + prossima/ultima partita della categoria */
/** Giocatrici e staff delle squadre regionali, raggruppati per categoria giovanile */
function buildRosters(categorie: Row[], giocatrici: Row[], staff: Row[]): Record<string, RegionalRoster> {
  const out: Record<string, RegionalRoster> = {};
  for (const c of categorie) {
    const id = str(c.id);
    const players = giocatrici.filter((g) => g.categoria_giovanile_id === id).map((g) => ({
      id: str(g.id),
      name: `${str(g.nome)} ${str(g.cognome)}`.trim(),
      number: num(g.numero_maglia),
      birthDate: typeof g.data_nascita === 'string' ? g.data_nascita : null,
      born: num(g.anno_nascita),
    }));
    const coaches = staff.filter((s) => s.categoria_giovanile_id === id).map((s) => {
      const m = mapStaff(s);
      return { id: m.id, name: m.name, role: m.role };
    });
    if (players.length || coaches.length) out[str(c.nome)] = { players, staff: coaches };
  }
  return out;
}

function buildYouth(categorie: Row[], staff: Row[], partite: Row[]): YouthTeam[] {
  const now = Date.now();
  return categorie.map((c) => {
    const id = str(c.id);
    const name = str(c.nome);
    const coaches = staff.filter((s) => s.categoria_giovanile_id === id).map((s) => `${str(s.nome)} ${str(s.cognome)}`.trim());
    const games = partite.filter((p) => p.categoria_giovanile_id === id).sort((a, b) => str(a.data_partita).localeCompare(str(b.data_partita)));
    const next = games.find((p) => str(p.stato) !== 'conclusa' && new Date(str(p.data_partita)).getTime() >= now);
    const last = [...games].reverse().find((p) => str(p.stato) === 'conclusa');
    return {
      id,
      name,
      // "Under 14" → "U14"; altri nomi (es. "Prima Squadra") → iniziali, per stare nel badge
      short: /under/i.test(name) ? name.replace(/Under\s*/i, 'U') : name.split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 3),
      coach: coaches.join(', ') || 'Da definire',
      description: str(c.descrizione),
      next: next ? { opponent: str(next.avversario), date: str(next.data_partita), home: next.casa_trasferta === 'casa' } : null,
      last: last ? { opponent: str(last.avversario), our: num(last.nostri_set_vinti) ?? 0, opp: num(last.set_vinti_avversario) ?? 0 } : null,
    };
  });
}

// ---------- caricamento ----------

function must<D>(res: { data: D | null; error: { message: string } | null }, what: string): D {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? ([] as unknown)) as D;
}

/**
 * Carica tutti i dati della stagione corrente.
 * Se nel DB ci sono più stagioni con corrente = true, i dati vengono uniti.
 */
export async function loadAll(): Promise<AppData> {
  if (!supabase) {
    if (demoMode) return demoData();
    throw new Error('Supabase non configurato: mancano EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY.');
  }
  const db = supabase;

  const stagioni = must(await db.from(T.stagioni).select('id, etichetta').eq('corrente', true), 'stagioni') as Row[];
  const ids = stagioni.map((s) => str(s.id));
  const seasons = new Map(stagioni.map((s) => [str(s.id), str(s.etichetta)]));
  if (!ids.length) throw new Error('Nessuna stagione con corrente = true in "stagioni".');

  const [partite, classifiche, giocatrici, regionali, notizie, sponsor, categorie, staff, media, campionati, convenzioni, pubblicita] = await Promise.all([
    // solo le nostre partite: quelle tra avversarie (nostra_partita = false) servono a giornate e classifica
    db.from(T.partite).select(`*, ${T.setPartita}(*)`).in('stagione_id', ids).eq('nostra_partita', true).order('data_partita'),
    db.from(T.classifiche).select('*').in('stagione_id', ids).order('posizione'),
    // la tabella contiene anche le rose delle avversarie: solo le giocatrici della squadra con nostra_squadra = true
    db.from(T.giocatrici).select(`${COLONNE_GIOCATRICI}, squadre!squadra_id!inner(nostra_squadra)`).in('stagione_id', ids).eq('livello_squadra', 'prima_squadra').eq('attiva', true).eq('squadre.nostra_squadra', true).order('ordine'),
    db.from(T.giocatrici).select(COLONNE_GIOCATRICI).in('stagione_id', ids).in('livello_squadra', ['serie_b2', 'serie_d']).eq('attiva', true).order('ordine'),
    db.from(T.notizie).select('*').eq('pubblicata', true)
      // le news delle giovanili per ora non si mostrano (né in Home né in News)
      .or('categoria.is.null,categoria.neq.giovanili')
      .order('pubblicato_il', { ascending: false }).limit(30),
    db.from(T.sponsor).select('*').eq('attivo', true).order('ordine'),
    db.from(T.categorie).select('*').order('ordine'),
    db.from(T.staff).select('*').eq('attivo', true).order('ordine'),
    db.from(T.media).select('*').eq('pubblicato', true).order('pubblicato_il', { ascending: false }),
    db.from(T.campionati).select('*'),
    db.from(T.convenzioni).select('*').eq('attiva', true).order('ordine'),
    db.from(T.pubblicita).select('*').eq('attiva', true).order('ordine'),
  ]);

  const p = must(partite, 'partite') as Row[];
  // tabella facoltativa (migrazione 20261006_campionati): se manca si usa SERIE_A3 per le partite con girone
  const competitions = new Map(((campionati.data ?? []) as Row[]).map((r) => [str(r.id), mapCompetition(r)]));
  const matches = p.filter((r) => r.livello_squadra === 'prima_squadra').map((r) => mapMatch(r, competitions, seasons));
  // MVP votata delle partite in casa concluse: se la lettura non riesce i risultati si mostrano lo stesso, senza MVP
  const mvp = await fetchMatchMvps(matches.filter((m) => m.status === 'finished' && m.homeAway === 'casa').map((m) => m.id))
    .catch((e) => {
      console.warn('MVP delle partite non lette', e);
      return new Map<string, MatchMvp>();
    });
  return {
    matches: matches.map((m) => (mvp.has(m.id) ? { ...m, mvp: mvp.get(m.id) } : m)),
    standings: (must(classifiche, 'classifiche') as Row[]).map(mapStanding),
    players: (must(giocatrici, 'giocatrici') as Row[]).map(mapPlayer),
    news: (must(notizie, 'notizie') as Row[]).map(mapNews),
    sponsors: (must(sponsor, 'sponsor') as Row[]).map(mapSponsor),
    // tabella facoltativa finché la migrazione non è applicata: senza, la pagina della card non mostra promozioni
    convenzioni: ((convenzioni.data ?? []) as Row[]).map(mapConvenzione),
    ads: ((pubblicita.data ?? []) as Row[]).map(mapAd),
    youth: buildYouth(must(categorie, 'categorie_giovanili') as Row[], must(staff, 'staff') as Row[], p),
    rosters: buildRosters(must(categorie, 'categorie_giovanili') as Row[], must(regionali, 'giocatrici') as Row[], must(staff, 'staff') as Row[]),
    // staff della prima squadra: le righe con categoria giovanile appartengono alle giovanili
    staff: (must(staff, 'staff') as Row[]).filter((r) => r.categoria_giovanile_id == null).map(mapStaff),
    venues: VENUES,
    media: (must(media, 'media') as Row[]).map(mapMedia),
    source: 'supabase',
  };
}

// ---------- giornata del girone ----------

function teamLogo(r: Row | null | undefined): ImgSrc | null {
  if (!r) return null;
  return image(r.logo_url, OPPONENT_LOGOS, slugify(str(r.nome))) || null;
}

function mapLeagueGame(r: Row): LeagueGame {
  const home = (r.casa as Row | null) ?? null;
  const away = (r.ospite as Row | null) ?? null;
  // set_casa/set_ospite e parziali: per le nostre partite li allineano i trigger da nostri_set_vinti e set_partita
  const parziali = Array.isArray(r.parziali) ? (r.parziali as Row[]) : [];
  return {
    id: str(r.id),
    number: num(r.numero_gara) ?? 0,
    giornata: num(r.giornata) ?? 0,
    phase: str(r.fase).toLowerCase() === 'ritorno' ? 'ritorno' : 'andata',
    date: str(r.data_partita),
    home: str(home?.nome),
    away: str(away?.nome),
    homeLogo: teamLogo(home),
    awayLogo: teamLogo(away),
    status: STATO[str(r.stato)] ?? 'scheduled',
    homeSets: num(r.set_casa),
    awaySets: num(r.set_ospite),
    sets: parziali
      .sort((a, b) => (num(a.set) ?? 0) - (num(b.set) ?? 0))
      .map((s) => ({ home: num(s.casa) ?? 0, away: num(s.ospite) ?? 0 })),
    matchId: r.nostra_partita === true ? str(r.id) : null,
  };
}

/** Tutte le gare di una giornata del girone (nostre e tra avversarie), per le stagioni correnti */
export async function fetchGiornata(giornata: number, girone: string): Promise<LeagueGame[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(T.partite)
    .select(`id, numero_gara, giornata, fase, data_partita, stato, set_casa, set_ospite, parziali, nostra_partita,
      casa:squadre!partite_squadra_casa_id_fkey(nome, logo_url),
      ospite:squadre!partite_squadra_ospite_id_fkey(nome, logo_url),
      stagione:stagioni!inner(corrente)`)
    .eq('giornata', giornata)
    .eq('girone', girone)
    .eq('stagione.corrente', true)
    .order('data_partita')
    .order('numero_gara');
  if (error) throw new Error(`partite: ${error.message}`);
  return ((data as Row[] | null) ?? []).map(mapLeagueGame);
}

/** Numeri delle giornate del girone (stagioni correnti), in ordine: per scorrere da una giornata all'altra */
export async function fetchGiornateGirone(girone: string): Promise<number[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(T.partite)
    .select('giornata, stagione:stagioni!inner(corrente)')
    .eq('girone', girone)
    .eq('stagione.corrente', true)
    .not('giornata', 'is', null);
  if (error) throw new Error(`partite: ${error.message}`);
  return [...new Set(((data as Row[] | null) ?? []).map((r) => num(r.giornata)).filter((n): n is number => n != null))].sort((a, b) => a - b);
}

// ---------- realtime ----------

/** Sottoscrizione Realtime con il suo stato: healthy() è false se il canale non è (più) SUBSCRIBED */
export interface Subscription {
  close: () => void;
  healthy: () => boolean;
}

/** Tempo concesso a un canale appena aperto per arrivare a SUBSCRIBED prima di considerarlo caduto */
const JOIN_GRACE_MS = 10000;

/** Sottoscrive il canale e ne segue lo stato (su iOS in background la connessione cade: CHANNEL_ERROR, TIMED_OUT o CLOSED) */
function tracked(ch: RealtimeChannel): Subscription {
  const client = supabase!;
  const openedAt = Date.now();
  let status: string | null = null;
  ch.subscribe((s) => {
    status = s;
  });
  return {
    close: () => {
      client.removeChannel(ch);
    },
    healthy: () => (status === null ? Date.now() - openedAt < JOIN_GRACE_MS : status === 'SUBSCRIBED' && ch.state === 'joined'),
  };
}

const NO_SUBSCRIPTION: Subscription = { close: () => {}, healthy: () => true };

/** Sottoscrizione che si può rifare: ensure() rimuove il canale e lo riapre se non è più SUBSCRIBED (true se l'ha riaperto) */
export function resubscribable(open: () => Subscription): { ensure: () => boolean; close: () => void } {
  let sub = open();
  return {
    ensure: () => {
      if (sub.healthy()) return false;
      sub.close();
      sub = open();
      return true;
    },
    close: () => sub.close(),
  };
}

// ---------- classifica ----------

/** Classifica delle stagioni correnti (calcolata dal database dai risultati, vedi calcola_classifica) */
export async function fetchStandings(): Promise<Standing[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(T.classifiche)
    .select('*, stagione:stagioni!inner(corrente)')
    .eq('stagione.corrente', true)
    .order('posizione');
  if (error) throw new Error(`classifiche: ${error.message}`);
  return ((data as Row[] | null) ?? []).map(mapStanding);
}

/** Realtime: la classifica viene ricalcolata dal database a ogni risultato */
export function subscribeStandings(onChange: () => void): Subscription {
  if (!supabase) return NO_SUBSCRIPTION;
  return tracked(supabase
    .channel(`classifiche-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: T.classifiche }, onChange));
}

/** Aggiorna quando cambia una partita (es. stato -> 'live' o 'conclusa') */
export function subscribeMatches(onChange: () => void): Subscription {
  if (!supabase) return NO_SUBSCRIPTION;
  return tracked(supabase
    .channel(`partite-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: T.partite }, onChange));
}

// ---------- diretta ----------

function mapEvent(r: Row, side: 'us' | 'opp' = 'us'): LiveEvent {
  return {
    id: str(r.id),
    set: num(r.numero_set) ?? 1,
    our: num(r.punteggio_nostro) ?? 0,
    opp: num(r.punteggio_avversario) ?? 0,
    text: str(r.descrizione),
    // squadra salvata con la riga (cronaca senza punto): vale più di quella dedotta dal punteggio
    side: r.squadra === 'avversaria' ? 'opp' : r.squadra === 'nostra' ? 'us' : side,
  };
}

/**
 * Righe vecchie di eventi_live senza colonna squadra: chi ha fatto punto
 * si deduce confrontando ogni evento con il precedente dello stesso set.
 */
function withSides(desc: Row[]): LiveEvent[] {
  return desc.map((r, i) => {
    const prev = desc.slice(i + 1).find((x) => num(x.numero_set) === num(r.numero_set));
    const our = num(r.punteggio_nostro) ?? 0;
    const opp = num(r.punteggio_avversario) ?? 0;
    const side: 'us' | 'opp' = opp > (num(prev?.punteggio_avversario) ?? 0) && our === (num(prev?.punteggio_nostro) ?? 0) ? 'opp' : 'us';
    return mapEvent(r, side);
  });
}

const AZIONI: PointAction[] = [
  'schiacciata', 'parallela', 'mani_fuori', 'pipe', 'primo_tempo', 'fast', 'pallonetto', 'ace', 'muro', 'battuta_out', 'errore_avversario', 'punto',
];

/** Riga di azioni_punto → evento (id) + chi ha fatto punto + azione */
export interface LiveAction {
  eventId: string;
  side: 'us' | 'opp';
  detail: PointDetail;
}

function mapAction(r: Row): LiveAction | null {
  const action = str(r.azione) as PointAction;
  if (!AZIONI.includes(action)) return null;
  const name = (r.nome_giocatrice as string | null) || null;
  return {
    eventId: str(r.evento_id),
    side: r.squadra === 'avversaria' ? 'opp' : 'us',
    detail: {
      action,
      phase: (r.fase === 'difesa' ? 'difesa' : 'attacco') as PointPhase,
      zone: num(r.zona),
      player: name ? { lineupId: str(r.formazione_id), playerId: (r.giocatrice_id as string | null) ?? null, name, number: null } : null,
      aiText: r.frase_ai === true,
    },
  };
}

/** L'azione registrata dice chi ha fatto punto: più affidabile del confronto tra punteggi */
export function withAction(e: LiveEvent, a: LiveAction | undefined): LiveEvent {
  return a ? { ...e, side: a.side, detail: { ...a.detail, text: e.text } } : e;
}

/** Eventi di cronaca tenuti per la diretta: abbastanza per una partita intera al tie-break (statistiche e grafico) */
export const LIVE_EVENTS_MAX = 600;

export interface LiveSnapshot {
  events: LiveEvent[];
  sets: SetScore[];
  completed: boolean[];
  /** Squadra al servizio sullo 0-0, per numero di set (solo i set in cui l'admin l'ha scelta) */
  firstServe: Record<number, 'us' | 'opp'>;
  /** Impronta delle righe di set_partita: se cambia (fetchLiveSetsKey) il punteggio va riletto */
  setsKey: string;
}

/** Impronta del punteggio: stessi campi in fetchLive e fetchLiveSetsKey */
const SETS_KEY_COLS = 'numero_set, punti_nostri, punti_avversario, completato, primo_servizio';
const setsKey = (rows: Row[]) => JSON.stringify(rows.map((s) => [s.numero_set, s.punti_nostri, s.punti_avversario, s.completato, s.primo_servizio ?? null]));

/** Lettura leggera del solo punteggio (righe di set_partita), per accorgersi di un punto perso dal Realtime */
export async function fetchLiveSetsKey(matchId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from(T.setPartita).select(SETS_KEY_COLS).eq('partita_id', matchId).order('numero_set');
  if (error) throw new Error(`set_partita: ${error.message}`);
  return setsKey((data as Row[] | null) ?? []);
}

export async function fetchLive(matchId: string): Promise<LiveSnapshot | null> {
  if (!supabase) return null;
  const [ev, st, az] = await Promise.all([
    supabase.from(T.eventiLive).select('*').eq('partita_id', matchId).order('creato_il', { ascending: false }).limit(LIVE_EVENTS_MAX),
    supabase.from(T.setPartita).select('*').eq('partita_id', matchId).order('numero_set'),
    // tabella facoltativa (migrazione 20261014_azioni_punto): senza, la cronaca resta solo testo
    supabase.from(T.azioniPunto).select('*').eq('partita_id', matchId),
  ]);
  // lettura non riuscita: meglio tenere il punteggio di prima che mostrarne uno vuoto
  if (st.error) throw new Error(`set_partita: ${st.error.message}`);
  if (ev.error) throw new Error(`eventi_live: ${ev.error.message}`);
  const sets = (st.data as Row[] | null) ?? [];
  const actions = new Map(((az.data as Row[] | null) ?? []).map(mapAction).filter((a): a is LiveAction => !!a).map((a) => [a.eventId, a]));
  return {
    events: withSides((ev.data as Row[] | null) ?? []).map((e) => withAction(e, actions.get(e.id))),
    sets: sets.map((s) => ({ our: num(s.punti_nostri) ?? 0, opp: num(s.punti_avversario) ?? 0 })),
    completed: sets.map((s) => s.completato === true),
    firstServe: Object.fromEntries(sets
      .filter((s) => s.primo_servizio === 'nostra' || s.primo_servizio === 'avversaria')
      .map((s) => [num(s.numero_set) ?? 0, s.primo_servizio === 'nostra' ? 'us' : 'opp'])),
    setsKey: setsKey(sets),
  };
}

/** Squadra al servizio sullo 0-0 del set: crea la riga del set se non c'è ancora (punti 0-0), altrimenti cambia solo questo dato */
export async function setFirstServe(matchId: string, set: number, side: 'us' | 'opp'): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.setPartita).upsert(
    { partita_id: matchId, numero_set: set, primo_servizio: side === 'us' ? 'nostra' : 'avversaria' },
    { onConflict: 'partita_id,numero_set' },
  );
  if (error) throw error;
}

/** Realtime: nuovi eventi di cronaca e aggiornamenti dei set (tabelle nella pubblicazione supabase_realtime) */
export function subscribeLive(matchId: string, onEvent: (e: LiveEvent) => void, onSets: () => void, onAction: (a: LiveAction) => void): Subscription {
  if (!supabase) return NO_SUBSCRIPTION;
  return tracked(supabase
    .channel(`live-${matchId}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: T.eventiLive, filter: `partita_id=eq.${matchId}` }, (p) =>
      onEvent(mapEvent(p.new as Row)),
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: T.setPartita, filter: `partita_id=eq.${matchId}` }, () => onSets())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: T.azioniPunto, filter: `partita_id=eq.${matchId}` }, (p) => {
      const a = mapAction(p.new as Row);
      if (a) onAction(a);
    }));
}

/** Canale della partita demo condivisa: punteggio ('live') o formazioni ('formazioni') */
export type DemoChannel<S> = { send: (rev: number, state: S) => void; close: () => void };

type DemoListener = { onState: (rev: number, state: unknown) => void; onSync: () => void };

/**
 * Un canale per argomento, aperto una volta e mai chiuso: con lo stesso nome realtime-js restituisce il canale esistente,
 * anche mentre si sta chiudendo, e riaprirlo subito dopo removeChannel lo lascerebbe morto. Chi si iscrive aggiunge solo un ascoltatore.
 */
const demoChannels = new Map<string, { ch: RealtimeChannel; listeners: Set<DemoListener>; joined: boolean; saves: Promise<void> }>();

/** Versione dello stato demo: l'ora della modifica, così resta crescente anche dopo aver ricaricato l'app */
export const demoRevision = (prev: number) => Math.max(Date.now(), prev + 1);

/**
 * Partita demo condivisa: lo stato passa tra i dispositivi col broadcast Realtime e resta salvato in demo_diretta
 * (non nelle partite vere: risultati e classifica non cambiano). rev (demoRevision) cresce a ogni modifica: si tiene
 * lo stato più recente. Entrando si legge lo stato salvato e, anche a ogni riconnessione, lo si chiede a chi è già collegato (sync).
 */
export function subscribeDemo<S>(kind: 'live' | 'formazioni', matchId: string, onState: (rev: number, state: S) => void, onSync: () => void): DemoChannel<S> {
  if (!supabase) return { send: () => {}, close: () => {} };
  const client = supabase;
  const topic = `demo-${kind}-${matchId}`;
  const key = `${kind}-${matchId}`;
  let entry = demoChannels.get(topic);
  if (!entry) {
    const listeners = new Set<DemoListener>();
    const ch = client.channel(topic)
      .on('broadcast', { event: 'state' }, ({ payload }) => listeners.forEach((l) => l.onState(payload.rev as number, payload.state)))
      .on('broadcast', { event: 'sync' }, () => listeners.forEach((l) => l.onSync()));
    const created = { ch, listeners, joined: false, saves: Promise.resolve() };
    ch.subscribe((status) => {
      created.joined = status === 'SUBSCRIBED';
      if (created.joined) ch.send({ type: 'broadcast', event: 'sync', payload: {} });
    });
    demoChannels.set(topic, created);
    entry = created;
  }
  const { ch, listeners } = entry;
  const listener: DemoListener = { onState: (rev, state) => onState(rev, state as S), onSync };
  listeners.add(listener);
  // canale già collegato: chi arriva adesso chiede subito lo stato
  if (entry.joined) ch.send({ type: 'broadcast', event: 'sync', payload: {} });
  // stato salvato: serve anche quando nessun altro dispositivo ha la demo aperta
  client.from(T.demoDiretta).select('stato, versione').eq('chiave', key).maybeSingle()
    .then(({ data, error }) => {
      if (error) console.warn('Stato demo non letto', error.message);
      else if (data && listeners.has(listener)) listener.onState(Number(data.versione), data.stato);
    });
  const saved = entry;
  return {
    send: (rev, state) => {
      ch.send({ type: 'broadcast', event: 'state', payload: { rev, state } });
      // salvataggi uno alla volta, nell'ordine delle modifiche (scrive solo l'admin)
      saved.saves = saved.saves
        .then(async () => {
          const { error } = await client.from(T.demoDiretta).upsert({ chiave: key, stato: state, versione: rev, aggiornato_il: new Date().toISOString() });
          if (error) console.warn('Stato demo non salvato', error.message);
        });
    },
    close: () => {
      listeners.delete(listener);
    },
  };
}

/** uuid v4 generato sul client: l'evento ha lo stesso id in locale e nel database (si riconosce l'eco del Realtime) */
export function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

/**
 * Livescore FIPAV fuori servizio per la nostra partita (migrazione 20261121190000): partita live, iniziata da oltre 15'
 * e nessun punteggio dall'agente negli ultimi 15'. In quel caso l'admin torna a inserire il punteggio a mano.
 * Funzione assente o errore: false (resta il punteggio automatico).
 */
export async function fetchLivescoreFuoriServizio(matchId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('livescore_fuori_servizio', { p_partita: matchId });
  if (error) {
    if (error.code !== 'PGRST202') console.warn('Stato livescore non letto', error.message);
    return false;
  }
  return data === true;
}

/** Azione del punto (giocatrice, fondamentale, zona) per le statistiche: se non si salva resta la riga di cronaca */
async function pushAction(matchId: string, e: LiveEvent): Promise<void> {
  if (!supabase || !e.detail) return;
  const d = e.detail;
  const { error } = await supabase.from(T.azioniPunto).insert({
    partita_id: matchId, evento_id: e.id, numero_set: e.set, squadra: e.side === 'opp' ? 'avversaria' : 'nostra',
    azione: d.action, fase: d.phase, zona: d.zone ?? null,
    formazione_id: d.player?.lineupId ?? null, giocatrice_id: d.player?.playerId ?? null, nome_giocatrice: d.player?.name ?? null,
    punteggio_nostro: e.our, punteggio_avversario: e.opp, frase_ai: d.aiText === true,
  });
  if (error) console.warn('Azione del punto non salvata', error.message);
}

/**
 * Admin, solo con il livescore FIPAV fuori servizio: punto inserito a mano.
 * Righe di cronaca (dalla più vecchia) e poi il punteggio del set in set_partita;
 * i set vinti e la fine partita li calcola il trigger aggiorna_risultato_partita.
 */
export async function pushLivePoint(
  matchId: string,
  p: { set: number; score: { our: number; opp: number }; completed: boolean; events: LiveEvent[] },
): Promise<void> {
  if (!supabase) return;
  for (const e of [...p.events].reverse()) {
    await pushLiveNote(matchId, e);
    if (e.detail) await pushAction(matchId, e);
  }
  const { error } = await supabase.from(T.setPartita).upsert(
    { partita_id: matchId, numero_set: p.set, punti_nostri: p.score.our, punti_avversario: p.score.opp, completato: p.completed },
    { onConflict: 'partita_id,numero_set' },
  );
  if (error) throw error;
}

/** Admin: riga di cronaca senza punto (azione dal +, dettata a voce, timeout, cambio), col punteggio del momento */
export async function pushLiveNote(matchId: string, e: LiveEvent): Promise<void> {
  if (!supabase) return;
  const row = { id: e.id, partita_id: matchId, numero_set: e.set, punteggio_nostro: e.our, punteggio_avversario: e.opp, descrizione: e.text };
  const { error } = await supabase.from(T.eventiLive).insert({ ...row, squadra: e.side === 'opp' ? 'avversaria' : 'nostra' });
  // colonna squadra assente (migrazione 20261101000200 non eseguita): la riga si salva lo stesso
  if (error?.code === 'PGRST204') {
    const retry = await supabase.from(T.eventiLive).insert(row);
    if (retry.error) throw retry.error;
  } else if (error) throw error;
}

/** Dati del punto per l'AI: chi ha fatto punto e il punteggio li decide l'app, l'AI scrive solo le frasi */
export interface CommentaryRequest {
  squadra: string;
  avversaria: string;
  puntoA: 'us' | 'opp';
  azione: PointAction;
  fase: PointPhase;
  zona?: number | null;
  giocatrice?: string | null;
  set: number;
  nostri: number;
  loro: number;
  chiudeSet?: boolean;
  evita?: string[];
}

/** Frasi di cronaca proposte dall'AI (Edge Function cronaca-ai con Groq, solo staff/admin) */
export async function suggestCommentary(req: CommentaryRequest): Promise<string[]> {
  if (!supabase) throw new Error('Supabase non configurato');
  const { data, error } = await supabase.functions.invoke('cronaca-ai', { body: req });
  if (error) throw error;
  const frasi = (data as { frasi?: unknown } | null)?.frasi;
  return Array.isArray(frasi) ? frasi.filter((f): f is string => typeof f === 'string') : [];
}

/** Timeout o cambio: riga di cronaca senza punto. puntoA è la squadra che chiede il timeout o fa il cambio */
export interface NoteCommentaryRequest {
  tipo: 'timeout' | 'cambio';
  squadra: string;
  avversaria: string;
  puntoA: 'us' | 'opp';
  entra?: string | null;
  esce?: string | null;
  set: number;
  nostri: number;
  loro: number;
  evita?: string[];
}

/** Frasi di cronaca dall'AI per un timeout o un cambio (stessa Edge Function cronaca-ai) */
export async function suggestNoteCommentary(req: NoteCommentaryRequest): Promise<string[]> {
  if (!supabase) throw new Error('Supabase non configurato');
  const { data, error } = await supabase.functions.invoke('cronaca-ai', { body: req });
  if (error) throw error;
  const frasi = (data as { frasi?: unknown } | null)?.frasi;
  return Array.isArray(frasi) ? frasi.filter((f): f is string => typeof f === 'string') : [];
}

/**
 * Testo di un pezzo dell'audio della diretta (Edge Function trascrivi-audio: Groq Whisper e correzione AI, solo staff/admin).
 * previous: fine del testo del pezzo prima, per ricucire le parole tagliate.
 */
export async function transcribeAudio(audio: Blob, fileName: string, context: string, previous = ''): Promise<string> {
  if (!supabase) throw new Error('Supabase non configurato');
  const body = new FormData();
  body.append('audio', audio, fileName);
  body.append('contesto', context);
  body.append('precedente', previous);
  const { data, error } = await supabase.functions.invoke('trascrivi-audio', { body, timeout: 30000 });
  if (error) throw error;
  const testo = (data as { testo?: unknown } | null)?.testo;
  return typeof testo === 'string' ? testo : '';
}

// ---------- assistente ----------

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Risposta dell'assistente in chat (Edge Function assistente con Groq, solo utenti autenticati, limite giornaliero) */
/** La funzione assistente ha rifiutato la domanda: manca il consenso (o è stato revocato da un altro dispositivo) */
export class ConsensoAssistenteMancante extends Error {}

export async function askAssistant(history: AssistantMessage[]): Promise<{ reply: string; limitReached: boolean }> {
  if (!supabase) throw new Error('Supabase non configurato');
  const { data, error } = await supabase.functions.invoke('assistente', { body: { messages: history.slice(-10) }, timeout: 45000 });
  if (error) {
    const res = (error as { context?: unknown }).context;
    if (res instanceof Response && res.status === 403) {
      const b = (await res.clone().json().catch(() => null)) as { consenso_richiesto?: unknown } | null;
      if (b?.consenso_richiesto === true) throw new ConsensoAssistenteMancante();
    }
    throw error;
  }
  const d = data as { reply?: unknown; limite_raggiunto?: unknown } | null;
  if (typeof d?.reply !== 'string' || !d.reply) throw new Error('Risposta non valida');
  return { reply: d.reply, limitReached: d.limite_raggiunto === true };
}

// ---------- formazioni ----------

const RUOLI: PlayerRole[] = ['palleggiatrice', 'schiacciatrice', 'centrale', 'opposto', 'libero'];

function mapLineup(r: Row): LineupPlayer {
  const role = str(r.ruolo) as PlayerRole;
  return {
    id: str(r.id),
    team: r.squadra === 'avversaria' ? 'opp' : 'us',
    playerId: (r.giocatrice_id as string | null) ?? null,
    number: num(r.numero_maglia),
    name: str(r.nome),
    role: RUOLI.includes(role) ? role : null,
    isCaptain: r.capitana === true,
    zone: num(r.zona),
    isLibero: r.libero === true,
    order: num(r.ordine) ?? 0,
  };
}

const lineupRow = (matchId: string, p: LineupPlayer) => ({
  id: p.id, partita_id: matchId, squadra: p.team === 'opp' ? 'avversaria' : 'nostra', giocatrice_id: p.playerId ?? null,
  numero_maglia: p.number, nome: p.name, ruolo: p.role, capitana: p.isCaptain, zona: p.zone, ordine: p.order,
  // solo se serve: le righe nuove si salvano anche prima della migrazione della colonna libero
  ...(p.isLibero ? { libero: true } : {}),
});

/** Rosa di una squadra del girone (anche avversaria), per numero di maglia: si sceglie da qui la formazione */
export async function fetchTeamRoster(teamId: string): Promise<Player[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(T.giocatrici).select(COLONNE_GIOCATRICI).eq('squadra_id', teamId).eq('attiva', true)
    .order('numero_maglia', { nullsFirst: false });
  if (error) throw error;
  return ((data as Row[] | null) ?? []).map(mapPlayer);
}

/** Formazioni della partita; null se la tabella non è raggiungibile (es. migrazione non ancora eseguita) */
export async function fetchLineup(matchId: string): Promise<LineupPlayer[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from(T.formazioni).select('*').eq('partita_id', matchId).order('ordine');
  if (error) {
    console.warn('Formazioni non disponibili', error.message);
    return null;
  }
  return ((data as Row[] | null) ?? []).map(mapLineup);
}

export async function insertLineup(matchId: string, players: LineupPlayer[]): Promise<void> {
  if (!supabase || !players.length) return;
  const { error } = await supabase.from(T.formazioni).insert(players.map((p) => lineupRow(matchId, p)));
  if (error) throw error;
}

/** Numero, nome e ruolo di una giocatrice a referto (il collegamento alla sua scheda resta) */
export async function updateLineupPlayer(id: string, f: { number: number | null; name: string; role: PlayerRole | null }): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.formazioni).update({ numero_maglia: f.number, nome: f.name, ruolo: f.role }).eq('id', id);
  if (error) throw error;
}

export async function setLineupZone(id: string, zone: number | null): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.formazioni).update({ zona: zone }).eq('id', id);
  if (error) throw error;
}

/** Sceglie il libero della squadra (id null = nessuno): prima si toglie il precedente, c'è un solo libero per squadra */
export async function setLineupLibero(matchId: string, team: 'us' | 'opp', id: string | null): Promise<void> {
  if (!supabase) return;
  const squadra = team === 'opp' ? 'avversaria' : 'nostra';
  const off = await supabase.from(T.formazioni).update({ libero: false }).eq('partita_id', matchId).eq('squadra', squadra).eq('libero', true);
  if (off.error) throw off.error;
  if (!id) return;
  const on = await supabase.from(T.formazioni).update({ libero: true }).eq('id', id);
  if (on.error) throw on.error;
}

/** Sceglie la capitana della squadra nella partita (id null = nessuna): come per il libero, una sola per squadra */
export async function setLineupCaptain(matchId: string, team: 'us' | 'opp', id: string | null): Promise<void> {
  if (!supabase) return;
  const squadra = team === 'opp' ? 'avversaria' : 'nostra';
  const off = await supabase.from(T.formazioni).update({ capitana: false }).eq('partita_id', matchId).eq('squadra', squadra).eq('capitana', true);
  if (off.error) throw off.error;
  if (!id) return;
  const on = await supabase.from(T.formazioni).update({ capitana: true }).eq('id', id);
  if (on.error) throw on.error;
}

export async function deleteLineupPlayer(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.formazioni).delete().eq('id', id);
  if (error) throw error;
}

export function subscribeLineup(matchId: string, onChange: () => void): () => void {
  if (!supabase) return () => {};
  const client = supabase;
  const ch = client
    .channel(`formazioni-${matchId}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: T.formazioni, filter: `partita_id=eq.${matchId}` }, onChange)
    .subscribe();
  return () => {
    client.removeChannel(ch);
  };
}

export const youtubeThumb = (id: string) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Voti MVP di una partita: conteggi per giocatrice della rosa e voto dell'utente (migrazione 20261017_statistiche_giocatrici_e_mvp) */
export interface MvpVotes {
  counts: Record<string, number>;
  mine: string | null;
}

export async function fetchMvpVotes(matchId: string, userId: string | null): Promise<MvpVotes | null> {
  if (!supabase) return null;
  const [cnt, own] = await Promise.all([
    supabase.rpc('voti_mvp_partita', { p_partita: matchId }),
    userId ? supabase.from(T.votiMvp).select('giocatrice_id').eq('partita_id', matchId).eq('utente_id', userId).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  if (cnt.error) throw cnt.error;
  const counts: Record<string, number> = {};
  for (const r of (cnt.data as Row[] | null) ?? []) counts[str(r.giocatrice_id)] = num(r.voti) ?? 0;
  return { counts, mine: ((own.data as Row | null)?.giocatrice_id as string | null) ?? null };
}

/**
 * Voti MVP in tempo reale (migrazione 20261127000000_voti_mvp_tempo_reale): a ogni voto dato, spostato o tolto
 * arriva il nuovo totale della giocatrice, senza ricaricare
 */
export function subscribeMvpVotes(matchId: string, onCount: (playerId: string, votes: number) => void): Subscription {
  if (!supabase) return NO_SUBSCRIPTION;
  return tracked(supabase
    .channel(`voti-mvp-${matchId}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: T.votiMvpConteggi, filter: `partita_id=eq.${matchId}` }, (payload) => {
      const row = payload.new as Row | undefined;
      if (row && row.giocatrice_id) onCount(str(row.giocatrice_id), num(row.voti) ?? 0);
    }));
}

/**
 * MVP votata delle partite indicate (migrazione 20261201000300_mvp_partita_conclusa): solo partite in casa concluse
 * con almeno un voto; a pari voti decidono punti e attacchi, come nel pannello del voto
 */
export async function fetchMatchMvps(matchIds: string[]): Promise<Map<string, MatchMvp>> {
  const out = new Map<string, MatchMvp>();
  if (!supabase || !matchIds.length) return out;
  const { data, error } = await supabase.rpc('mvp_partite', { p_partite: matchIds });
  if (error) throw error;
  for (const r of (data as Row[] | null) ?? []) {
    const id = str(r.partita_id);
    const m = out.get(id) ?? { players: [], votes: num(r.voti) ?? 0, total: num(r.voti_totali) ?? 0, shared: r.condivisa === true, decidedBy: (r.decisa_da as string | null) ?? null };
    m.players.push({ id: str(r.giocatrice_id), name: str(r.nome), number: num(r.numero_maglia), side: r.squadra === 'avversaria' ? 'opp' : 'us' });
    out.set(id, m);
  }
  return out;
}

/** Un voto per utente e partita: votare di nuovo cambia la giocatrice scelta */
export async function voteMvp(matchId: string, userId: string, playerId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.votiMvp).upsert(
    { partita_id: matchId, utente_id: userId, giocatrice_id: playerId, aggiornato_il: new Date().toISOString() },
    { onConflict: 'partita_id,utente_id' },
  );
  if (error) throw error;
}

/** Toglie il voto dell'utente per la partita (policy voti_mvp_cancellazione: solo il proprio) */
export async function unvoteMvp(matchId: string, userId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.votiMvp).delete().eq('partita_id', matchId).eq('utente_id', userId);
  if (error) throw error;
}

// ---------- agente livescore (migrazione 20261101000100_log_agente) ----------

export type AgentLevel = 'info' | 'avviso' | 'errore';

/** Ultimo segnale di un agente (vista stato_agenti) */
export interface AgentStatus {
  agent: string;
  lastSeen: Date;
  lastEvent: string;
  lastLevel: AgentLevel;
  lastMessage: string;
}

export interface AgentLogEntry {
  id: number;
  at: Date;
  agent: string;
  level: AgentLevel;
  event: string;
  matchNumber: number | null;
  message: string;
}

/** tutti; problemi = avvisi ed errori; punteggi = aggiornamenti e correzioni scritti */
export type AgentLogFilter = 'tutti' | 'problemi' | 'punteggi';

const agentLevel = (v: unknown): AgentLevel => (v === 'avviso' || v === 'errore' ? v : 'info');

function mapAgentLog(r: Row): AgentLogEntry {
  return {
    id: num(r.id) ?? 0,
    at: new Date(str(r.creato_il)),
    agent: str(r.agente),
    level: agentLevel(r.livello),
    event: str(r.evento),
    matchNumber: num(r.numero_gara),
    message: str(r.messaggio),
  };
}

export function agentLogMatches(e: AgentLogEntry, filter: AgentLogFilter): boolean {
  if (filter === 'problemi') return e.level !== 'info';
  if (filter === 'punteggi') return e.event === 'aggiornamento' || e.event === 'correzione';
  return true;
}

/** Staff/admin (policy log_agente_lettura_staff): per gli altri la vista torna vuota */
export async function fetchAgentStatus(): Promise<AgentStatus[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(T.statoAgenti).select('*').order('agente');
  if (error) throw error;
  return ((data as Row[] | null) ?? []).map((r) => ({
    agent: str(r.agente),
    lastSeen: new Date(str(r.ultimo_segnale)),
    lastEvent: str(r.ultimo_evento),
    lastLevel: agentLevel(r.ultimo_livello),
    lastMessage: str(r.ultimo_messaggio),
  }));
}

export async function fetchAgentLog(filter: AgentLogFilter = 'tutti', limit = 200): Promise<AgentLogEntry[]> {
  if (!supabase) return [];
  let q = supabase.from(T.logAgente).select('id, creato_il, agente, livello, evento, numero_gara, messaggio')
    .order('creato_il', { ascending: false }).limit(limit);
  if (filter === 'problemi') q = q.in('livello', ['avviso', 'errore']);
  if (filter === 'punteggi') q = q.in('evento', ['aggiornamento', 'correzione']);
  const { data, error } = await q;
  if (error) throw error;
  return ((data as Row[] | null) ?? []).map(mapAgentLog);
}

/** Realtime: ogni nuova riga di log_agente (arriva solo a staff/admin, per la RLS) */
export function subscribeAgentLog(onInsert: (e: AgentLogEntry) => void): () => void {
  if (!supabase) return () => {};
  const client = supabase;
  const ch = client
    .channel(`log-agente-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: T.logAgente }, (payload) => onInsert(mapAgentLog(payload.new as Row)))
    .subscribe();
  return () => {
    client.removeChannel(ch);
  };
}

// ---------- punteggi dell'agente per la striscia BORDO CAMPO (migrazioni 20261112000100_punteggi_agente e 20261115000200_bordo_campo) ----------

/** Ultimo punteggio di una gara letto dall'agente livescore, con i nomi delle squadre */
export interface AgentScore {
  matchNumber: number;
  home: string;
  away: string;
  ours: boolean;
  /** programmata: gara della giornata non ancora iniziata (testo "Casa - Ospite · inizia alle 18:00") */
  status: 'live' | 'conclusa' | 'programmata' | string;
  setsHome: number;
  setsAway: number;
  partials: { set: number; home: number; away: number }[];
  /** Es. "Zero5 Castellana Grotte 21-17 V&V Modena · 1° set · set 0-0" */
  text: string;
  at: Date;
  /** Giornata e girone della gara (solo da bordo_campo): il tocco sulla striscia apre la giornata */
  giornata: number | null;
  girone: string | null;
}

/**
 * Pubblica (funzione security definer bordo_campo): i punteggi di tutte le gare della giornata in corso,
 * finché l'agente la sta seguendo (vuota fuori dalla finestra). La nostra per prima, poi le live, poi quelle in programma
 * (con l'orario d'inizio, finché l'agente non legge il primo punteggio: migrazione 20261121164952), poi le finali.
 * Senza la migrazione 20261115000200 si ripiega sulle gare aggiornate negli ultimi 5 minuti.
 */
export async function fetchAgentScores(): Promise<AgentScore[]> {
  if (!supabase) return [];
  let { data, error } = await supabase.rpc('bordo_campo');
  if (error?.code === 'PGRST202') ({ data, error } = await supabase.rpc('punteggi_agente', { p_minuti: 5 }));
  if (error) throw error;
  return ((data as Row[] | null) ?? []).map((r) => ({
    matchNumber: num(r.numero_gara) ?? 0,
    home: str(r.casa),
    away: str(r.ospite),
    ours: r.nostra === true,
    status: str(r.stato),
    setsHome: num(r.set_casa) ?? 0,
    setsAway: num(r.set_ospite) ?? 0,
    partials: Array.isArray(r.parziali)
      ? (r.parziali as Row[]).map((p) => ({ set: num(p.set) ?? 0, home: num(p.casa) ?? 0, away: num(p.ospite) ?? 0 }))
      : [],
    text: str(r.testo),
    at: new Date(str(r.aggiornato_il)),
    giornata: num(r.giornata),
    girone: (r.girone as string | null) || null,
  }));
}

// ---------- tabellino DataVolley: punti in attacco (migrazione 20261114000200_tabellino_attacco) ----------

/** Riga di statistiche_attacco: una giocatrice in un set */
export interface AttackRow {
  team: 'us' | 'opp';
  set: number;
  number: number;
  name: string;
  playerId: string | null;
  attempts: number;
  errors: number;
  blocked: number;
  points: number;
  /** set ricavato dal foglio finale per differenza */
  derived: boolean;
}

function mapAttack(r: Row): AttackRow {
  return {
    team: r.squadra === 'avversaria' ? 'opp' : 'us',
    set: num(r.numero_set) ?? 1,
    number: num(r.numero_maglia) ?? 0,
    name: str(r.nome),
    playerId: (r.giocatrice_id as string | null) ?? null,
    attempts: num(r.tentativi) ?? 0,
    errors: num(r.errori) ?? 0,
    blocked: num(r.murati) ?? 0,
    points: num(r.punti) ?? 0,
    derived: r.derivato === true,
  };
}

/** Statistiche d'attacco confermate della partita, per set (lettura pubblica); vuoto se la migrazione non c'è */
export async function fetchAttacco(matchId: string): Promise<AttackRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(T.statisticheAttacco).select('*').eq('partita_id', matchId);
  if (error) {
    console.warn('Statistiche attacco non disponibili', error.message);
    return [];
  }
  return ((data as Row[] | null) ?? []).map(mapAttack);
}

/** Realtime: le statistiche cambiano quando lo staff conferma un foglio */
export function subscribeAttacco(matchId: string, onChange: () => void): Subscription {
  if (!supabase) return NO_SUBSCRIPTION;
  return tracked(supabase
    .channel(`attacco-${matchId}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: T.statisticheAttacco, filter: `partita_id=eq.${matchId}` }, onChange));
}

/** Punti in attacco di stagione di una giocatrice della rosa (somma delle partite con tabellino) */
export async function fetchAttaccoGiocatrice(playerId: string): Promise<{ points: number; attempts: number; matches: number; perc: number | null } | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from(T.attaccoPartita).select('punti, tentativi').eq('giocatrice_id', playerId).eq('squadra', 'nostra');
  if (error || !data?.length) return null;
  const rows = data as Row[];
  const points = rows.reduce((n, r) => n + (num(r.punti) ?? 0), 0);
  const attempts = rows.reduce((n, r) => n + (num(r.tentativi) ?? 0), 0);
  return { points, attempts, matches: rows.length, perc: attempts ? Math.round((100 * points) / attempts) : null };
}

/** Esito della lettura AI di un foglio */
export interface TabellinoResult {
  id: string;
  status: 'letto' | 'errore';
  data: Tabellino | null;
  error: string | null;
  /** problemi della squadra avversaria (la nostra si può salvare lo stesso) */
  warnings: string[];
}

/** Messaggio leggibile da un errore di functions.invoke (il corpo JSON ha { error }) */
async function functionError(error: unknown): Promise<Error> {
  const res = (error as { context?: unknown }).context;
  if (res instanceof Response) {
    const b = (await res.clone().json().catch(() => null)) as { error?: unknown } | null;
    if (typeof b?.error === 'string') return new Error(b.error);
  }
  return error instanceof Error ? error : new Error('Operazione non riuscita');
}

/** Rilegge con l'AI un tabellino già caricato (Edge Function leggi-tabellino) */
export async function leggiTabellino(id: string): Promise<TabellinoResult> {
  if (!supabase) throw new Error('Supabase non configurato');
  const { data, error } = await supabase.functions.invoke('leggi-tabellino', { body: { tabellinoId: id }, timeout: 90000 });
  if (error) throw await functionError(error);
  const d = (data ?? {}) as { stato?: unknown; dati?: unknown; errore?: unknown; avvisi?: unknown };
  return {
    id,
    status: d.stato === 'letto' ? 'letto' : 'errore',
    data: d.dati && typeof d.dati === 'object' ? (d.dati as Tabellino) : null,
    error: typeof d.errore === 'string' ? d.errore : null,
    warnings: Array.isArray(d.avvisi) ? d.avvisi.filter((x): x is string => typeof x === 'string') : [],
  };
}

/**
 * Foto del tabellino (staff): ridimensionata a ~2000 px sul lato lungo, JPEG 0.8, nel bucket privato "tabellini";
 * poi la riga in tabellini e la lettura AI. set null = foglio finale.
 */
export async function caricaTabellino(matchId: string, uri: string, set: number | null): Promise<TabellinoResult> {
  if (!supabase) throw new Error('Supabase non configurato');
  const img = await preparaImmagine(uri, { maxLato: 2000, qualita: 0.8 });
  const id = newId();
  const path = `${matchId}/${set ? `set-${set}` : 'finale'}-${id}.jpg`;
  const up = await supabase.storage.from(T.tabellini).upload(path, daBase64(img.base64), { contentType: 'image/jpeg' });
  if (up.error) throw new Error(`Foto non caricata: ${up.error.message}`);
  const ins = await supabase.from(T.tabellini).insert({ id, partita_id: matchId, numero_set: set, percorso_immagine: path });
  if (ins.error) throw new Error(`Tabellino non salvato: ${ins.error.message}`);
  return leggiTabellino(id);
}

/** Conferma dello staff con i dati rivisti: scrive le statistiche (RPC conferma_tabellino) */
export async function confermaTabellino(id: string, data: Tabellino): Promise<{ rows: number; notes: string[] }> {
  if (!supabase) throw new Error('Supabase non configurato');
  const { data: out, error } = await supabase.rpc('conferma_tabellino', { p_tabellino: id, p_dati: data });
  if (error) throw new Error(error.message);
  const o = (out ?? {}) as { righe?: unknown; note?: unknown };
  return { rows: num(o.righe) ?? 0, notes: Array.isArray(o.note) ? o.note.map(String) : [] };
}

// ---------- gestione contenuti (staff/admin): news e media ----------

export type NewsCategoryKey = 'societa' | 'prima_squadra' | 'giovanili' | 'sponsor';

/** News come la vede lo staff: anche quelle non pubblicate e delle giovanili */
export interface NewsDraft {
  id: string | null;
  title: string;
  body: string;
  category: NewsCategoryKey;
  /** AAAA-MM-GG */
  date: string;
  /** percorso "news/<file>.jpg" (o URL) già salvato */
  coverPath: string | null;
  published: boolean;
  source: NewsSource | null;
}

const NEWS_CAT: NewsCategoryKey[] = ['societa', 'prima_squadra', 'giovanili', 'sponsor'];

function mapNewsDraft(r: Row): NewsDraft {
  return {
    id: str(r.id),
    title: str(r.titolo),
    body: str(r.corpo),
    category: NEWS_CAT.includes(r.categoria as NewsCategoryKey) ? (r.categoria as NewsCategoryKey) : 'societa',
    date: str(r.pubblicato_il).slice(0, 10),
    coverPath: (r.url_immagine_copertina as string | null) || null,
    published: r.pubblicata === true,
    source: FONTI_NOTIZIA.includes(r.fonte as NewsSource) ? (r.fonte as NewsSource) : null,
  };
}

export async function fetchNewsAdmin(limit = 30): Promise<NewsDraft[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(T.notizie).select('*').order('pubblicato_il', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return ((data as Row[] | null) ?? []).map(mapNewsDraft);
}

/** Proposta dell'AI da uno screenshot (Edge Function news-da-screenshot); box in pixel dell'immagine inviata */
export interface NewsProposal {
  title: string;
  body: string;
  category: NewsCategoryKey;
  date: string;
  /** data stimata dal tempo relativo del post ("3 g") */
  estimated: boolean;
  slug: string;
  box: { x1: number; y1: number; x2: number; y2: number } | null;
}

export async function newsDaScreenshot(img: { base64: string; width: number; height: number }, today: string): Promise<NewsProposal> {
  if (!supabase) throw new Error('Supabase non configurato');
  const { data, error } = await supabase.functions.invoke('news-da-screenshot', {
    body: { immagine: img.base64, larghezza: img.width, altezza: img.height, oggi: today },
    timeout: 90000,
  });
  if (error) throw await functionError(error);
  const d = (data ?? {}) as Row;
  const b = d.box as Row | null;
  return {
    title: str(d.titolo),
    body: str(d.corpo),
    category: NEWS_CAT.includes(d.categoria as NewsCategoryKey) ? (d.categoria as NewsCategoryKey) : 'societa',
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(d.data)) ? str(d.data) : today,
    estimated: d.stimata === true,
    slug: str(d.slug),
    box: b ? { x1: num(b.x1) ?? 0, y1: num(b.y1) ?? 0, x2: num(b.x2) ?? 0, y2: num(b.y2) ?? 0 } : null,
  };
}

/** Ora di pubblicazione: adesso se la data è oggi, altrimenti le 10:00 convenzionali (come lo script) */
function publishedAt(date: string, today: string): string {
  return date === today ? new Date().toISOString() : `${date}T10:00:00+00:00`;
}

/**
 * Salva la news: copertina in news/<data>-<slug>.jpg (stesso formato dello script news_da_screenshot.py),
 * poi insert o update di notizie. Con pubblicata = true le notifiche push partono dai trigger.
 */
export async function salvaNews(n: NewsDraft, opts: { slug: string; today: string; cover?: { base64: string } | null }): Promise<string> {
  if (!supabase) throw new Error('Supabase non configurato');
  let coverPath = n.coverPath;
  if (opts.cover) {
    const file = `${n.date}-${slugify(opts.slug || n.title).slice(0, 60).replace(/-+$/, '') || 'news'}.jpg`;
    const up = await supabase.storage.from('news').upload(file, daBase64(opts.cover.base64), { contentType: 'image/jpeg', upsert: true });
    if (up.error) throw new Error(`Copertina non caricata: ${up.error.message}`);
    coverPath = `news/${file}`;
  }
  const row = {
    titolo: n.title.trim(), corpo: n.body.trim(), categoria: n.category, url_immagine_copertina: coverPath,
    pubblicato_il: publishedAt(n.date, opts.today), pubblicata: n.published, fonte: n.source,
  };
  if (n.id) {
    const { error } = await supabase.from(T.notizie).update(row).eq('id', n.id);
    if (error) throw new Error(error.message);
    return n.id;
  }
  const { data, error } = await supabase.from(T.notizie).insert({ ...row, autore: 'Arena Volley Team' }).select('id').single();
  if (error) throw new Error(error.message);
  return str((data as Row).id);
}

export async function setNewsPubblicata(id: string, published: boolean): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.notizie).update({ pubblicata: published }).eq('id', id);
  if (error) throw new Error(error.message);
}

/** Video o podcast come lo vede lo staff (anche non pubblicato) */
export interface MediaDraft {
  id: string | null;
  type: 'video' | 'podcast';
  title: string;
  /** id YouTube, link YouTube o URL esterno */
  ref: string;
  /** Etichetta libera mostrata accanto a VIDEO/PODCAST e usata come titolo della notifica (es. "Highlights") */
  label: string;
  cover: string | null;
  published: boolean;
  date: string;
}

function mapMediaDraft(r: Row): MediaDraft {
  return {
    id: str(r.id),
    type: r.tipo === 'podcast' ? 'podcast' : 'video',
    title: str(r.titolo),
    ref: str(r.riferimento_esterno),
    label: str(r.etichetta),
    cover: (r.url_immagine_copertina as string | null) || null,
    published: r.pubblicato === true,
    date: str(r.pubblicato_il),
  };
}

export async function fetchMediaAdmin(limit = 30): Promise<MediaDraft[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(T.media).select('*').order('pubblicato_il', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return ((data as Row[] | null) ?? []).map(mapMediaDraft);
}

/**
 * Salva video/podcast; la copertina facoltativa va nel bucket "news" (cartella media/) e in tabella c'è l'URL pubblico,
 * perché l'app usa url_immagine_copertina dei media così com'è. Con pubblicato = true parte la notifica push (trigger).
 */
export async function salvaMedia(m: MediaDraft, cover?: { base64: string } | null): Promise<string> {
  if (!supabase) throw new Error('Supabase non configurato');
  let coverUrl = m.cover;
  if (cover) {
    const file = `media/${new Date().toISOString().slice(0, 10)}-${slugify(m.title).slice(0, 60).replace(/-+$/, '') || 'media'}-${newId().slice(0, 8)}.jpg`;
    const up = await supabase.storage.from('news').upload(file, daBase64(cover.base64), { contentType: 'image/jpeg', upsert: true });
    if (up.error) throw new Error(`Copertina non caricata: ${up.error.message}`);
    coverUrl = supabase.storage.from('news').getPublicUrl(file).data.publicUrl;
  }
  const row = {
    tipo: m.type, titolo: m.title.trim(), riferimento_esterno: m.ref.trim(), etichetta: m.label.trim() || null,
    url_immagine_copertina: coverUrl, pubblicato: m.published,
  };
  if (m.id) {
    const { error } = await supabase.from(T.media).update(row).eq('id', m.id);
    if (error) throw new Error(error.message);
    return m.id;
  }
  const { data, error } = await supabase.from(T.media).insert(row).select('id').single();
  if (error) throw new Error(error.message);
  return str((data as Row).id);
}

export async function setMediaPubblicato(id: string, published: boolean): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(T.media).update({ pubblicato: published }).eq('id', id);
  if (error) throw new Error(error.message);
}

/** Partita demo ricominciata (admin): via statistiche e tabellini di prova; le foto restano nel bucket privato */
export async function azzeraTabellinoDemo(matchId: string): Promise<void> {
  if (!supabase) return;
  const st = await supabase.from(T.statisticheAttacco).delete().eq('partita_id', matchId);
  if (st.error) throw new Error(st.error.message);
  const tb = await supabase.from(T.tabellini).delete().eq('partita_id', matchId);
  if (tb.error) throw new Error(tb.error.message);
}

// ---------- statistiche per Altro > Tools amministratore (migrazione 20261201000200_assistente_compatto) ----------

/** Token Groq dell'assistente in un periodo */
export interface TokenPeriod {
  /** domande arrivate a Groq (una riga di uso_token_assistente ciascuna) */
  answers: number;
  /** chiamate a Groq: più di una per domanda quando l'assistente usa uno strumento */
  calls: number;
  input: number;
  output: number;
  total: number;
}

export interface AdminStats {
  updatedAt: Date;
  users: { total: number; last7: number; last30: number; byProvider: Record<string, number>; byRole: Record<string, number> };
  assistant: { consents: number; today: number; last7: number; last30: number; total: number; activeUsers30: number };
  tokens: {
    today: TokenPeriod;
    last7: TokenPeriod;
    last30: TokenPeriod & { avgPerAnswer: number; maxPerAnswer: number };
    outcomes30: Record<string, number>;
    models30: { model: string; answers: number; tokens: number }[];
  };
}

const counts = (v: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries((v as Row | null) ?? {}).map(([k, n]) => [k, num(n) ?? 0]));

const tokenPeriod = (v: unknown): TokenPeriod => {
  const r = (v as Row | null) ?? {};
  return { answers: num(r.risposte) ?? 0, calls: num(r.chiamate) ?? 0, input: num(r.ingresso) ?? 0, output: num(r.uscita) ?? 0, total: num(r.totali) ?? 0 };
};

/** Utenti registrati, domande all'assistente e token Groq: solo admin (la funzione rifiuta gli altri) */
export async function fetchAdminStats(): Promise<AdminStats> {
  if (!supabase) throw new Error('Supabase non configurato');
  const { data, error } = await supabase.rpc('statistiche_admin');
  if (error) throw error;
  const d = (data as Row | null) ?? {};
  const u = (d.utenti as Row | null) ?? {};
  const a = (d.assistente as Row | null) ?? {};
  const t = (d.token as Row | null) ?? {};
  const t30 = (t.trenta_giorni as Row | null) ?? {};
  return {
    updatedAt: new Date(str(d.aggiornato_il) || Date.now()),
    users: {
      total: num(u.totale) ?? 0,
      last7: num(u.ultimi_7_giorni) ?? 0,
      last30: num(u.ultimi_30_giorni) ?? 0,
      byProvider: counts(u.per_accesso),
      byRole: counts(u.per_ruolo),
    },
    assistant: {
      consents: num(a.consensi_attivi) ?? 0,
      today: num(a.domande_oggi) ?? 0,
      last7: num(a.domande_7_giorni) ?? 0,
      last30: num(a.domande_30_giorni) ?? 0,
      total: num(a.domande_totali) ?? 0,
      activeUsers30: num(a.utenti_attivi_30_giorni) ?? 0,
    },
    tokens: {
      today: tokenPeriod(t.oggi),
      last7: tokenPeriod(t.sette_giorni),
      last30: { ...tokenPeriod(t30), avgPerAnswer: num(t30.media_per_risposta) ?? 0, maxPerAnswer: num(t30.massimo_per_risposta) ?? 0 },
      outcomes30: counts(t.esiti_30_giorni),
      models30: (Array.isArray(t.modelli_30_giorni) ? (t.modelli_30_giorni as Row[]) : [])
        .map((m) => ({ model: str(m.modello), answers: num(m.risposte) ?? 0, tokens: num(m.token) ?? 0 })),
    },
  };
}
