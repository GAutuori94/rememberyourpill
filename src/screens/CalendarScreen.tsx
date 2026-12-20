import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import '../calendarLocale';
import type { Appointment, Repeat } from '../domain/types';
import { formatDate, DEFAULT_REMINDER_MINUTES, LABEL_COLORS, REMINDER_OPTIONS, appointmentsOn, buildMarkedDates } from '../domain/calendar';
import { REPEAT_OPTIONS } from '../domain/recurrence';
import { validateAppointment } from '../domain/validation';
import { loadAppointments, newId, saveAppointments } from '../services/storage';
import { cancelNotifications, scheduleAppointment } from '../services/notifications';
import { confirmAction, notify } from '../components/dialog';
import { Button, DateField, FormModal, TimeField } from '../components/ui';
import { useTheme } from '../theme';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function CalendarScreen() {
  const { c, s, isDark } = useTheme();
  const [list, setList] = useState<Appointment[]>([]);
  const [selected, setSelected] = useState(todayStr());
  const [editor, setEditor] = useState<{ mode: 'new' | 'edit' | 'copy'; source?: Appointment } | null>(null);

  useEffect(() => {
    loadAppointments()
      .then(setList)
      .catch((e) => notify('Errore', errMsg(e)));
  }, []);

  const persist = async (next: Appointment[]) => {
    await saveAppointments(next);
    setList(next);
  };

  // Intervallo visibile: mese mostrato più le settimane adiacenti che il calendario disegna.
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const range = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    return { from: iso(new Date(Date.UTC(y, m - 1, 1 - 7))), to: iso(new Date(Date.UTC(y, m, 7))) };
  }, [month]);
  const marked = useMemo(() => buildMarkedDates(list, selected, range.from, range.to), [list, selected, range]);
  const day = useMemo(() => appointmentsOn(list, selected), [list, selected]);

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <Calendar
        key={isDark ? 'dark' : 'light'}
        style={{ borderRadius: 20, paddingBottom: 8, borderWidth: 1, borderColor: c.border }}
        theme={{
          calendarBackground: c.surface,
          dayTextColor: c.text,
          monthTextColor: c.text,
          textSectionTitleColor: c.muted,
          textDisabledColor: c.border,
          todayTextColor: c.primary,
          selectedDayBackgroundColor: c.primary,
          selectedDayTextColor: c.onPrimary,
          arrowColor: c.primary,
          textMonthFontWeight: '700',
        }}
        markingType="multi-dot"
        markedDates={marked}
        onDayPress={(d) => setSelected(d.dateString)}
        onMonthChange={(d) => setMonth(d.dateString.slice(0, 7))}
        firstDay={1}
      />
      <FlatList
        data={day}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ gap: 10 }}
        ListEmptyComponent={<Text style={{ color: c.muted }}>Nessun appuntamento il {formatDate(selected)}.</Text>}
        renderItem={({ item }) => (
          <View style={[s.card, { borderLeftWidth: 8, borderLeftColor: item.labelColor }]}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: c.text }}>
              {item.time} · {item.doctorType}
            </Text>
            {item.repeat !== 'none' && (
              <Text style={{ color: c.muted }}>{REPEAT_OPTIONS.find((o) => o.value === item.repeat)?.summary}</Text>
            )}
            {!!item.labelName && <Text style={{ color: c.muted }}>Etichetta: {item.labelName}</Text>}
            {!!item.notes && <Text style={{ color: c.muted }}>{item.notes}</Text>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              <Button title="Modifica" label={`Modifica appuntamento ${item.doctorType}`} variant="secondary" onPress={() => setEditor({ mode: 'edit', source: item })} />
              <Button title="Duplica" label={`Duplica appuntamento ${item.doctorType}`} variant="secondary" onPress={() => setEditor({ mode: 'copy', source: item })} />
              <Button
                title="Elimina"
                label={`Elimina appuntamento ${item.doctorType}`}
                variant="secondary"
                onPress={() =>
                  confirmAction('Elimina appuntamento', item.repeat === 'none' ? 'Confermi?' : 'Verranno eliminate tutte le occorrenze della serie. Confermi?', () => {
                    cancelNotifications(item.notificationIds ?? [])
                      .then(() => persist(list.filter((a) => a.id !== item.id)))
                      .catch((e) => notify('Errore', errMsg(e)));
                  })
                }
              />
            </View>
          </View>
        )}
      />
      <Button title="Aggiungi appuntamento" onPress={() => setEditor({ mode: 'new' })} />
      {editor && (
        <AppointmentForm
          mode={editor.mode}
          initial={editor.source}
          date={selected}
          onClose={() => setEditor(null)}
          onSave={async (a) => {
            const replacing = editor.mode === 'edit' ? editor.source : undefined;
            const appt: Appointment = { ...a, id: replacing?.id ?? newId(), notificationIds: [] };
            appt.notificationIds = await scheduleAppointment(appt);
            const others = replacing ? list.filter((x) => x.id !== replacing.id) : list;
            try {
              await persist([...others, appt]);
            } catch (e) {
              await cancelNotifications(appt.notificationIds);
              throw e;
            }
            if (replacing) await cancelNotifications(replacing.notificationIds ?? []);
            setSelected(appt.date);
            setEditor(null);
          }}
        />
      )}
    </View>
  );
}

