// Strumento consulta_dati dell'assistente: query di sola lettura su viste in whitelist (public.ai_*).
// Il modello sceglie vista, filtri, ordinamento e limite; qui si valida tutto (campi e operatori ammessi,
// tipi dei valori) e si costruisce la query con supabase-js. Nessun SQL scritto dal modello.
// Le viste "pronte" (prossime_partite, ultimi_risultati, ...) hanno filtri fissi: si chiamano anche senza filtri.
// Per dare all'assistente un dato nuovo: creare una vista ai_* (solo colonne pubbliche, security_invoker,
// select ad authenticated) e aggiungerla a VISTE.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

type Tipo = 'testo' | 'numero' | 'booleano' | 'data' | 'id' | 'json';
interface Campo {
  tipo: Tipo;
  /** filtrabile e ordinabile ma non restituito (es. id usati per collegare le viste, ordine) */
  nascosto?: boolean;
}
interface Vista {
  tabella: string;
  descrizione: string;
  campi: Record<string, Campo>;
  ordine: [string, boolean][]; // [campo, decrescente]
  /** filtri sempre applicati (viste pronte) */
  // deno-lint-ignore no-explicit-any
  fissi?: (q: any) => any;
  /** una riga per giocatrice: nel risultato si raggruppano per partita e squadra */
  raggruppa?: boolean;
  /** righe restituite se il modello non indica un limite */
  limite?: number;
}

const T = (tipo: Tipo, nascosto = false): Campo => ({ tipo, nascosto });

const CAMPI_PARTITA: Record<string, Campo> = {
  partita_id: T('id', true), competizione: T('testo'), girone: T('testo', true), fase: T('testo'), giornata: T('numero'),
  data_partita: T('data'), sede: T('testo'), squadra_casa: T('testo'), squadra_ospite: T('testo'),
  nostra_partita: T('booleano', true), stato: T('testo'), set_casa: T('numero'), set_ospite: T('numero'), parziali: T('json'),
  rinuncia: T('testo'),
};

