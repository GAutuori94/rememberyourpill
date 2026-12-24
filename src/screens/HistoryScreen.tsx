import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { buildHistory, HISTORY_SHOW_DAYS, type DayItem, type HistoryDay } from '../domain/history';
import { formatDate } from '../domain/calendar';
import { loadAcks, loadHistory, loadMedicines } from '../services/storage';
import { notify } from '../components/dialog';

const STATUS: Record<DayItem['status'], string> = { taken: '✓ Assunta', missing: 'Non segnata', pending: 'Più tardi' };

export function HistoryScreen() {
  const { c, s } = useTheme();
  const [days, setDays] = useState<HistoryDay[] | null>(null);

  useEffect(() => {
    let warned = false;
    const load = () =>
      Promise.all([loadMedicines(), loadHistory(), loadAcks()])
        .then(([meds, history, acks]) => setDays(buildHistory(meds, history, acks, new Date())))
        .catch((e) => {
          if (!warned) notify('Storico non disponibile', e instanceof Error ? e.message : String(e));
          warned = true;
        });
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
      <Text style={{ color: c.muted }}>Ultimi {HISTORY_SHOW_DAYS} giorni.</Text>
      {days?.length === 0 && <Text style={{ color: c.muted }}>Ancora nessuna dose da mostrare.</Text>}
      {days?.map((d) => (
        <View key={d.day} style={s.card}>
          <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700', color: c.text }}>
            {formatDate(d.day)}
          </Text>
          {d.items.map((i) => (
            <Text key={i.medicineId} style={{ color: i.status === 'taken' ? c.primary : c.muted, fontSize: 15 }}>
              {i.time} · {i.name} — {STATUS[i.status]}
            </Text>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}
