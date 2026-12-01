-- Viste di sola lettura per lo strumento consulta_dati dell'assistente (Edge Function assistente).
-- Solo colonne pubbliche (mai data o anno di nascita, foto, consensi). security_invoker: valgono RLS e permessi
-- dell'utente che chiama. Leggibili solo dagli utenti autenticati (l'assistente richiede il login).
-- La nostra squadra compare sempre come "Smapiù Arena Volley Team".

begin;

create or replace view public.ai_partite with (security_invoker = true) as
select
  p.id as partita_id,
  st.etichetta as competizione,
  c.nome as campionato,
  p.girone,
  p.fase,
  p.giornata,
  p.data_partita,
  p.sede,
  case when sc.nostra_squadra then 'Smapiù Arena Volley Team'
       else coalesce(sc.nome, case when p.casa_trasferta = 'casa' then 'Smapiù Arena Volley Team' else p.avversario end) end as squadra_casa,
  case when so.nostra_squadra then 'Smapiù Arena Volley Team'
       else coalesce(so.nome, case when p.casa_trasferta = 'trasferta' then 'Smapiù Arena Volley Team' else p.avversario end) end as squadra_ospite,
  coalesce(p.nostra_partita, false) as nostra_partita,
  case p.stato::text when 'programmata' then 'in programma' when 'live' then 'in corso' else p.stato::text end as stato,
  coalesce(p.set_casa, case when p.casa_trasferta = 'casa' then p.nostri_set_vinti else p.set_vinti_avversario end) as set_casa,
  coalesce(p.set_ospite, case when p.casa_trasferta = 'casa' then p.set_vinti_avversario else p.nostri_set_vinti end) as set_ospite,
  p.parziali,
  p.rinuncia
from public.partite p
left join public.stagioni st on st.id = p.stagione_id
left join public.campionati c on c.id = p.campionato_id
left join public.squadre sc on sc.id = p.squadra_casa_id
left join public.squadre so on so.id = p.squadra_ospite_id;

create or replace view public.ai_formazioni with (security_invoker = true) as
select
  ap.partita_id,
  ap.squadra_casa || ' - ' || ap.squadra_ospite as partita,
  ap.competizione,
  ap.giornata,
  ap.fase,
  ap.data_partita,
  case f.squadra when 'nostra' then 'Smapiù Arena Volley Team' else coalesce(sa.nome, p.avversario) end as squadra,
  f.numero_maglia,
  f.nome,
  f.ruolo::text as ruolo,
  f.capitana,
  coalesce(f.libero, false) as libero,
  f.zona is not null as titolare,
  case when f.zona between 1 and 6 then (array['I', 'II', 'III', 'IV', 'V', 'VI'])[f.zona] end as posizione_starting_six,
  f.ordine
from public.formazioni_partita f
join public.partite p on p.id = f.partita_id
join public.ai_partite ap on ap.partita_id = f.partita_id
left join public.squadre sa on sa.id = p.squadra_avversaria_id;

create or replace view public.ai_rose with (security_invoker = true) as
select
  case when s.nostra_squadra then 'Smapiù Arena Volley Team' else s.nome end as squadra,
  s.citta,
  s.girone,
  c.nome as campionato,
  st.etichetta as competizione,
  g.livello_squadra::text as livello_squadra,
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
where g.attiva;

create or replace view public.ai_classifica with (security_invoker = true) as
select
  st.etichetta as competizione,
  cl.girone,
  cl.posizione,
  case when cl.nostra_squadra then 'Smapiù Arena Volley Team' else cl.nome_squadra end as squadra,
  cl.punti,
  cl.giocate,
  cl.vinte,
  cl.perse,
  cl.vinte_3_0_3_1,
  cl.vinte_3_2,
  cl.perse_2_3,
  cl.perse_0_3_1_3,
  cl.set_vinti,
  cl.set_persi,
  cl.quoziente_set,
  cl.punti_fatti,
  cl.punti_subiti,
  cl.quoziente_punti,
  cl.penalita,
  cl.aggiornato_il
from public.classifiche cl
left join public.stagioni st on st.id = cl.stagione_id;

create or replace view public.ai_statistiche_attacco with (security_invoker = true) as
select
  ap.partita_id,
  ap.squadra_casa || ' - ' || ap.squadra_ospite as partita,
  ap.competizione,
  ap.giornata,
  ap.fase,
  ap.data_partita,
  case a.squadra when 'nostra' then 'Smapiù Arena Volley Team' else coalesce(sa.nome, p.avversario) end as squadra,
  a.numero_maglia,
  a.nome,
  a.tentativi,
  a.punti,
  a.errori,
  a.murati,
  a.pt_perc as percentuale_punto
from public.attacco_giocatrici_partita a
join public.partite p on p.id = a.partita_id
join public.ai_partite ap on ap.partita_id = a.partita_id
left join public.squadre sa on sa.id = p.squadra_avversaria_id;

create or replace view public.ai_staff with (security_invoker = true) as
select
  s.nome,
  s.cognome,
  s.ruolo::text as ruolo,
  s.qualifica,
  cg.nome as categoria_giovanile,
  s.ordine
from public.staff s
left join public.categorie_giovanili cg on cg.id = s.categoria_giovanile_id
where s.attivo;

revoke all on public.ai_partite, public.ai_formazioni, public.ai_rose, public.ai_classifica,
  public.ai_statistiche_attacco, public.ai_staff from public, anon;
grant select on public.ai_partite, public.ai_formazioni, public.ai_rose, public.ai_classifica,
  public.ai_statistiche_attacco, public.ai_staff to authenticated;

commit;
