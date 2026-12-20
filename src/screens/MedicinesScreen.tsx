import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import type { Catalog, Medicine, RingtoneId } from '../domain/types';
import { DEFAULT_RINGTONE, RINGTONES } from '../domain/ringtones';
import { searchCatalog, titleCase } from '../domain/drugSearch';
import { validateMedicine } from '../domain/validation';
import { loadMedicines, newId, saveMedicines } from '../services/storage';
import {
  cancelNotifications,
  getNotificationDiagnostics,
  scheduleMedicine,
  sendTestNotification,
  setupNotifications,
  type NotificationDiagnostics,
} from '../services/notifications';
import { loadCatalog } from '../services/catalog';
import { previewRingtone } from '../services/sound';
import { confirmAction, notify } from '../components/dialog';
import { Button, FormModal, TimeField, colors, styles } from '../components/ui';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function MedicinesScreen() {
  const [list, setList] = useState<Medicine[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogWarning, setCatalogWarning] = useState<string>();
  const [diag, setDiag] = useState<NotificationDiagnostics | null>(null);
  const refreshDiag = () => getNotificationDiagnostics().then(setDiag).catch((e) => notify('Errore', errMsg(e)));
  const [editor, setEditor] = useState<{ mode: 'new' | 'edit' | 'copy'; source?: Medicine } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setList(await loadMedicines());
        await setupNotifications();
        await refreshDiag();
      } catch (e) {
        notify('Errore', errMsg(e));
      }
      const state = await loadCatalog();
      setCatalog(state.catalog);
      setCatalogWarning(state.refreshError);
    })();
  }, []);

  /** Pianifica prima la nuova notifica, salva, e solo dopo annulla la vecchia: un errore non lascia il farmaco senza promemoria. */
  const save = async (draft: Omit<Medicine, 'id' | 'notificationIds'>, replacing?: Medicine) => {
    const med: Medicine = { ...draft, id: replacing?.id ?? newId(), notificationIds: [] };
    med.notificationIds = await scheduleMedicine(med);
    refreshDiag();
    const others = replacing ? list.filter((x) => x.id !== replacing.id) : list;
    const next = [...others, med].sort((a, b) => a.time.localeCompare(b.time));
    try {
      await saveMedicines(next);
    } catch (e) {
      await cancelNotifications(med.notificationIds); // niente notifiche orfane se il salvataggio fallisce
      throw e;
    }
    if (replacing) await cancelNotifications(replacing.notificationIds);
    setList(next);
  };

  const remove = (m: Medicine) =>
    confirmAction('Elimina farmaco', `Eliminare ${m.name} e il relativo promemoria?`, async () => {
      try {
        await cancelNotifications(m.notificationIds);
        const next = list.filter((x) => x.id !== m.id);
        await saveMedicines(next);
        setList(next);
        refreshDiag();
      } catch (e) {
        notify('Errore', errMsg(e));
      }
    });

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      {catalogWarning && (
        <Text style={styles.error} accessibilityRole="alert">
          Catalogo non aggiornato ({catalogWarning}). Uso l'ultima versione disponibile.
        </Text>
      )}
      {diag && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text style={{ color: colors.muted, flexShrink: 1 }} accessibilityLabel="Stato notifiche">
            Notifiche: {diag.granted ? 'permesso concesso' : 'permesso NEGATO'} · {diag.pending} pianificate
          </Text>
          <Button
            title="Prova (10 s)"
            label="Invia una notifica di prova tra 10 secondi"
            variant="secondary"
            onPress={() =>
              sendTestNotification()
                .then(() => notify('Notifica di prova', 'Arriverà tra 10 secondi: manda l\'app in background.'))
                .catch((e) => notify('Errore', errMsg(e)))
            }
          />
        </View>
      )}
      <FlatList
        data={list}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ gap: 10 }}
        ListEmptyComponent={<Text style={{ color: colors.muted }}>Nessun farmaco. Aggiungine uno per attivare i promemoria.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
              {item.time} · {item.name}
            </Text>
            <Text style={{ color: colors.muted }}>
              {[item.dosage, RINGTONES.find((r) => r.id === item.ringtone)?.label].filter(Boolean).join(' · ')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              <Button title="Modifica" label={`Modifica ${item.name}`} variant="secondary" onPress={() => setEditor({ mode: 'edit', source: item })} />
              <Button title="Duplica" label={`Duplica ${item.name}`} variant="secondary" onPress={() => setEditor({ mode: 'copy', source: item })} />
              <Button title="Elimina" label={`Elimina ${item.name}`} variant="secondary" onPress={() => remove(item)} />
            </View>
          </View>
        )}
      />
      <Button title="Aggiungi farmaco" onPress={() => setEditor({ mode: 'new' })} />
      {editor && (
        <MedicineForm
          mode={editor.mode}
          initial={editor.source}
          catalog={catalog}
          onClose={() => setEditor(null)}
          onSave={async (d) => {
            await save(d, editor.mode === 'edit' ? editor.source : undefined);
            setEditor(null);
          }}
        />
      )}
    </View>
  );
}