const FORM_TITLES = { new: 'Nuovo appuntamento', edit: 'Modifica appuntamento', copy: 'Duplica appuntamento' } as const;

/** Montato solo quando serve: ogni apertura riparte dallo stato iniziale. */
function AppointmentForm({
  mode,
  initial,
  date: defaultDate,
  onClose,
  onSave,
}: {
  mode: 'new' | 'edit' | 'copy';
  initial?: Appointment;
  date: string;
  onClose: () => void;
  onSave: (a: Omit<Appointment, 'id' | 'notificationIds'>) => Promise<void>;
}) {
  const { c, s } = useTheme();
  const [reminder, setReminder] = useState(initial?.reminderMinutes ?? DEFAULT_REMINDER_MINUTES);
  const [doctorType, setDoctorType] = useState(initial?.doctorType ?? '');
  const [date, setDate] = useState(initial?.date ?? defaultDate);
  const [time, setTime] = useState(initial?.time ?? '09:00');
  const [labelName, setLabelName] = useState(initial?.labelName ?? '');
  const [labelColor, setLabelColor] = useState(initial?.labelColor ?? LABEL_COLORS[5]);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [repeat, setRepeat] = useState<Repeat>(initial?.repeat ?? 'none');
  const [errors, setErrors] = useState<string[]>([]);

  const submit = async () => {
    const draft = {
      doctorType: doctorType.trim(),
      date,
      time,
      labelName: labelName.trim(),
      labelColor,
      reminderMinutes: reminder,
      repeat,
      notes: notes.trim() || undefined,
    };
    const errs = validateAppointment(draft);
    setErrors(errs);
    if (errs.length) return;
    try {
      await onSave(draft);
    } catch (e) {
      setErrors([errMsg(e)]);
    }
  };

  return (
    <FormModal visible title={FORM_TITLES[mode]} onClose={onClose}>
      <Text style={s.label}>Tipo di medico</Text>
      <TextInput
        accessibilityLabel="Tipo di medico"
        style={[s.input, s.inputText]}
        value={doctorType}
        onChangeText={setDoctorType}
        maxLength={80}
        placeholder="es. Cardiologo"
      />
      <Text style={s.label}>Data</Text>
      <DateField value={date} onChange={setDate} />
      <Text style={s.label}>Orario</Text>
      <TimeField value={time} onChange={setTime} />
      <Text style={s.label}>Etichetta</Text>
      <TextInput
        accessibilityLabel="Nome etichetta"
        style={[s.input, s.inputText]}
        value={labelName}
        onChangeText={setLabelName}
        maxLength={80}
        placeholder="es. Controllo annuale"
      />
      <View style={s.row}>
        {LABEL_COLORS.map((color) => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={`Colore ${color}`}
            accessibilityState={{ selected: labelColor === color }}
            onPress={() => setLabelColor(color)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: color,
              borderWidth: labelColor === color ? 4 : 0,
              borderColor: c.text,
            }}
          />
        ))}
      </View>
      <Text style={s.label}>Note (facoltative)</Text>
      <TextInput
        accessibilityLabel="Note"
        style={[s.input, s.inputText]}
        value={notes}
        onChangeText={setNotes}
        maxLength={200}
      />
      <Text style={s.label}>Ripetizione</Text>
      <View style={s.row}>
        {REPEAT_OPTIONS.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: repeat === o.value }}
            style={[s.chip, repeat === o.value && s.chipOn]}
            onPress={() => setRepeat(o.value)}
          >
            <Text style={{ color: repeat === o.value ? c.onPrimary : c.text }}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      {mode === 'edit' && repeat !== 'none' && (
        <Text style={{ color: c.muted }}>La modifica vale per tutte le occorrenze della serie.</Text>
      )}
      <Text style={s.label}>Promemoria</Text>
      <View style={s.row}>
        {REMINDER_OPTIONS.map((o) => (
          <Pressable
            key={o.minutes}
            accessibilityRole="radio"
            accessibilityState={{ selected: reminder === o.minutes }}
            style={[s.chip, reminder === o.minutes && s.chipOn]}
            onPress={() => setReminder(o.minutes)}
          >
            <Text style={{ color: reminder === o.minutes ? c.onPrimary : c.text }}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      {errors.map((e) => (
        <Text key={e} style={s.error} accessibilityRole="alert">
          {e}
        </Text>
      ))}
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            title="Annulla"
            variant="secondary"
            onPress={onClose}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Salva" onPress={submit} />
        </View>
      </View>
    </FormModal>
  );
}
