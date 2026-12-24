import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';
import { aggiornamentoDisponibile } from '@/lib/versioni';

export interface Aggiornamento {
  /** Versione pubblicata sullo store */
  versione: string;
  /** Pagina dell'app sullo store */
  url: string;
}

/** Versione installata (quella di app.json, uguale alla build: l'app non usa aggiornamenti over-the-air) */
export function versioneInstallata(): string {
  return Constants.expoConfig?.version ?? '';
}

/** iPhone: l'App Store dice da solo l'ultima versione pubblicata e il link alla pagina dell'app */
async function daAppStore(): Promise<Aggiornamento | null> {
  const bundleId = Constants.expoConfig?.ios?.bundleIdentifier;
  if (!bundleId) return null;
  // country=it: l'app è pubblicata sullo store italiano; t= evita risposte vecchie dalla cache
  const r = await fetch(`https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundleId)}&country=it&t=${Date.now()}`);
  if (!r.ok) return null;
  const app = ((await r.json()) as { results?: { version?: string; trackId?: number }[] }).results?.[0];
  if (!app?.version || !app.trackId) return null;
  return { versione: app.version, url: `itms-apps://apps.apple.com/app/id${app.trackId}` };
}

/** Android: Google Play non lo dice, la versione la scrive lo staff nella tabella versioni_app a ogni rilascio */
async function daGooglePlay(): Promise<Aggiornamento | null> {
  const pkg = Constants.expoConfig?.android?.package;
  if (!pkg || !supabase) return null;
  const { data, error } = await supabase.from('versioni_app').select('versione').eq('piattaforma', 'android').maybeSingle();
  if (error || !data?.versione) return null;
  return { versione: String(data.versione), url: `market://details?id=${pkg}` };
}

/** Aggiornamento da proporre, o null (nessuno, sul web, o store non raggiungibile: in quel caso non si disturba) */
export async function cercaAggiornamento(): Promise<Aggiornamento | null> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    const store = Platform.OS === 'ios' ? await daAppStore() : await daGooglePlay();
    return store && aggiornamentoDisponibile(versioneInstallata(), store.versione) ? store : null;
  } catch {
    return null;
  }
}

/** Apre la pagina dell'app nello store; se l'app dello store non risponde, la pagina web */
export async function apriStore(a: Aggiornamento): Promise<void> {
  try {
    await Linking.openURL(a.url);
  } catch {
    const web = a.url.startsWith('market://')
      ? a.url.replace('market://details', 'https://play.google.com/store/apps/details')
      : a.url.replace('itms-apps://', 'https://');
    await Linking.openURL(web);
  }
}
