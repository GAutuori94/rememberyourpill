import { createElement, useState, type ReactNode } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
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

export function toHHmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function TimeField({ value, onChange }: { value: string; onChange: (hhmm: string) => void }) {
  const { c, s, isDark } = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'time',
      value,
      'aria-label': 'Orario',
      onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
      style: { minHeight: 50, fontSize: 16, padding: '0 14px', border: `1px solid ${c.border}`, borderRadius: 14, background: c.surface, color: c.text, colorScheme: isDark ? 'dark' : 'light' },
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
        style={s.input}
      >
        <Text style={s.inputText}>{value}</Text>
      </Pressable>
      {open && <DateTimePicker value={date} mode="time" is24Hour onChange={handle} />}
    </View>
  );
}

export function DateField({ value, onChange }: { value: string; onChange: (ymd: string) => void }) {
  const { c, s, isDark } = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'date',
      value,
      'aria-label': 'Data',
      onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
      style: { minHeight: 50, fontSize: 16, padding: '0 14px', border: `1px solid ${c.border}`, borderRadius: 14, background: c.surface, color: c.text, colorScheme: isDark ? 'dark' : 'light' },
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
        accessibilityLabel={`Data ${formatDate(value)}, tocca per cambiare`}
        onPress={() => setOpen((o) => !o)}
        style={s.input}
      >
        <Text style={s.inputText}>{formatDate(value)}</Text>
      </Pressable>
      {open && <DateTimePicker value={new Date(y, mo - 1, d)} mode="date" onChange={handle} />}
    </View>
  );
}
