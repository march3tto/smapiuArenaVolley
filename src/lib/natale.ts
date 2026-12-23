/**
 * Periodo del tema natalizio: dal 25/12/2026 al 10/01/2027 compresi, secondo l'ora locale del dispositivo.
 * Non si ripete negli anni successivi: per un'altra stagione vanno aggiornate le due date.
 */

/** Primo giorno, da mezzanotte */
const INIZIO = new Date(2026, 11, 25);
/** Mezzanotte del giorno dopo l'ultimo: il 10/01/2027 è compreso per intero */
const FINE = new Date(2027, 0, 11);

/** true se la data cade nel periodo natalizio */
export function inPeriodoNatale(d: Date): boolean {
  return d >= INIZIO && d < FINE;
}
