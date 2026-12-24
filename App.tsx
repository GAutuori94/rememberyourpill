import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MedicinesScreen } from './src/screens/MedicinesScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { handleLastNotificationResponse, listenForTakenAction } from './src/services/notificationActions';
import { useTheme, type Palette, radius } from './src/theme';
import { notificationsSupported, refreshRecurringReminders } from './src/services/notifications';
import { loadAppointments, saveAppointments } from './src/services/storage';
import { AlarmBanner } from './src/components/AlarmBanner';
import { rearmAllFollowUps } from './src/services/alarm';
import { migrateToAlarmChannels } from './src/services/channelMigration';
import { isExpoGo } from './src/services/runtime';
import { notify } from './src/components/dialog';

const TABS = [
  { id: 'meds', title: 'Farmaci' },
  { id: 'cal', title: 'Calendario' },
  { id: 'history', title: 'Storico' },
] as const;

export default function App() {
  const { c, isDark } = useTheme();
  const s = makeStyles(c);
  // Le schermate partono dopo il rinnovo dei promemoria ripetuti, così non lavorano su id di notifica obsoleti.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        await migrateToAlarmChannels();
        await rearmAllFollowUps();
        await handleLastNotificationResponse(); // app aperta dal pulsante "Assunta"

        const list = await loadAppointments();
        if (list.some((a) => a.repeat !== 'none')) await saveAppointments(await refreshRecurringReminders(list));
      } catch (e) {
        notify('Promemoria non rinnovati', e instanceof Error ? e.message : String(e));
      } finally {
        setReady(true);
      }
    })();
  }, []);
  useEffect(() => listenForTakenAction((e) => notify('Errore', e instanceof Error ? e.message : String(e))), []);
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('meds');
  return (
    <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={s.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.id }}
            onPress={() => setTab(t.id)}
            style={[s.tab, tab === t.id && s.tabOn]}
          >
            <Text style={[s.tabText, tab === t.id && { color: c.primary }]}>{t.title}</Text>
          </Pressable>
        ))}
      </View>
      {!notificationsSupported && (
        <Text accessibilityRole="alert" style={{ backgroundColor: c.warnBg, color: c.warnText, padding: 10 }}>
          Anteprima web: i promemoria non vengono pianificati. Per notifiche e suonerie usa l’app su telefono.
        </Text>
      )}
      {isExpoGo() && (
        <Text accessibilityRole="alert" style={{ backgroundColor: c.warnBg, color: c.warnText, padding: 10 }}>
          Expo Go: le suonerie personalizzate non sono disponibili, verrà usato il suono predefinito.
        </Text>
      )}
      {ready && <AlarmBanner />}
      <View style={{ flex: 1 }}>{!ready ? null : tab === 'meds' ? <MedicinesScreen /> : tab === 'cal' ? <CalendarScreen /> : <HistoryScreen />}</View>
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    tabs: { flexDirection: 'row', margin: 12, padding: 4, backgroundColor: c.primarySoft, borderRadius: radius.card, gap: 4 },
    tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control + 2 },
    tabOn: { backgroundColor: c.surface },
    tabText: { fontSize: 16, fontWeight: '600', color: c.muted },
  });
