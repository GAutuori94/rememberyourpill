import { createElement, useState, type ReactNode } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';

export const colors = { primary: '#1565C0', text: '#1B1B1F', muted: '#5F6368', border: '#C4C7CC', bg: '#F6F7F9' };

export function Button({
  title,
  onPress,
  variant = 'primary',
  label,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, styles[variant], pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.btnText, variant === 'secondary' && { color: colors.primary }]}>{title}</Text>
    </Pressable>
  );
}

export function FormModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* Dentro il Modal serve un provider proprio per ottenere gli insets delle barre di sistema. */}
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.modal} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={styles.h1}>
              {title}
            </Text>
            {children}
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

export function toHHmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function TimeField({ value, onChange }: { value: string; onChange: (hhmm: string) => void }) {
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'time',
      value,
      'aria-label': 'Orario',
      onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
      style: { minHeight: 48, fontSize: 16, padding: '0 12px', border: `1px solid ${colors.border}`, borderRadius: 10 },
    });
  }
  const [h, m] = value.split(':').map(Number);
  const date = new Date();
  date.setHours(h, m, 0, 0);
  const handle = (e: DateTimePickerEvent, d?: Date) => {
    if (Platform.OS === 'android') setOpen(false);
    if (e.type === 'set' && d) onChange(toHHmm(d));
  };
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Orario ${value}, tocca per cambiare`}
        onPress={() => setOpen((o) => !o)}
        style={styles.input}
      >
        <Text style={styles.inputText}>{value}</Text>
      </Pressable>
      {open && <DateTimePicker value={date} mode="time" is24Hour onChange={handle} />}
    </View>
  );
}

export function DateField({ value, onChange }: { value: string; onChange: (ymd: string) => void }) {
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'date',
      value,
      'aria-label': 'Data',
      onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
      style: { minHeight: 48, fontSize: 16, padding: '0 12px', border: `1px solid ${colors.border}`, borderRadius: 10 },
    });
  }
  const [y, mo, d] = value.split('-').map(Number);
  const handle = (e: DateTimePickerEvent, picked?: Date) => {
    if (Platform.OS === 'android') setOpen(false);
    if (e.type === 'set' && picked) {
      onChange(`${picked.getFullYear()}-${String(picked.getMonth() + 1).padStart(2, '0')}-${String(picked.getDate()).padStart(2, '0')}`);
    }
  };
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Data ${value}, tocca per cambiare`}
        onPress={() => setOpen((o) => !o)}
        style={styles.input}
      >
        <Text style={styles.inputText}>{value}</Text>
      </Pressable>
      {open && <DateTimePicker value={new Date(y, mo - 1, d)} mode="date" onChange={handle} />}
    </View>
  );
}

export const styles = StyleSheet.create({
  btn: { minHeight: 48, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.primary },
  secondary: { borderWidth: 1, borderColor: colors.primary, backgroundColor: 'transparent' },
  danger: { backgroundColor: '#B3261E' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  modal: { padding: 20, paddingBottom: 32, gap: 12 },
  h1: { fontSize: 22, fontWeight: '700', color: colors.text },
  label: { fontSize: 14, fontWeight: '600', color: colors.muted, marginTop: 4 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  inputText: { fontSize: 16, color: colors.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E3E5E8', gap: 4 },
  error: { color: '#B3261E', fontSize: 14 },
});
