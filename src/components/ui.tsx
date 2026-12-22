import { createElement, useState, type ReactNode } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useTheme } from '../theme';
import { formatDate } from '../domain/calendar';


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
  const { c, s } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      style={({ pressed }) => [s.btn, s[variant], pressed && { opacity: 0.7 }]}
    >
      <Text style={[s.btnText, variant === 'secondary' && { color: c.primary }, variant === 'danger' && { color: c.onDanger }]}>{title}</Text>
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
  const { c, s } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* Dentro il Modal serve un provider proprio per ottenere gli insets delle barre di sistema. */}
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={s.modal} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={s.h1}>
              {title}
            </Text>
            {children}
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

/**
 * Android: il dialog va aperto in modo imperativo, una volta sola. Il componente <DateTimePicker> lo riapre
 * (azzerando la scelta in corso) a ogni render, e la schermata Farmaci si ridisegna ogni 5 secondi.
 * iOS: il selettore è una vista normale, mostrata/nascosta con lo stato.
 */
function usePicker(props: { value: Date; mode: 'time' | 'date'; is24Hour?: boolean; onChange: (e: DateTimePickerEvent, d?: Date) => void }) {
  const [open, setOpen] = useState(false);
  const press = () => (Platform.OS === 'android' ? DateTimePickerAndroid.open(props) : setOpen((o) => !o));
  return { press, picker: open ? <DateTimePicker {...props} /> : null };
}

export function toHHmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function TimeField({ value, onChange }: { value: string; onChange: (hhmm: string) => void }) {
  const { c, s, isDark } = useTheme();
  const [h, m] = value.split(':').map(Number);
  const date = new Date();
  date.setHours(h, m, 0, 0);
  const { press, picker } = usePicker({
    value: date,
    mode: 'time',
    is24Hour: true,
    onChange: (e, d) => {
      if (e.type === 'set' && d) onChange(toHHmm(d));
    },
  });
  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'time',
      value,
      'aria-label': 'Orario',
      onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
      style: { minHeight: 50, fontSize: 16, padding: '0 14px', border: `1px solid ${c.border}`, borderRadius: 14, background: c.surface, color: c.text, colorScheme: isDark ? 'dark' : 'light' },
    });
  }
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Orario ${value}, tocca per cambiare`}
        onPress={press}
        style={s.input}
      >
        <Text style={s.inputText}>{value}</Text>
      </Pressable>
      {picker}
    </View>
  );
}

export function DateField({ value, onChange }: { value: string; onChange: (ymd: string) => void }) {
  const { c, s, isDark } = useTheme();
  const [y, mo, d] = value.split('-').map(Number);
  const { press, picker } = usePicker({
    value: new Date(y, mo - 1, d),
    mode: 'date',
    onChange: (e, picked) => {
      if (e.type === 'set' && picked) {
        onChange(`${picked.getFullYear()}-${String(picked.getMonth() + 1).padStart(2, '0')}-${String(picked.getDate()).padStart(2, '0')}`);
      }
    },
  });
  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'date',
      value,
      'aria-label': 'Data',
      onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
      style: { minHeight: 50, fontSize: 16, padding: '0 14px', border: `1px solid ${c.border}`, borderRadius: 14, background: c.surface, color: c.text, colorScheme: isDark ? 'dark' : 'light' },
    });
  }
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Data ${formatDate(value)}, tocca per cambiare`}
        onPress={press}
        style={s.input}
      >
        <Text style={s.inputText}>{formatDate(value)}</Text>
      </Pressable>
      {picker}
    </View>
  );
}
