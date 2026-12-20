import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MedicinesScreen } from './src/screens/MedicinesScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { colors } from './src/components/ui';
import { notificationsSupported, refreshRecurringReminders } from './src/services/notifications';
import { loadAppointments, saveAppointments } from './src/services/storage';
import { isExpoGo } from './src/services/runtime';
import { notify } from './src/components/dialog';

const TABS = [
  { id: 'meds', title: 'Farmaci' },
  { id: 'cal', title: 'Calendario' },
] as const;

export default function App() {
  // Le schermate partono dopo il rinnovo dei promemoria ripetuti, così non lavorano su id di notifica obsoleti.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const list = await loadAppointments();
        if (list.some((a) => a.repeat !== 'none')) await saveAppointments(await refreshRecurringReminders(list));
      } catch (e) {
        notify('Promemoria ripetuti non rinnovati', e instanceof Error ? e.message : String(e));
      } finally {
        setReady(true);
      }
    })();
  }, []);
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('meds');
  return (
    <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="dark" />
      <View style={s.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.id }}
            onPress={() => setTab(t.id)}
            style={[s.tab, tab === t.id && s.tabOn]}
          >
            <Text style={[s.tabText, tab === t.id && { color: colors.primary }]}>{t.title}</Text>
          </Pressable>
        ))}
      </View>
      {!notificationsSupported && (
        <Text accessibilityRole="alert" style={{ backgroundColor: '#FFF3CD', color: '#5C4400', padding: 8 }}>
          Anteprima web: i promemoria non vengono pianificati. Per notifiche e suonerie usa l'app su telefono.
        </Text>
      )}
      {isExpoGo() && (
        <Text accessibilityRole="alert" style={{ backgroundColor: '#FFF3CD', color: '#5C4400', padding: 8 }}>
          Expo Go: le suonerie personalizzate non sono disponibili, verrà usato il suono predefinito.
        </Text>
      )}
      <View style={{ flex: 1 }}>{!ready ? null : tab === 'meds' ? <MedicinesScreen /> : <CalendarScreen />}</View>
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: '#fff' },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.primary },
  tabText: { fontSize: 16, fontWeight: '600', color: colors.muted },
});
