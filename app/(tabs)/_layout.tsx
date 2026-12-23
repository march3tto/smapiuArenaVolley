import { useState } from 'react';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { LoadingScreen } from '@/components/LoadingScreen';
import { Nevicata } from '@/components/Natale';
import { TabBar } from '@/components/TabBar';
import { TopBar } from '@/components/TopBar';
import { WelcomeTutorial } from '@/components/WelcomeTutorial';
import { useTutorial } from '@/lib/tutorial';
import { useApp } from '@/store/AppProvider';
import { useData } from '@/store/DataProvider';
import { useTheme } from '@/theme/ThemeProvider';

export default function TabsLayout() {
  const { ready, user, guest, consentStatus } = useApp();
  const { daMostrare } = useTutorial();
  const { loading } = useData();
  const { c } = useTheme();
  // l'immagine di caricamento si mostra solo al primo avvio, non a ogni aggiornamento dei dati
  const [started, setStarted] = useState(false);
  // l'animazione d'ingresso arriva sempre fino in fondo, anche se i dati sono già pronti
  const [introDone, setIntroDone] = useState(false);
  if (!started && ready && !loading && introDone) setStarted(true);
  if (!started) return <LoadingScreen onIntroEnd={() => setIntroDone(true)} />;
  // al primo avvio si apre la finestra di accesso/registrazione (o si entra come ospite)
  if (!user && !guest) return <Redirect href="/login" />;

  // la guida arriva dopo l'eventuale richiesta dei consensi, non sotto
  const guida = daMostrare && consentStatus !== 'mancanti' && consentStatus !== 'caricamento';

  return (
    <>
      <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ header: () => <TopBar />, headerTransparent: true, sceneStyle: { backgroundColor: c.bg } }}>
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="risultati" options={{ title: 'Risultati' }} />
        <Tabs.Screen name="squadra" options={{ title: 'Squadra' }} />
        <Tabs.Screen name="giovanili" options={{ title: 'Giovanili' }} />
        <Tabs.Screen name="news" options={{ title: 'News' }} />
        <Tabs.Screen name="altro" options={{ title: 'Altro' }} />
      </Tabs>
      {/* neve solo nel periodo natalizio: sopra le schermate ma senza bloccare i tocchi */}
      <Nevicata />
      {/* dopo le tab, così copre anche tab bar e top bar */}
      {guida ? <WelcomeTutorial /> : null}
    </>
  );
}
