-- Assistente con due soli strumenti (consulta_dati + base_conoscenza): viste pronte per le domande più frequenti,
-- solo prima squadra (niente giovanili, B2 e D), registro dei token Groq e statistiche per il pannello
-- Altro > Tools amministratore.

begin;

-- ---------- rose e staff: solo prima squadra e avversarie ----------

drop view if exists public.ai_rose;
create view public.ai_rose with (security_invoker = true) as
select
  case when s.nostra_squadra then 'Smapiù Arena Volley Team' else s.nome end as squadra,
  s.citta,
  s.girone,
  c.nome as campionato,
  st.etichetta as competizione,
  g.nome,
  g.cognome,
  g.numero_maglia,
  g.ruolo::text as ruolo,
  g.capitana,
  g.altezza_cm,
  g.punti,
  g.ace,
  g.muri,
  s.allenatore
from public.giocatrici g
join public.squadre s on s.id = g.squadra_id
left join public.campionati c on c.id = s.campionato_id
left join public.stagioni st on st.id = g.stagione_id
where g.attiva
  and (not s.nostra_squadra or g.livello_squadra = 'prima_squadra');

drop view if exists public.ai_staff;
create view public.ai_staff with (security_invoker = true) as
select s.nome, s.cognome, s.ruolo::text as ruolo, s.qualifica, s.ordine
from public.staff s
where s.attivo
  and s.categoria_giovanile_id is null
  and s.ruolo <> 'allenatore_giovanili';

-- ---------- viste pronte ----------

-- partita in corso con i punti di ogni set, orientati casa/ospite come il resto delle viste
create or replace view public.ai_partita_live with (security_invoker = true) as
select
  ap.squadra_casa || ' - ' || ap.squadra_ospite as partita,
  ap.competizione,
  ap.giornata,
  ap.sede,
  ap.set_casa,
  ap.set_ospite,
  (select json_agg(json_build_object(
            'set', sp.numero_set,
            'casa', case when p.casa_trasferta = 'trasferta' then sp.punti_avversario else sp.punti_nostri end,
            'ospite', case when p.casa_trasferta = 'trasferta' then sp.punti_nostri else sp.punti_avversario end,
            'concluso', sp.completato) order by sp.numero_set)
     from public.set_partita sp where sp.partita_id = p.id) as set_punti,
  ap.nostra_partita
from public.ai_partite ap
join public.partite p on p.id = ap.partita_id
where ap.stato = 'in corso';

-- solo contenuti pubblicati, anche per lo staff (che per le policy vedrebbe le bozze)
create or replace view public.ai_notizie with (security_invoker = true) as
select titolo, categoria::text as categoria, pubblicato_il, left(corpo, 600) as testo
from public.notizie
where pubblicata;

create or replace view public.ai_media with (security_invoker = true) as
select tipo::text as tipo, titolo, etichetta, riferimento_esterno as link, pubblicato_il
from public.media
where pubblicato;

create or replace view public.ai_sponsor with (security_invoker = true) as
select nome, livello::text as livello, url_sito as sito, ordine
from public.sponsor
where attivo;

create or replace view public.ai_convenzioni with (security_invoker = true) as
select nome, promozione, url_sito as sito, ordine
from public.convenzioni
where attiva;

revoke all on public.ai_rose, public.ai_staff, public.ai_partita_live, public.ai_notizie, public.ai_media,
  public.ai_sponsor, public.ai_convenzioni from public, anon;
grant select on public.ai_rose, public.ai_staff, public.ai_partita_live, public.ai_notizie, public.ai_media,
  public.ai_sponsor, public.ai_convenzioni to authenticated;

-- ---------- registro dei token Groq ----------
-- Una riga per domanda all'assistente. Nessun dato personale: né l'utente né il testo della domanda.
-- Scrive solo la Edge Function (service role); legge solo l'admin, tramite statistiche_admin().

create table if not exists public.uso_token_assistente (
  id bigint generated always as identity primary key,
  creato_il timestamptz not null default now(),
  esito text not null check (esito in ('ok', 'occupato', 'errore')),
  modello text,
  chiamate integer not null default 0,
  token_ingresso integer not null default 0,
  token_uscita integer not null default 0,
  token_totali integer not null default 0,
  strumenti text[] not null default '{}',
  durata_ms integer
);

create index if not exists uso_token_assistente_creato_idx on public.uso_token_assistente (creato_il);

