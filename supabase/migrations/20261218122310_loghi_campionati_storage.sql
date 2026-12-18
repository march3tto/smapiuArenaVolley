-- Loghi dei campionati dallo Storage: bucket "competitions" pubblico (l'app usa gli URL pubblici),
-- colonna per la variante della modalità chiara e collegamento dei due file della Serie A3.
update storage.buckets set public = true where id = 'competitions';

alter table public.campionati add column if not exists logo_chiaro_url text;

update public.campionati
set logo_url = 'competitions/serie-a3-femminile.png',
    logo_chiaro_url = 'competitions/serie-a3-femminile-light.png'
where nome = 'Serie A3 Femminile' and logo_url is null;
