import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Bot, Gauge, RefreshCw, Users, type LucideIcon } from 'lucide-react-native';
import { Card } from './Card';
import { Pressy } from './Pressy';
import { Txt } from './Txt';
import { fetchAdminStats, type AdminStats, type TokenPeriod } from '@/lib/api';
import { palette, radius, space } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

/** Limite di token al minuto per modello sul piano gratuito di Groq (gpt-oss-120b) */
const LIMITE_TPM_GRATUITO = 8000;

/** Migliaia con il punto, senza dipendere da Intl (non sempre completo su Hermes) */
const n = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const ora = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const ACCESSI: Record<string, string> = { email: 'Email', apple: 'Apple', google: 'Google', facebook: 'Facebook' };
const RUOLI: Record<string, string> = { admin: 'Admin', staff: 'Staff', genitore: 'Genitori', pubblico: 'Pubblico' };
const ESITI: Record<string, string> = { ok: 'Risposte', occupato: 'Groq occupato', errore: 'Errori' };
/** Nome breve del modello Groq (es. openai/gpt-oss-120b → gpt-oss-120b) */
const modello = (m: string) => m.split('/').pop() ?? m;

/** Altro > Tools amministratore: utenti registrati, domande all'assistente e token Groq (solo admin) */
export function AdminStatsPanel() {
  const { c } = useTheme();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setStats(await fetchAdminStats());
      setError(null);
    } catch (e) {
      console.warn('Statistiche admin non disponibili', e);
      setError('Statistiche non disponibili: controlla la connessione o che la migrazione sia applicata.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Txt w={700} size={16}>Utilizzo dell&apos;app</Txt>
          <Txt size={12.5} color="muted">{stats ? `Aggiornato alle ${ora(stats.updatedAt)}` : 'Utenti, assistente AI e token'}</Txt>
        </View>
        <Pressy onPress={loading ? undefined : load} scaleTo={0.9} accessibilityRole="button" accessibilityLabel="Aggiorna le statistiche"
          style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill2 }}>
          {loading ? <ActivityIndicator size="small" color={c.accent} /> : <RefreshCw size={16} color={c.text} />}
        </Pressy>
      </View>

      {error ? <Txt size={13} color="danger">{error}</Txt> : null}

      {stats ? (
        <>
          <Section Icon={Users} title="Utenti registrati">
            <Tiles items={[
              { value: n(stats.users.total), label: 'Totale' },
              { value: `+${n(stats.users.last7)}`, label: 'Ultimi 7 giorni' },
              { value: `+${n(stats.users.last30)}`, label: 'Ultimi 30 giorni' },
            ]} />
            <Breakdown label="Accesso" values={stats.users.byProvider} names={ACCESSI} />
            <Breakdown label="Ruolo" values={stats.users.byRole} names={RUOLI} />
          </Section>

          <Section Icon={Bot} title="Assistente AI">
            <Tiles items={[
              { value: n(stats.assistant.today), label: 'Domande oggi' },
              { value: n(stats.assistant.last7), label: 'Ultimi 7 giorni' },
              { value: n(stats.assistant.last30), label: 'Ultimi 30 giorni' },
            ]} />
            <Txt size={12.5} color="muted">
              {`${n(stats.assistant.total)} domande in totale · ${n(stats.assistant.activeUsers30)} utenti attivi in 30 giorni · ${n(stats.assistant.consents)} consensi all'AI`}
            </Txt>
          </Section>

          <Section Icon={Gauge} title="Token Groq">
            <Tiles items={[
              { value: n(stats.tokens.today.total), label: 'Oggi' },
              { value: n(stats.tokens.last7.total), label: 'Ultimi 7 giorni' },
              { value: n(stats.tokens.last30.total), label: 'Ultimi 30 giorni' },
            ]} />
            <TokenRow label="Oggi" p={stats.tokens.today} />
            <TokenRow label="30 giorni" p={stats.tokens.last30} />
            <Txt size={12.5} color="muted">
              {`Media ${n(stats.tokens.last30.avgPerAnswer)} token per risposta, massimo ${n(stats.tokens.last30.maxPerAnswer)}. Limite del piano gratuito: ${n(LIMITE_TPM_GRATUITO)} token al minuto per modello.`}
            </Txt>
            <Breakdown label="Esiti (30 giorni)" values={stats.tokens.outcomes30} names={ESITI} />
            {stats.tokens.models30.length ? (
              <View style={{ gap: 4 }}>
                <Txt w={600} size={12} color="muted">Modelli (30 giorni)</Txt>
                {stats.tokens.models30.map((m) => (
                  <View key={m.model} style={{ flexDirection: 'row', gap: space.sm }}>
                    <Txt size={13} style={{ flex: 1 }} numberOfLines={1}>{modello(m.model)}</Txt>
                    <Txt size={13} color="muted" tnum>{`${n(m.answers)} risp. · ${n(m.tokens)} token`}</Txt>
                  </View>
                ))}
              </View>
            ) : null}
          </Section>
        </>
      ) : null}
    </Card>
  );

  function Section({ Icon, title, children }: { Icon: LucideIcon; title: string; children: ReactNode }) {
    return (
      <View style={{ gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: c.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.navy }}>
            <Icon size={16} color={palette.gold} />
          </View>
          <Txt w={700} size={14.5}>{title}</Txt>
        </View>
        {children}
      </View>
    );
  }

  function Tiles({ items }: { items: { value: string; label: string }[] }) {
    return (
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {items.map((it) => (
          <View key={it.label} style={{ flex: 1, padding: space.sm, borderRadius: radius.sm, backgroundColor: c.fill, gap: 2 }}>
            <Txt w={800} size={20} tnum numberOfLines={1} adjustsFontSizeToFit>{it.value}</Txt>
            <Txt size={11.5} color="muted" numberOfLines={1}>{it.label}</Txt>
          </View>
        ))}
      </View>
    );
  }

  function TokenRow({ label, p }: { label: string; p: TokenPeriod }) {
    return (
      <Txt size={12.5} color="muted">
        {`${label}: ${n(p.answers)} risposte, ${n(p.calls)} chiamate a Groq, ${n(p.input)} token in ingresso e ${n(p.output)} in uscita`}
      </Txt>
    );
  }

  function Breakdown({ label, values, names }: { label: string; values: Record<string, number>; names: Record<string, string> }) {
    const entries = Object.entries(values).sort((a, b) => b[1] - a[1]);
    if (!entries.length) return null;
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <Txt w={600} size={12} color="muted">{label}</Txt>
        {entries.map(([k, v]) => (
          <View key={k} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: c.fill2 }}>
            <Txt size={12.5}>{`${names[k] ?? k} ${n(v)}`}</Txt>
          </View>
        ))}
      </View>
    );
  }
}
