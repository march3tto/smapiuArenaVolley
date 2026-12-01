-- Primo caricamento della base di conoscenza dell'assistente.
-- Fonte: testi già presenti nell'app (src/data/altro.ts, src/constants.ts, src/data/mock.ts → venues),
-- a loro volta presi dal sito ufficiale. Righe "manuali": fonte_id null, tipo restituito = 'manuale'.
-- La colonna ricerca (tsvector) è generata: non va valorizzata.

begin;

-- ---------------------------------------------------------------- conoscenza

insert into public.conoscenza (posizione, titolo, testo, url_origine) values
(1, $t$Storia della società Arena Volley Team Verona$t$,
$t$Arena Volley Team Verona è un progetto sportivo nato il 25 luglio 2018 con l'obiettivo di unire e valorizzare la pallavolo femminile nella città e nella provincia di Verona.
Il progetto ha riunito realtà come Gaiga Pallavolo Verona, Vigasio Volley, Volley Victory, Castel d'Azzano Volley e San Giovanni Lupatoto Volley, offrendo alle giovani atlete percorsi di crescita tecnica e sportiva di alto livello, dal settore giovanile alla prima squadra.
Arena Volley è oggi un movimento di riferimento per la pallavolo femminile regionale: è la prima società nel territorio veronese e tra le prime riconosciute in Veneto.
Il progetto coinvolge circa 500 atlete, dai 5 anni in su, e si fonda sul lavoro di tecnici qualificati.
Il settore giovanile è il cuore del progetto, come dimostrano i risultati sportivi e la Certificazione di Qualità Argento FIPAV.
In sintesi: fondazione 2018, 5 società unite, circa 500 atlete.$t$,
'https://arenavolleyteam.it'),

(2, $t$Prima squadra: Smapiù Arena Volley Team, Serie A3 femminile$t$,
$t$La prima squadra della società si chiama Smapiù Arena Volley Team (in breve Smapiù Arena) e nella stagione 2026/2027 gioca nel campionato di Serie A3 femminile, Girone B.
Nelle stagioni 2022/2023, 2023/2024 e 2024/2025 la prima squadra ha giocato in Serie B1.$t$,
'https://arenavolleyteam.it'),

(3, $t$Organigramma e dirigenza del progetto sportivo$t$,
$t$All'interno del progetto sportivo ogni società mantiene la propria autonomia organizzativa e giuridica. Nel progetto sportivo comune sono stati assegnati questi ruoli:
- Fabio Tosi: coordinatore generale
- Marco Piva: direttore sportivo Serie A3
- Fabio Grandi, Fausto Calzolari, Matteo Schiavo, Silvia Polato: direttori responsabili del settore giovanile del progetto
- Greca Pillitu: direttrice responsabile sportiva del settore giovanile
- Nicole Cantarelli, Andrea Bertelli: preparatori atletici
- Dr. Vito Zanella: medico della Serie A3
- Lara Visonae e Centro Atlante: fisioterapia
- Claudio Pasquetto: responsabile marketing e comunicazione
- Laura Peretti: responsabile social e rapporti con gli sponsor
- Roberta Zorzella: segreteria e amministrazione$t$,
'https://arenavolleyteam.it'),

(4, $t$Albo d'oro: titoli e piazzamenti per stagione$t$,
$t$Stagione 2024/2025:
- Under 12 femminile: campione provinciale
- Under 13 femminile: campione provinciale
- Under 14 femminile: campione provinciale
- Under 16 femminile: campione provinciale e 4ª classificata in Veneto
- Under 18 femminile: campione provinciale, vice campione del Veneto e 12° posto in Italia
- Serie D: composta completamente da atlete Under 16
- Sitta Arena, Serie C: composta completamente da atlete Under 18
- Smapiù Arena: Serie B1

Stagione 2023/2024:
- Under 13 femminile: campione provinciale
- Under 14 femminile: campione provinciale, vice campione del Veneto, 7ª classificata in Italia
- Under 16 femminile: 3ª classificata provinciale, 4ª classificata in Veneto
- Under 18 femminile: campione provinciale
- Serie D: composta completamente da atlete Under 16
- Sitta Arena, Serie C: composta completamente da atlete Under 18
- Smapiù Arena: Serie B1

Stagione 2022/2023:
- Under 13 femminile: campione provinciale
- Under 14 femminile: campione provinciale
- Under 16 femminile: campione provinciale, 2ª classificata in Veneto, 7ª classificata in Italia
- Under 18 femminile: campione provinciale
- Serie D: composta completamente da atlete Under 16
- Serie C: composta completamente da atlete Under 18
- Serie B1$t$,
'https://arenavolleyteam.it'),