export const VISTE: Record<string, Vista> = {
  // ---- viste pronte: di solito basta chiamarle senza filtri ----
  prossime_partite: {
    tabella: 'ai_partite',
    descrizione: 'nostre prossime partite',
    campi: CAMPI_PARTITA,
    fissi: (q) => q.eq('nostra_partita', true).eq('stato', 'in programma').gte('data_partita', new Date().toISOString()),
    ordine: [['data_partita', false]],
    limite: 3,
  },
  ultimi_risultati: {
    tabella: 'ai_partite',
    descrizione: 'nostri ultimi risultati, con parziali casa/ospite',
    campi: CAMPI_PARTITA,
    fissi: (q) => q.eq('nostra_partita', true).eq('stato', 'conclusa'),
    ordine: [['data_partita', true]],
    limite: 3,
  },
  partita_live: {
    tabella: 'ai_partita_live',
    descrizione: 'partite in corso con i punti di ogni set',
    campi: {
      partita: T('testo'), competizione: T('testo'), giornata: T('numero'), sede: T('testo'), set_casa: T('numero'),
      set_ospite: T('numero'), set_punti: T('json'), nostra_partita: T('booleano'),
    },
    ordine: [['nostra_partita', true]],
    limite: 5,
  },
  notizie: {
    tabella: 'ai_notizie',
    descrizione: 'ultime news',
    campi: { titolo: T('testo'), categoria: T('testo'), pubblicato_il: T('data'), testo: T('testo') },
    ordine: [['pubblicato_il', true]],
    limite: 3,
  },
  video_podcast: {
    tabella: 'ai_media',
    descrizione: 'ultimi video e podcast',
    campi: { tipo: T('testo'), titolo: T('testo'), etichetta: T('testo'), link: T('testo'), pubblicato_il: T('data') },
    ordine: [['pubblicato_il', true]],
    limite: 5,
  },
  sponsor: {
    tabella: 'ai_sponsor',
    descrizione: 'sponsor',
    campi: { nome: T('testo'), livello: T('testo'), sito: T('testo'), ordine: T('numero', true) },
    ordine: [['ordine', false]],
    limite: 40,
  },
  convenzioni: {
    tabella: 'ai_convenzioni',
    descrizione: 'convenzioni Arena Volley Card',
    campi: { nome: T('testo'), promozione: T('testo'), sito: T('testo'), ordine: T('numero', true) },
    ordine: [['ordine', false]],
    limite: 40,
  },
  // ---- viste generali: si filtrano sui campi ----
  partite: {
    tabella: 'ai_partite',
    descrizione: 'tutte le partite del girone, anche tra altre squadre',
    campi: { ...CAMPI_PARTITA, nostra_partita: T('booleano') },
    ordine: [['data_partita', false]],
  },
  classifica: {
    tabella: 'ai_classifica',
    descrizione: 'classifica',
    campi: {
      competizione: T('testo'), girone: T('testo'), posizione: T('numero'), squadra: T('testo'), punti: T('numero'),
      giocate: T('numero'), vinte: T('numero'), perse: T('numero'), vinte_3_0_3_1: T('numero'), vinte_3_2: T('numero'),
      perse_2_3: T('numero'), perse_0_3_1_3: T('numero'), set_vinti: T('numero'), set_persi: T('numero'),
      quoziente_set: T('numero'), punti_fatti: T('numero'), punti_subiti: T('numero'), quoziente_punti: T('numero'),
      penalita: T('numero'), aggiornato_il: T('data', true),
    },
    ordine: [['competizione', false], ['girone', false], ['posizione', false]],
  },
  rose: {
    tabella: 'ai_rose',
    descrizione: 'rose di tutte le squadre',
    campi: {
      squadra: T('testo'), citta: T('testo', true), girone: T('testo', true), campionato: T('testo', true), competizione: T('testo', true),
      nome: T('testo'), cognome: T('testo'), numero_maglia: T('numero'), ruolo: T('testo'), capitana: T('booleano'),
      altezza_cm: T('numero'), punti: T('numero'), ace: T('numero'), muri: T('numero'), allenatore: T('testo'),
    },
    ordine: [['squadra', false], ['numero_maglia', false]],
    limite: 30,
  },
  formazioni: {
    tabella: 'ai_formazioni',
    descrizione: 'giocatrici a referto per partita (titolare, posizione_starting_six I-VI, libero, capitana)',
    campi: {
      partita_id: T('id', true), partita: T('testo'), competizione: T('testo'), giornata: T('numero'), fase: T('testo'),
      data_partita: T('data'), squadra: T('testo'), numero_maglia: T('numero'), nome: T('testo'), ruolo: T('testo'),
      capitana: T('booleano'), libero: T('booleano'), titolare: T('booleano'), posizione_starting_six: T('testo'),
      ordine: T('numero', true),
    },
    ordine: [['data_partita', true], ['squadra', false], ['titolare', true], ['ordine', false]],
    raggruppa: true,
  },
  statistiche_attacco: {
    tabella: 'ai_statistiche_attacco',
    descrizione: 'attacco per giocatrice e partita',
    campi: {
      partita_id: T('id', true), partita: T('testo'), competizione: T('testo'), giornata: T('numero'), fase: T('testo'),
      data_partita: T('data'), squadra: T('testo'), numero_maglia: T('numero'), nome: T('testo'), tentativi: T('numero'),
      punti: T('numero'), errori: T('numero'), murati: T('numero'), percentuale_punto: T('numero'),
    },
    ordine: [['data_partita', true], ['squadra', false], ['punti', true]],
    raggruppa: true,
  },
  staff: {
    tabella: 'ai_staff',
    descrizione: 'staff della prima squadra',
    campi: { nome: T('testo'), cognome: T('testo'), ruolo: T('testo'), qualifica: T('testo'), ordine: T('numero', true) },
    ordine: [['ordine', false]],
    limite: 30,
  },
};

export const NOMI_VISTE = Object.keys(VISTE);
export const OPERATORI = ['uguale', 'diverso', 'contiene', 'maggiore_uguale', 'minore_uguale'] as const;
type Operatore = typeof OPERATORI[number];

