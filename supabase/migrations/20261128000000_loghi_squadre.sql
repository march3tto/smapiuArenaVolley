-- Loghi delle squadre del girone: finora erano solo su partite.logo_avversario_url (nostre partite),
-- mentre la giornata (gare tra avversarie comprese) legge squadre.logo_url, vuoto per tutte.
-- Si copia in squadre il logo più recente usato nelle nostre partite contro quella squadra; non si toccano i loghi già impostati.
update public.squadre s
set logo_url = l.logo
from (
  select distinct on (squadra_avversaria_id) squadra_avversaria_id as id, logo_avversario_url as logo
  from public.partite
  where squadra_avversaria_id is not null and coalesce(logo_avversario_url, '') <> ''
  order by squadra_avversaria_id, data_partita desc
) l
where s.id = l.id and coalesce(s.logo_url, '') = '';