(5, $t$Palestre e palazzetti dove si allena e gioca la società$t$,
$t$Castel d'Azzano:
- Palazzetto dello sport "PalaRobbi", via Dante Alighieri, 37060 Castel d'Azzano (VR)
- Palestra Parrocchiale, via Mascagni, 37060 Castel d'Azzano (VR)
Vigasio:
- Palasport Vigasio, via Alzeri, 37068 Vigasio (VR)
- Scuola Media Statale, viale Edoardo Bassini 6, 37068 Vigasio (VR)
Verona:
- Scuole Lenotti, via Bacchiglione, Verona
- Scuola Media Pacinotti, viale Andrea Palladio, 37138 Verona
- Scuole 6 Maggio Santa Lucia, via Monsignor Bellomi 1, Verona
San Giovanni Lupatoto:
- Scuola Media Statale A. De Gasperi, via S. Giovanni Bosco 10, 37057 Raldon (VR)
- Scuola Primaria Giulio Ceroni, via S. Giovanni Bosco 10, 37057 Raldon (VR)
- Palestra Scuola Primaria Marconi, via Leoncavallo, Pozzo (VR)
- Scuola Media Leonardo da Vinci, I.C. 1, via Cà dei Sordi 16, 37057 San Giovanni Lupatoto (VR)
- Palalupatotina Gas e Luce, via Monte Ortigara, 37057 San Giovanni Lupatoto (VR)$t$,
'https://arenavolleyteam.it'),

(6, $t$Contatti, segreteria e uffici della società$t$,
$t$Sede: via Mascagni 21, 37060 Castel d'Azzano (VR).
Segreteria: segreteria@arenavolleyteam.it, telefono e WhatsApp +39 392 09 24 310.
Uffici per argomento:
- Informazioni generali: info@arenavolleyteam.it
- Sponsor e marketing: marketing@arenavolleyteam.it
- Ufficio stampa: ufficiostampa@arenavolleyteam.it
Segreterie per zona di attività:
- Castel d'Azzano, Vigasio e Verona (Sacra Famiglia): segreteria@arenavolleyteam.it, +39 392 09 24 310
- Verona (Santa Lucia, centro), Pallavolo Gaiga Verona: gaiga@arenavolleyteam.it, +39 346 09 35 830
- San Giovanni Lupatoto: sangio@arenavolleyteam.it, +39 334 76 29 854$t$,
'https://arenavolleyteam.it'),

(7, $t$Safeguarding: tutela dei minori e responsabile$t$,
$t$In ottemperanza alle linee guida FIPAV, le società del gruppo hanno adottato il Modello Organizzativo e di controllo dell'attività sportiva (MOG) e il relativo Codice di Condotta, e hanno nominato come Responsabile delle Politiche di Safeguarding la sig.ra Giorgia Pagani.
Contatti safeguarding per società:
- Arena Volley ASD: safeguarding.arena@gmail.com
- Volley Victory ASD: safeguarding.victory@gmail.com
- Sangio Volley ASD: safeguarding.sangio@gmail.com
- Gaiga ASD: safeguarding.gaiga@gmail.com$t$,
'https://arenavolleyteam.it'),

