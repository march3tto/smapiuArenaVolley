-- Fine partita: ora di chiusura e MVP votata in app.
-- conclusa_il: quando la partita è diventata 'conclusa' (la home tiene la card della diretta, chiusa, per un'ora).
-- mvp_partite: la più votata delle partite in casa concluse, con gli stessi spareggi dell'app (MvpPanel):
-- a pari voti decidono i punti della partita, poi gli attacchi; se resta la parità l'MVP è condivisa.

begin;

alter table public.partite add column if not exists conclusa_il timestamp with time zone;

comment on column public.partite.conclusa_il is
  'Quando la partita è passata a ''conclusa'' (trigger trg_partite_z_conclusa_il); null se non è conclusa. La home mostra la partita finita per un''ora da qui.';

create or replace function public.partite_conclusa_il() returns trigger
  language plpgsql
  set search_path to ''
  as $$
begin
  if new.stato = 'conclusa' then
    -- solo al passaggio a 'conclusa': gli aggiornamenti successivi (agente, parziali) non spostano l'ora
    -- (le partite concluse prima di questa migrazione restano senza: non tornano in home)
    if tg_op = 'UPDATE' and old.stato = 'conclusa' then
      new.conclusa_il := old.conclusa_il;
    else
      new.conclusa_il := now();
    end if;
  else
    new.conclusa_il := null;
  end if;
  return new;
end;
$$;

-- "z": i trigger BEFORE scattano in ordine di nome, questo dopo valida_risultato (che può impostare 'conclusa' per rinuncia)
drop trigger if exists trg_partite_z_conclusa_il on public.partite;
create trigger trg_partite_z_conclusa_il before insert or update on public.partite
  for each row execute function public.partite_conclusa_il();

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
      and p.stato = 'conclusa' and p.nostra_partita and p.casa_trasferta = 'casa'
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

comment on function public.mvp_partite(uuid[]) is
  'MVP votata in app delle partite indicate (solo nostre partite in casa concluse, con almeno un voto): una riga per vincitrice, più righe se l''MVP è condivisa.';

revoke all on function public.mvp_partite(uuid[]) from public;
grant execute on function public.mvp_partite(uuid[]) to anon, authenticated, service_role;

commit;
