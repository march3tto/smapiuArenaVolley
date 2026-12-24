/**
 * Confronto tra numeri di versione "1.3.6": parti numeriche da sinistra, le mancanti valgono 0 ("1.4" = "1.4.0").
 * Restituisce un numero negativo se a è più vecchia di b, 0 se uguali, positivo se più nuova.
 * Una versione non leggibile (vuota, con lettere) vale come "0".
 */
export function confrontaVersioni(a: string, b: string): number {
  const parti = (v: string) => (/^\d+(\.\d+)*$/.test(v.trim()) ? v.trim().split('.').map(Number) : [0]);
  const pa = parti(a);
  const pb = parti(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** true se sullo store c'è una versione più nuova di quella installata */
export function aggiornamentoDisponibile(installata: string, store: string): boolean {
  return confrontaVersioni(store, installata) > 0 && confrontaVersioni(installata, '0') > 0;
}
