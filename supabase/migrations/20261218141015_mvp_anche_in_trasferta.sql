-- Voto MVP anche in trasferta: mvp_partite e la notifica "Vota la tua MVP" non guardano più casa_trasferta.
-- La validità del voto (voto_mvp_valido) non distingueva già casa e trasferta.

create or replace function public.mvp_partite(p_partite uuid[])
  returns table (
    partita_id uuid,
    giocatrice_id uuid,
    nome text,
    numero_maglia integer,
    squadra text,
    voti integer,
    voti_totali integer,
    condivisa boolean,
    decisa_da text
  )
  language sql stable security definer
  set search_path to ''
  as $$
  with conteggi as (
    select c.partita_id, c.giocatrice_id, c.voti
    from public.voti_mvp_conteggi c
    join public.partite p on p.id = c.partita_id
    where c.partita_id = any(p_partite)
      and p.stato = 'conclusa' and p.nostra_partita
      and c.voti > 0
  ),
  totali as (
    select t.partita_id, sum(t.voti)::integer as totale, max(t.voti) as migliore
    from conteggi t group by t.partita_id
  ),
  -- le più votate, con punti e attacchi della partita (come matchPlayerStats nell'app)
  pari as (
    select c.partita_id, c.giocatrice_id, c.voti, t.totale,
      (select count(*) from public.azioni_punto a
        where a.partita_id = c.partita_id and a.giocatrice_id = c.giocatrice_id) as punti,
      (select count(*) from public.azioni_punto a
        where a.partita_id = c.partita_id and a.giocatrice_id = c.giocatrice_id
          and a.azione in ('schiacciata', 'parallela', 'mani_fuori', 'pipe', 'primo_tempo', 'fast', 'pallonetto')) as attacchi
    from conteggi c
    join totali t on t.partita_id = c.partita_id and c.voti = t.migliore
  ),
  spareggio as (
    select x.*,
      count(*) over (partition by x.partita_id) as n_pari,
      count(*) over (partition by x.partita_id, x.punti) as n_stessi_punti,
      count(*) over (partition by x.partita_id, x.punti, x.attacchi) as n_stessi_attacchi,
      rank() over (partition by x.partita_id order by x.punti desc, x.attacchi desc) as posto
    from pari x
  )
  select s.partita_id, s.giocatrice_id,
    coalesce(f.nome, nullif(trim(concat_ws(' ', g.nome, g.cognome)), ''), 'Giocatrice') as nome,
    coalesce(f.numero_maglia, g.numero_maglia) as numero_maglia,
    coalesce(f.squadra, 'nostra') as squadra,
    s.voti::integer, s.totale,
    s.n_stessi_attacchi > 1 as condivisa,
    case
      when s.n_pari = 1 then null
      when s.n_stessi_punti = 1 then 'i punti'
      when s.n_stessi_attacchi = 1 then 'gli attacchi'
    end as decisa_da
  from spareggio s
  left join lateral (
    select fp.nome, fp.numero_maglia, fp.squadra from public.formazioni_partita fp
    where fp.partita_id = s.partita_id and fp.giocatrice_id = s.giocatrice_id
    limit 1
  ) f on true
  left join public.giocatrici g on g.id = s.giocatrice_id
  where s.posto = 1
  order by s.partita_id, coalesce(f.numero_maglia, g.numero_maglia);
$$;

create or replace function public.trg_notifica_mvp() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if exists (select 1 from partite p where p.id = new.partita_id and p.nostra_partita and p.stato = 'live')
     and (select count(*) from set_partita s where s.partita_id = new.partita_id and s.completato) >= 2 then
    perform invia_notifica_push('mvp', new.partita_id);
  end if;
  return null;
end; $$;