const FORM_TITLES = { new: 'Nuovo farmaco', edit: 'Modifica farmaco', copy: 'Duplica farmaco' } as const;

/** Montato solo quando serve: ogni apertura riparte dallo stato iniziale. */
function MedicineForm({
  mode,
  initial,
  catalog,
  onClose,
  onSave,
}: {
  mode: 'new' | 'edit' | 'copy';
  initial?: Medicine;
  catalog: Catalog | null;
  onClose: () => void;
  onSave: (d: Omit<Medicine, 'id' | 'notificationIds'>) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [picked, setPicked] = useState<{ n: string; p: string } | null>(
    initial?.source === 'aifa' ? { n: initial.name, p: initial.activeIngredient ?? '' } : null,
  );
  const [dosage, setDosage] = useState(initial?.dosage ?? '');
  const [time, setTime] = useState(initial?.time ?? '08:00');
  const [ringtone, setRingtone] = useState<RingtoneId>(initial?.ringtone ?? DEFAULT_RINGTONE);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const results = useMemo(
    () => (catalog && !picked ? searchCatalog(catalog.items, name, 8) : []),
    [catalog, name, picked],
  );

  const submit = async () => {
    const draft = {
      name: name.trim(),
      activeIngredient: picked?.p || undefined,
      dosage: dosage.trim() || undefined,
      source: picked ? ('aifa' as const) : ('manual' as const),
      time,
      ringtone,
    };
    const errs = validateMedicine(draft);
    setErrors(errs);
    if (errs.length) return;
    setBusy(true);
    try {
      await onSave(draft);
    } catch (e) {
      setErrors([errMsg(e)]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal visible title={FORM_TITLES[mode]} onClose={onClose}>
      <Text style={styles.label}>Nome (cerca nel catalogo AIFA o scrivilo a mano)</Text>
      <TextInput
        accessibilityLabel="Nome farmaco"
        style={[styles.input, styles.inputText]}
        value={name}
        onChangeText={(t) => {
          setName(t);
          setPicked(null);
        }}
        maxLength={80}
        autoCapitalize="characters"
      />
      {results.map((r, i) => (
        <Pressable
          key={`${r.n}|${r.f}|${r.a}|${i}`}
          accessibilityRole="button"
          accessibilityLabel={`Seleziona ${r.n}, ${r.p}`}
          style={[styles.input, { paddingVertical: 6 }]}
          onPress={() => {
            setName(titleCase(r.n));
            setPicked({ n: r.n, p: r.p });
          }}
        >
          <Text style={styles.inputText}>{titleCase(r.n)}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{[titleCase(r.p), r.f].filter(Boolean).join(' · ')}</Text>
        </Pressable>
      ))}
      {name.trim().length >= 2 && !picked && results.length === 0 && (
        <Text style={{ color: colors.muted }}>Nessun risultato: verrà salvato come farmaco inserito manualmente.</Text>
      )}
      {picked && <Text style={{ color: colors.muted }}>Principio attivo: {titleCase(picked.p)}</Text>}

      <Text style={styles.label}>Dosaggio (facoltativo)</Text>
      <TextInput
        accessibilityLabel="Dosaggio"
        style={[styles.input, styles.inputText]}
        value={dosage}
        onChangeText={setDosage}
        maxLength={80}
        placeholder="es. 1 compressa da 500 mg"
      />

      <Text style={styles.label}>Orario</Text>
      <TimeField value={time} onChange={setTime} />

      <Text style={styles.label}>Suoneria (tocca per ascoltare)</Text>
      <View style={styles.row}>
        {RINGTONES.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: ringtone === r.id }}
            style={[styles.chip, ringtone === r.id && styles.chipOn]}
            onPress={() => {
              setRingtone(r.id);
              try {
                previewRingtone(r.id);
              } catch (e) {
                setErrors([`Anteprima non disponibile: ${errMsg(e)}`]);
              }
            }}
          >
            <Text style={{ color: ringtone === r.id ? '#fff' : colors.text }}>{r.label}</Text>
          </Pressable>
        ))}
      </View>

      {errors.map((e) => (
        <Text key={e} style={styles.error} accessibilityRole="alert">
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
          <Button title={busy ? 'Salvo…' : 'Salva'} onPress={() => !busy && submit()} />
        </View>
      </View>
    </FormModal>
  );
}
