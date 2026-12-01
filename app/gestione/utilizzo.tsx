import { Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { AdminStatsPanel } from '@/components/AdminStatsPanel';
import { IconButton } from '@/components/IconButton';
import { Txt } from '@/components/Txt';
import { hasSupabase } from '@/lib/supabase';
import { useApp } from '@/store/AppProvider';
import { space } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

/** Altro > Tools amministratore > Utilizzo dell'app: utenti, assistente AI e token (solo admin) */
export default function GestioneUtilizzo() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useApp();
  const admin = hasSupabase && user?.role === 'admin';

  const paddingTop = Platform.OS === 'ios' ? space.lg : insets.top + space.md;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.md, paddingTop, paddingBottom: insets.bottom + space.xl, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Txt w={800} size={20} style={{ flex: 1 }}>Utilizzo dell&apos;app</Txt>
          <IconButton label="Chiudi" onPress={() => router.back()}><X size={18} color={c.text} /></IconButton>
        </View>
        {admin ? <AdminStatsPanel /> : <Txt size={15} color="muted">Questa schermata è riservata agli amministratori.</Txt>}
      </ScrollView>
    </View>
  );
}
