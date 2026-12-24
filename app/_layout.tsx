import { useEffect, useState } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  EncodeSansCondensed_400Regular, EncodeSansCondensed_500Medium, EncodeSansCondensed_600SemiBold, EncodeSansCondensed_700Bold, EncodeSansCondensed_800ExtraBold, EncodeSansCondensed_900Black,
} from '@expo-google-fonts/encode-sans-condensed';
import { SairaCondensed_800ExtraBold, SairaCondensed_900Black } from '@expo-google-fonts/saira-condensed';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { AppProvider, useApp } from '@/store/AppProvider';
import { DataProvider } from '@/store/DataProvider';
import { LiveProvider } from '@/store/LiveProvider';
import { LineupProvider } from '@/store/LineupProvider';
import { PlayerProvider } from '@/store/PlayerProvider';
import { NataleProvider } from '@/components/natale/NataleProvider';
import { NeveOvunque } from '@/components/natale/Neve';
import { FloatingPlayer } from '@/components/FloatingPlayer';
import { AdPopup } from '@/components/AdPopup';
import { ConsentGate } from '@/components/ConsentGate';
import { PwaUpdater } from '@/components/PwaUpdater';
import { useScreenCaptureGuard } from '@/components/ScreenCaptureGuard';
import { UpdatePopup } from '@/components/UpdatePopup';
import { ToastProvider } from '@/components/Toast';
import { FONT } from '@/theme/colors';
import { useAperturaNotifiche } from '@/notifications';
import { useTutorial } from '@/lib/tutorial';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded] = useFonts({
    EncodeSansCondensed_400Regular, EncodeSansCondensed_500Medium, EncodeSansCondensed_600SemiBold, EncodeSansCondensed_700Bold, EncodeSansCondensed_800ExtraBold, EncodeSansCondensed_900Black,
    SairaCondensed_800ExtraBold, SairaCondensed_900Black,
  });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // screenshot e registrazioni bloccati in tutta l'app (tranne nella build "demo")
  useScreenCaptureGuard();

  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <NataleProvider>
          <AppProvider>
            <DataProvider>
              <LiveProvider>
                <LineupProvider>
                  <ToastProvider>
                    <PlayerProvider>
                      <RootStack />
                    </PlayerProvider>
                  </ToastProvider>
                </LineupProvider>
              </LiveProvider>
            </DataProvider>
          </AppProvider>
        </NataleProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { c, mode } = useTheme();
  const { ready, user, consentStatus, recovering } = useApp();
  const { daMostrare } = useTutorial();
  const router = useRouter();
  const pathname = usePathname();
  // evento PASSWORD_RECOVERY da qualunque punto (anche se il link non ha aperto direttamente la schermata)
  useEffect(() => {
    if (recovering && pathname !== '/reset-password') router.replace('/reset-password');
  }, [recovering, pathname, router]);
  // durante il recupero password niente pubblicità né richiesta consensi sopra il modulo
  const overlay = !recovering && pathname !== '/reset-password';
  // avviso di aggiornamento aperto: la pubblicità aspetta
  const [aggiornamento, setAggiornamento] = useState(false);
  // solo il tocco sulle notifiche: il permesso si chiede esclusivamente da Impostazioni
  useAperturaNotifiche();
  const header = {
    headerShown: true,
    // solo la freccia "<", senza il nome della schermata precedente
    headerBackButtonDisplayMode: 'minimal',
    headerStyle: { backgroundColor: c.bg },
    headerTintColor: c.text,
    headerTitleStyle: { fontFamily: FONT[700] },
    headerShadowVisible: false,
  } as const;
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" options={{ animation: 'fade' }} />
        <Stack.Screen name="live" options={{ ...header, title: 'Partita in corso' }} />
        <Stack.Screen name="giornata/[numero]" options={{ ...header, title: 'Giornata' }} />
        <Stack.Screen name="formazione/[squadra]" options={({ route }) => ({
          ...header, title: (route.params as { squadra?: string } | undefined)?.squadra === 'nostra' ? 'Formazione Smapiù' : 'Formazione avversaria',
        })} />
        {/* containedModal: su iOS il modal si apre dentro la navigazione e non sopra tutta l'app, così la finestrella del player resta visibile */}
        <Stack.Screen name="player/[id]" options={{ presentation: 'containedModal' }} />
        <Stack.Screen name="notizia/[id]" options={{ presentation: 'containedModal' }} />
        {/* riquadro in basso sopra la schermata corrente, non a tutto schermo */}
        <Stack.Screen name="settings" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
        <Stack.Screen name="info/[section]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="account" options={{ presentation: 'modal' }} />
        <Stack.Screen name="assistente" options={{ presentation: 'modal' }} />
        <Stack.Screen name="elimina-account" options={{ presentation: 'modal' }} />
        {/* solo staff/admin: stato e log dell'agente livescore */}
        <Stack.Screen name="agente" options={{ presentation: 'modal' }} />
        {/* solo staff/admin: Altro > Tools amministratore */}
        <Stack.Screen name="gestione/news" options={{ presentation: 'modal' }} />
        <Stack.Screen name="gestione/media" options={{ presentation: 'modal' }} />
        <Stack.Screen name="gestione/utilizzo" options={{ presentation: 'modal' }} />
        {/* ritorno dal login Facebook su Android: il codice lo gestisce già openAuthSessionAsync */}
        <Stack.Screen name="auth/callback" options={{ animation: 'none' }} />
        {/* link dell'email "reimposta password": arenavolley://reset-password?code=… */}
        <Stack.Screen name="reset-password" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
      {/* tema natalizio: fiocchi davanti a tutte le schermate e alle card, senza intercettare i tocchi */}
      <NeveOvunque />
      {/* diretta video: agganciata nella Live o in finestrella sopra qualsiasi schermata */}
      <FloatingPlayer />
      {/* pubblicità al centro dello schermo, con la frequenza indicata nella tabella pubblicita (mai durante la guida di benvenuto) */}
      {overlay && ready && !daMostrare && !(user && consentStatus === 'mancanti') ? <AdPopup inAttesa={aggiornamento} /> : null}
      {/* aggiornamento disponibile sugli store: in Home, una volta per apertura, prima della pubblicità */}
      {overlay && ready && !daMostrare && !(user && consentStatus === 'mancanti') ? <UpdatePopup onAperto={setAggiornamento} /> : null}
      {/* sopra tutto (navigazione compresa) finché mancano i consensi obbligatori */}
      {overlay && user && consentStatus === 'mancanti' ? <ConsentGate /> : null}
      {/* solo PWA: avviso "Nuova versione disponibile" (sul nativo non mostra nulla) */}
      <PwaUpdater />
    </>
  );
}