/** Viste e campi filtrabili per la descrizione del tool, in forma compatta (contano nei token di ogni chiamata) */
export function descrizioneViste(): string {
  return NOMI_VISTE.map((n) => {
    const v = VISTE[n];
    if (v.fissi || v.tabella === 'ai_partita_live' || ['notizie', 'video_podcast', 'sponsor', 'convenzioni'].includes(n)) {
      return `${n}: ${v.descrizione}`;
    }
    const campi = Object.entries(v.campi).filter(([, c]) => !c.nascosto && c.tipo !== 'json').map(([k]) => k);
    return `${n}: ${v.descrizione} [${campi.join(',')}]`;
  }).join('\n');
}

const LIMITE_DEFAULT = 20;
const LIMITE_MAX = 40;
const MAX_FILTRI = 6;

class FiltroNonValido extends Error {}

/** Toglie i caratteri speciali dei pattern ilike e della sintassi dei filtri PostgREST */
const pulisciTesto = (v: string) => v.replace(/[%_*,()\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

type Modo = 'tutte' | 'una';

/** Parole troppo comuni nei nomi delle squadre per bastare da sole a riconoscerne una */
const PAROLE_GENERICHE = new Set(['volley', 'pallavolo', 'team', 'women', 'asd', 'ssd', 'club', 'di', 'del', 'della', 'la', 'le', 'il', 'e', 'a', 'de']);

/** Parole del valore cercato; con senzaGeneriche = true (ricerca larga) si tolgono quelle troppo comuni */
function paroleUtili(v: string, senzaGeneriche: boolean): string[] {
  const ps = v.split(' ').filter((p) => p.length >= 2);
  return senzaGeneriche ? ps.filter((p) => !PAROLE_GENERICHE.has(p.toLowerCase())) : ps;
}

/** Offset di Roma per una data (es. +01:00 / +02:00) */
function offsetRoma(giorno: string): string {
  const nome = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Rome', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(`${giorno}T12:00:00Z`)).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+1';
  const m = nome.match(/GMT([+-])(\d{1,2})/);
  return m ? `${m[1]}${m[2].padStart(2, '0')}:00` : '+01:00';
}
const giornoDopo = (g: string) => new Date(Date.parse(`${g}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);

// deno-lint-ignore no-explicit-any
function applicaFiltro(q: any, nome: string, campo: Campo, op: Operatore, grezzo: unknown, modo: Modo = 'tutte'): any {
  const testo = String(grezzo ?? '').trim();
  if (!testo) throw new FiltroNonValido(`valore mancante per ${nome}`);
  switch (campo.tipo) {
    case 'json':
      throw new FiltroNonValido(`${nome} non si può filtrare`);
    case 'id': {
      if (op !== 'uguale' || !/^[0-9a-f-]{36}$/i.test(testo)) throw new FiltroNonValido(`${nome} accetta solo "uguale" con un id`);
      return q.eq(nome, testo);
    }
    case 'booleano': {
      const v = /^(true|si|sì|vero|1)$/i.test(testo) ? true : /^(false|no|falso|0)$/i.test(testo) ? false : null;
      if (v === null || (op !== 'uguale' && op !== 'diverso')) throw new FiltroNonValido(`${nome} accetta true/false con uguale o diverso`);
      return op === 'uguale' ? q.eq(nome, v) : q.neq(nome, v);
    }
    case 'numero': {
      const v = Number(testo.replace(',', '.'));
      if (!Number.isFinite(v)) throw new FiltroNonValido(`${nome} richiede un numero`);
      if (op === 'contiene') return q.eq(nome, v);
      return op === 'uguale' ? q.eq(nome, v) : op === 'diverso' ? q.neq(nome, v) : op === 'maggiore_uguale' ? q.gte(nome, v) : q.lte(nome, v);
    }
    case 'data': {
      const giorno = testo.match(/^\d{4}-\d{2}-\d{2}$/) ? testo : null;
      if (giorno) {
        const inizio = `${giorno}T00:00:00${offsetRoma(giorno)}`;
        const dopo = giornoDopo(giorno);
        const fine = `${dopo}T00:00:00${offsetRoma(dopo)}`;
        if (op === 'uguale' || op === 'contiene') return q.gte(nome, inizio).lt(nome, fine);
        if (op === 'maggiore_uguale') return q.gte(nome, inizio);
        if (op === 'minore_uguale') return q.lt(nome, fine);
        throw new FiltroNonValido(`${nome}: operatore non valido per una data`);
      }
      if (testo === 'oggi' || testo === 'adesso') {
        const ora = new Date().toISOString();
        if (op === 'maggiore_uguale') return q.gte(nome, ora);
        if (op === 'minore_uguale') return q.lte(nome, ora);
      }
      const t = Date.parse(testo);
      if (Number.isNaN(t) || (op !== 'maggiore_uguale' && op !== 'minore_uguale')) {
        throw new FiltroNonValido(`${nome} richiede una data AAAA-MM-GG (o "adesso" con maggiore_uguale/minore_uguale)`);
      }
      return op === 'maggiore_uguale' ? q.gte(nome, new Date(t).toISOString()) : q.lte(nome, new Date(t).toISOString());
    }
    default: {
      const v = pulisciTesto(testo);
      if (!v) throw new FiltroNonValido(`valore non valido per ${nome}`);
      if (op === 'contiene') {
        // parola per parola: "Aduna Padova" trova "Banca Annia Aduna Women PD" anche se le parole non sono vicine
        const ps = paroleUtili(v, modo === 'una');
        if (!ps.length) return q.ilike(nome, `%${v}%`);
        if (modo === 'una') return q.or(ps.map((p) => `${nome}.ilike.*${p}*`).join(','));
        for (const p of ps) q = q.ilike(nome, `%${p}%`);
        return q;
      }
      if (op === 'uguale') return q.ilike(nome, v);
      if (op === 'diverso') return q.not(nome, 'ilike', v);
      throw new FiltroNonValido(`${nome}: per i testi usa contiene, uguale o diverso`);
    }
  }
}

type Riga = Record<string, unknown>;

export interface Formattatori {
  /** data e ora in italiano, ora di Roma */
  data: (iso: unknown) => unknown;
}

/** Riga compatta: niente campi nascosti, null o false (assente = no), date in italiano */
function compatta(r: Riga, v: Vista, f: Formattatori): Riga {
  const out: Riga = {};
  for (const [k, val] of Object.entries(r)) {
    const c = v.campi[k];
    if (!c || c.nascosto || val === null || val === undefined || val === false || val === '') continue;
    out[k] = c.tipo === 'data' ? f.data(val) : val;
  }
  return out;
}

const CAMPI_COMUNI_PARTITA = ['partita', 'competizione', 'giornata', 'fase', 'data_partita'];

/** Formazioni e statistiche: i dati della partita una volta sola, le righe raggruppate per squadra */
function raggruppa(righe: Riga[]): Riga[] {
  const partite = new Map<string, Riga & { squadre: Record<string, Riga[]> }>();
  for (const r of righe) {
    const chiave = `${r.partita}|${r.data_partita}`;
    let p = partite.get(chiave);
    if (!p) {
      p = { ...Object.fromEntries(CAMPI_COMUNI_PARTITA.filter((k) => r[k] !== undefined).map((k) => [k, r[k]])), squadre: {} };
      partite.set(chiave, p);
    }
    const resto = Object.fromEntries(Object.entries(r).filter(([k]) => !CAMPI_COMUNI_PARTITA.includes(k) && k !== 'squadra'));
    (p.squadre[String(r.squadra ?? 'squadra')] ??= []).push(resto);
  }
  return [...partite.values()];
}

export interface Richiesta {
  vista?: unknown;
  filtri?: unknown;
  ordina_per?: unknown;
  decrescente?: unknown;
  limite?: unknown;
}

/** Campi con nomi di squadra: se non si trova nulla si suggeriscono i nomi esatti */
const CAMPI_SQUADRA = ['squadra', 'squadra_casa', 'squadra_ospite'];

export async function consultaDati(db: SupabaseClient, a: Richiesta, f: Formattatori): Promise<unknown> {
  const nomeVista = String(a.vista ?? '');
  const v = VISTE[nomeVista];
  if (!v) return { errore: `Vista non valida. Viste disponibili: ${NOMI_VISTE.join(', ')}` };

  // formazioni e statistiche hanno una riga per giocatrice: un limite basso taglierebbe una squadra a metà
  const minimo = v.raggruppa ? 30 : 1;
  const predefinito = v.limite ?? (v.raggruppa ? LIMITE_MAX : LIMITE_DEFAULT);
  const limite = Math.min(Math.max(Math.trunc(Number(a.limite)) || predefinito, minimo), LIMITE_MAX);
  const colonne = Object.keys(v.campi).join(', ');
  const filtri = (Array.isArray(a.filtri) ? a.filtri : []).map((raw) => (raw ?? {}) as Record<string, unknown>);

  // deno-lint-ignore no-explicit-any
  const costruisci = (modo: Modo): any => {
    let q = db.from(v.tabella).select(colonne);
    if (v.fissi) q = v.fissi(q);
    if (filtri.length > MAX_FILTRI) throw new FiltroNonValido(`al massimo ${MAX_FILTRI} filtri`);
    for (const fl of filtri) {
      const nome = String(fl.campo ?? '');
      const campo = v.campi[nome];
      if (!campo) {
        const validi = Object.entries(v.campi).filter(([, c]) => c.tipo !== 'json').map(([k]) => k);
        throw new FiltroNonValido(`il campo "${nome}" non esiste nella vista ${nomeVista}. Campi: ${validi.join(', ')}`);
      }
      const op = String(fl.operatore ?? 'uguale') as Operatore;
      if (!OPERATORI.includes(op)) throw new FiltroNonValido(`operatore non valido: usa ${OPERATORI.join(', ')}`);
      q = applicaFiltro(q, nome, campo, op, fl.valore, modo);
    }
    const ordinaPer = typeof a.ordina_per === 'string' && a.ordina_per ? a.ordina_per : null;
    if (ordinaPer && !v.campi[ordinaPer]) throw new FiltroNonValido(`non si può ordinare per "${ordinaPer}"`);
    const ordine: [string, boolean][] = ordinaPer ? [[ordinaPer, a.decrescente === true], ...v.ordine.filter(([c]) => c !== ordinaPer)] : v.ordine;
    for (const [c, desc] of ordine) q = q.order(c, { ascending: !desc, nullsFirst: false });
    // una riga in più per sapere se ce ne sono altre
    return q.limit(limite + 1);
  };

  const esegui = async (modo: Modo): Promise<Riga[]> => {
    const { data, error } = await costruisci(modo);
    if (error) throw error;
    return (data ?? []) as unknown as Riga[];
  };

  let righe: Riga[];
  let parziale = false;
  try {
    righe = await esegui('tutte');
    // nessun risultato con un "contiene" di più parole (es. "Aduna Padova"): basta una parola significativa
    const piuParole = filtri.some((fl) => fl.operatore === 'contiene' && v.campi[String(fl.campo)]?.tipo === 'testo'
      && paroleUtili(pulisciTesto(String(fl.valore ?? '')), false).length > 1);
    if (!righe.length && piuParole) {
      righe = await esegui('una');
      parziale = righe.length > 0;
    }
  } catch (e) {
    if (e instanceof FiltroNonValido) return { errore: `Richiesta non valida: ${e.message}` };
    throw e;
  }

  if (!righe.length) {
    const suSquadra = filtri.some((fl) => CAMPI_SQUADRA.includes(String(fl.campo)));
    if (!suSquadra) return { info: 'Nessun dato trovato' };
    const { data } = await db.from('ai_classifica').select('squadra').limit(60);
    const nomi = [...new Set(((data ?? []) as Riga[]).map((r) => String(r.squadra)))];
    return { info: 'Nessun dato trovato', squadre_esistenti: nomi, suggerimento: 'Riprova con una parola del nome esatto.' };
  }

  const altre = righe.length > limite;
  const compatte = righe.slice(0, limite).map((r) => compatta(r, v, f));
  const note = [
    parziale ? 'Corrispondenza parziale sul nome: controlla che la squadra trovata sia quella richiesta.' : null,
    altre ? `Mostrate solo le prime ${limite} righe.` : null,
  ].filter(Boolean);
  return { righe: v.raggruppa ? raggruppa(compatte) : compatte, ...(note.length ? { nota: note.join(' ') } : {}) };
}