(8, $t$Sito, social e canali ufficiali$t$,
$t$Sito ufficiale: https://arenavolleyteam.it
Instagram: @arenavolleyteam (https://www.instagram.com/arenavolleyteam/) e, per il settore giovanile, @arenavolleyteamyoung (https://www.instagram.com/arenavolleyteamyoung/)
Facebook: https://www.facebook.com/Arenavolleyteam/
YouTube: https://www.youtube.com/@cdav1969, il canale della società dove vengono pubblicati video, podcast e dirette.$t$,
'https://arenavolleyteam.it'),

(9, $t$Arena Volley Card: convenzioni e sconti$t$,
$t$L'Arena Volley Card è lo strumento pensato per stringere il legame tra la società, le atlete, le famiglie e il territorio.
Grazie al supporto di partner e sostenitori, la card offre convenzioni, sconti e vantaggi presso negozi, locali e servizi del territorio: un modo per sentirsi parte della community Arena Volley e, allo stesso tempo, sostenere la società.
L'elenco aggiornato delle convenzioni attive è nell'app.$t$,
'https://arenavolleyteam.it');

-- ---------------------------------------------------------------- faq
-- Solo risposte ricavabili dai dati sopra: niente orari, quote o modalità di iscrizione inventati.

insert into public.faq (domanda, risposta, categoria, ordine) values
($t$Come posso contattare la società?$t$,
 $t$Scrivi alla segreteria (segreteria@arenavolleyteam.it) o chiama o scrivi su WhatsApp al +39 392 09 24 310. Per Verona Santa Lucia e centro c'è la segreteria Gaiga (gaiga@arenavolleyteam.it, +39 346 09 35 830), per San Giovanni Lupatoto sangio@arenavolleyteam.it (+39 334 76 29 854). Nell'app i contatti sono in Altro > Contatti.$t$,
 'contatti', 1),
($t$Dove si trova la sede della società?$t$,
 $t$La sede è in via Mascagni 21, 37060 Castel d'Azzano (VR).$t$,
 'contatti', 2),
($t$In quali palestre si allena e gioca la società?$t$,
 $t$Le palestre sono a Castel d'Azzano, Vigasio, Verona e San Giovanni Lupatoto. L'elenco completo con gli indirizzi è nell'app in Altro > Società > Palestre.$t$,
 'palestre', 3),
($t$Come posso seguire le partite in diretta?$t$,
 $t$Nell'app, nella sezione Live, trovi punteggio e cronaca punto per punto delle partite in corso. Le dirette video, quando ci sono, vengono trasmesse sul canale YouTube della società (https://www.youtube.com/@cdav1969).$t$,
 'partite', 4),
($t$Chi è il responsabile safeguarding e come lo contatto?$t$,
 $t$La Responsabile delle Politiche di Safeguarding è la sig.ra Giorgia Pagani. Per Arena Volley ASD il contatto è safeguarding.arena@gmail.com; nell'app in Altro > Società > Safeguarding trovi i contatti di ogni società del gruppo.$t$,
 'societa', 5),
($t$Che cos'è l'Arena Volley Card?$t$,
 $t$È la card della community Arena Volley: dà convenzioni, sconti e vantaggi presso negozi, locali e servizi del territorio che sostengono la società. Le convenzioni attive sono elencate nell'app.$t$,
 'societa', 6),
($t$In che campionato gioca la prima squadra?$t$,
 $t$La Smapiù Arena Volley Team gioca nel campionato di Serie A3 femminile, Girone B.$t$,
 'prima_squadra', 7),
($t$Quali società fanno parte del progetto Arena Volley?$t$,
 $t$Il progetto, nato nel 2018, unisce Gaiga Pallavolo Verona, Vigasio Volley, Volley Victory, Castel d'Azzano Volley e San Giovanni Lupatoto Volley. Ogni società mantiene la propria autonomia organizzativa e giuridica.$t$,
 'societa', 8);

commit;

-- Prova dopo il caricamento:
--   select titolo, tipo, rank from public.cerca_conoscenza('dove vi allenate a Vigasio', 4);
--   select titolo, tipo, rank from public.cerca_conoscenza('chi è il direttore sportivo', 4);
