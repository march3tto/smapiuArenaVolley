import type { ConfigContext, ExpoConfig } from 'expo/config';

/*
 * Estende app.json con i valori che dipendono dall'ambiente e con la configurazione dell'accesso.
 * I login nativi (Apple, Google) richiedono una development build (expo-dev-client): in Expo Go non funzionano.
 */

/** Informativa privacy: cambiando la versione, al login successivo l'app chiede di nuovo i consensi */
const PRIVACY_POLICY_URL = 'https://march3tto.github.io/smapiuArenaVolley/privacy/';
const PRIVACY_POLICY_VERSION = '2026-10-v2';

/** Permessi per le foto dello staff: tabellino DataVolley in diretta, screenshot e copertine di news e video */
const CAMERA_PERMISSION = 'L\'app usa la fotocamera per fotografare il tabellino della partita (solo staff).';
const PHOTOS_PERMISSION = 'L\'app accede alle foto per caricare il tabellino della partita e le immagini di news e video (solo staff).';

export default ({ config }: ConfigContext): ExpoConfig => {
  // Client ID OAuth di Google Cloud (identificativi pubblici, non segreti): vedi .env.example
  // un segnaposto (es. "...") non conta: farebbe comparire il pulsante e passerebbe uno schema URL errato al plugin
  const clientIdGoogle = (v?: string) => (v && /^[\w-]+\.apps\.googleusercontent\.com$/.test(v.trim()) ? v.trim() : undefined);
  const googleWebClientId = clientIdGoogle(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);
  const googleIosClientId = clientIdGoogle(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  // il plugin di Google Sign-In vuole lo schema URL iOS: il client ID iOS con le parti invertite
  const iosUrlScheme = googleIosClientId
    ? `com.googleusercontent.apps.${googleIosClientId.replace(/\.apps\.googleusercontent\.com$/, '')}`
    : undefined;

  return {
    ...config,
    name: config.name ?? 'Smapiu Arena Volley',
    slug: config.slug ?? 'smapiuArenaVolley',
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios?.infoPlist,
        NSCameraUsageDescription: CAMERA_PERMISSION,
        NSPhotoLibraryUsageDescription: PHOTOS_PERMISSION,
      },
    },
    plugins: [
      ...(config.plugins ?? []),
      // fotocamera e galleria; niente microfono, si scattano solo foto.
      // Android: la galleria usa il selettore di foto di sistema (nessun permesso). I permessi READ_MEDIA_* che il plugin
      // aggiungerebbe sono bloccati in app.json (android.blockedPermissions) per le norme Google Play su foto e video.
      ['expo-image-picker', { cameraPermission: CAMERA_PERMISSION, photosPermission: PHOTOS_PERMISSION, microphonePermission: false }],
      // capability "Sign in with Apple" (entitlement iOS)
      'expo-apple-authentication',
      // senza client ID iOS il plugin fallirebbe il prebuild: si aggiunge solo quando è configurato
      ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }] as [string, unknown]] : []),
    ],
    extra: {
      ...config.extra,
      privacyPolicyUrl: PRIVACY_POLICY_URL,
      privacyPolicyVersion: PRIVACY_POLICY_VERSION,
      googleWebClientId,
      googleIosClientId,
      // accessi social da attivare solo dopo aver configurato i provider (vedi docs/DA_FARE.md)
      appleLogin: process.env.EXPO_PUBLIC_LOGIN_APPLE === '1',
      facebookLogin: process.env.EXPO_PUBLIC_LOGIN_FACEBOOK === '1',
    },
  };
};
