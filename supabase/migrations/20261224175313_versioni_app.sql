-- Ultima versione pubblicata sugli store, per l'avviso "Aggiornamento disponibile" nell'app.
-- Android la legge da qui (Google Play non la espone); iPhone la chiede direttamente all'App Store,
-- la riga 'ios' è solo un promemoria e oggi l'app non la usa.
-- A ogni rilascio su Google Play: update public.versioni_app set versione = '1.3.7', aggiornata_il = now() where piattaforma = 'android';
-- Aggiornarla solo quando la versione è davvero scaricabile dallo store, altrimenti l'avviso porta a una pagina senza aggiornamento.

create table public.versioni_app (
  piattaforma text primary key check (piattaforma in ('ios', 'android')),
  versione text not null check (versione ~ '^\d+(\.\d+)*$'),
  aggiornata_il timestamptz not null default now()
);

alter table public.versioni_app enable row level security;

create policy versioni_app_lettura_pubblica on public.versioni_app for select using (true);
create policy versioni_app_scrittura_staff on public.versioni_app using (public.e_staff()) with check (public.e_staff());

grant select on table public.versioni_app to anon, authenticated;
grant insert, update, delete on table public.versioni_app to authenticated;

insert into public.versioni_app (piattaforma, versione) values
  ('android', '1.3.6'),
  ('ios', '1.3.6');