alter table public.uso_token_assistente enable row level security;
revoke all on public.uso_token_assistente from public, anon, authenticated;

-- ---------- statistiche per il pannello admin ----------

create or replace function public.statistiche_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  oggi timestamptz := date_trunc('day', now() at time zone 'Europe/Rome') at time zone 'Europe/Rome';
  giorno_oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  if not public.e_admin() then
    raise exception 'Solo per amministratori' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'aggiornato_il', now(),
    'utenti', jsonb_build_object(
      'totale', (select count(*) from auth.users),
      'ultimi_7_giorni', (select count(*) from auth.users where created_at >= now() - interval '7 days'),
      'ultimi_30_giorni', (select count(*) from auth.users where created_at >= now() - interval '30 days'),
      'per_accesso', coalesce((select jsonb_object_agg(provider, n) from (
          select provider, count(distinct user_id) as n from auth.identities group by provider) x), '{}'::jsonb),
      'per_ruolo', coalesce((select jsonb_object_agg(ruolo, n) from (
          select ruolo::text as ruolo, count(*) as n from public.profili group by 1) x), '{}'::jsonb)
    ),
    'assistente', jsonb_build_object(
      'consensi_attivi', (select count(*) from public.consensi_utente_attuali where tipo = 'assistente_ai' and concesso),
      'domande_oggi', (select coalesce(sum(domande), 0) from public.uso_assistente where giorno = giorno_oggi),
      'domande_7_giorni', (select coalesce(sum(domande), 0) from public.uso_assistente where giorno > giorno_oggi - 7),
      'domande_30_giorni', (select coalesce(sum(domande), 0) from public.uso_assistente where giorno > giorno_oggi - 30),
      'domande_totali', (select coalesce(sum(domande), 0) from public.uso_assistente),
      'utenti_attivi_30_giorni', (select count(distinct utente_id) from public.uso_assistente where giorno > giorno_oggi - 30)
    ),
    'token', jsonb_build_object(
      'oggi', (select jsonb_build_object('risposte', count(*), 'chiamate', coalesce(sum(chiamate), 0),
                 'ingresso', coalesce(sum(token_ingresso), 0), 'uscita', coalesce(sum(token_uscita), 0), 'totali', coalesce(sum(token_totali), 0))
               from public.uso_token_assistente where creato_il >= oggi),
      'sette_giorni', (select jsonb_build_object('risposte', count(*), 'chiamate', coalesce(sum(chiamate), 0),
                 'ingresso', coalesce(sum(token_ingresso), 0), 'uscita', coalesce(sum(token_uscita), 0), 'totali', coalesce(sum(token_totali), 0))
               from public.uso_token_assistente where creato_il >= oggi - interval '6 days'),
      'trenta_giorni', (select jsonb_build_object('risposte', count(*), 'chiamate', coalesce(sum(chiamate), 0),
                 'ingresso', coalesce(sum(token_ingresso), 0), 'uscita', coalesce(sum(token_uscita), 0), 'totali', coalesce(sum(token_totali), 0),
                 'media_per_risposta', coalesce(round(avg(token_totali) filter (where esito = 'ok')), 0),
                 'massimo_per_risposta', coalesce(max(token_totali), 0))
               from public.uso_token_assistente where creato_il >= oggi - interval '29 days'),
      'esiti_30_giorni', coalesce((select jsonb_object_agg(esito, n) from (
          select esito, count(*) as n from public.uso_token_assistente where creato_il >= oggi - interval '29 days' group by esito) x), '{}'::jsonb),
      'modelli_30_giorni', coalesce((select jsonb_agg(jsonb_build_object('modello', modello, 'risposte', n, 'token', t) order by n desc) from (
          select coalesce(modello, '—') as modello, count(*) as n, sum(token_totali) as t from public.uso_token_assistente
           where creato_il >= oggi - interval '29 days' group by 1) x), '[]'::jsonb)
    )
  );
end; $$;

revoke execute on function public.statistiche_admin() from public, anon;
grant execute on function public.statistiche_admin() to authenticated;

commit;

-- Il registro dei token si conserva 13 mesi. Ogni notte alle 3:25.
select cron.schedule('pulizia-uso-token-assistente', '25 3 * * *',
  $$delete from public.uso_token_assistente where creato_il < now() - interval '13 months'$$);
