/**
 * Tema natalizio: neve, lucine sotto la barra in alto e biglietto d'auguri in home.
 * ROLLBACK: mettere NATALE_ATTIVO = false spegne tutto subito, senza toccare altro.
 * Fuori dal periodo (25/12/2026 – 10/01/2027 compresi, ora locale) le decorazioni non compaiono comunque.
 */
export const NATALE_ATTIVO = true;

/** Primo giorno (compreso), mezzanotte locale */
export const NATALE_INIZIO = new Date(2026, 11, 25);
/** Mezzanotte del giorno dopo l'ultimo: il 10/01/2027 è compreso per intero */
export const NATALE_FINE = new Date(2027, 0, 11);

/** true se in questo momento le decorazioni natalizie vanno mostrate */
export function isNatale(now: Date = new Date(), attivo: boolean = NATALE_ATTIVO): boolean {
  return attivo && now >= NATALE_INIZIO && now < NATALE_FINE;
}
