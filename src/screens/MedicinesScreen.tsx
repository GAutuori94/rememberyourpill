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
  silenceFollowUps,
  requestExactAlarms,
  setupNotifications,
  type NotificationDiagnostics,
} from '../services/notifications';
import { armAlarm, armFollowUps, loadTaken, setTaken } from '../services/alarm';
import { loadCatalog } from '../services/catalog';
import { previewRingtone } from '../services/sound';
import { confirmAction, notify } from '../components/dialog';
import { Button, FormModal, TimeField } from '../components/ui';
import { FullScreenHint } from '../components/FullScreenHint';
import { PrivacyModal } from '../components/PrivacyModal';
import { isLowStock, stockMessage } from '../domain/stock';
import { useTheme } from '../theme';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function MedicinesScreen() {
  const { c, s } = useTheme();
  const [list, setList] = useState<Medicine[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogWarning, setCatalogWarning] = useState<string>();
  const [diag, setDiag] = useState<NotificationDiagnostics | null>(null);
  const refreshDiag = () => getNotificationDiagnostics().then(setDiag).catch((e) => notify('Errore', errMsg(e)));
  const [taken, setTakenState] = useState<Record<string, boolean>>({});
  const refreshTaken = (meds: Medicine[]) =>
    loadTaken(meds)
      .then(setTakenState)
      .catch((e) => notify('Errore', errMsg(e)));
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [editor, setEditor] = useState<{ mode: 'new' | 'edit' | 'copy'; source?: Medicine } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const meds = await loadMedicines();
        setList(meds);
        await refreshTaken(meds);
        await setupNotifications();
        await refreshDiag();
      } catch (e) {
        notify('Errore', errMsg(e));
      }
      try {
        const state = await loadCatalog();
        setCatalog(state.catalog);
        setCatalogWarning(state.refreshError);
      } catch (e) {
        notify('Elenco farmaci non disponibile', errMsg(e));
      }
    })();
  }, []);

  // Il banner dell'allarme può segnare "assunta" mentre questa schermata è aperta: si riallinea periodicamente.
  useEffect(() => {
    let warned = false; // un solo avviso, non uno ogni 5 secondi
    const timer = setInterval(() => {
      loadMedicines()
        .then((meds) => {
          setList(meds); // la scorta può cambiare da banner o notifica
          return refreshTaken(meds);
        })
        .catch((e) => {
          if (!warned) notify('Errore', errMsg(e));
          warned = true;
        });
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  /**
   * Pianifica prima le nuove notifiche, salva, e solo dopo annulla le vecchie: un errore non lascia il farmaco senza promemoria.
   * Parte sempre dai dati salvati (non dallo stato della schermata): "assunta" può averne aggiornato le ripetizioni.
   */
  const save = async (draft: Omit<Medicine, 'id' | 'notificationIds' | 'followUpIds'>, replacing?: Medicine) => {
    const current = await loadMedicines();
    const old = replacing ? current.find((x) => x.id === replacing.id) : undefined;
    const med: Medicine = {
      ...draft,
      // Se la scorta non è stata toccata nel form vale quella salvata (può essere scesa nel frattempo).
      stock: old && draft.stock === replacing?.stock ? old.stock : draft.stock,
      createdAt: replacing ? old?.createdAt : new Date().toISOString(),
      id: replacing?.id ?? newId(),
      notificationIds: [],
      followUpIds: [],
    };
    med.notificationIds = await armAlarm(med);
    try {
      med.followUpIds = await armFollowUps(med);
    } catch (e) {
      await cancelNotifications(med.notificationIds);
      throw e;
    }
    const others = replacing ? current.filter((x) => x.id !== replacing.id) : current;
    const next = [...others, med].sort((a, b) => a.time.localeCompare(b.time));
    try {
      await saveMedicines(next);
    } catch (e) {
      await cancelNotifications([...med.notificationIds, ...med.followUpIds]); // niente notifiche orfane se il salvataggio fallisce
      throw e;
    }
    if (old) await cancelNotifications([...old.notificationIds, ...old.followUpIds]);
    setList(next);
    refreshDiag();
    refreshTaken(next);
  };

  const remove = (m: Medicine) =>
    confirmAction('Elimina farmaco', `Eliminare ${m.name} e il relativo promemoria?`, async () => {
      try {
        const current = await loadMedicines();
        const target = current.find((x) => x.id === m.id) ?? m;
        await silenceFollowUps(target.id);
        await cancelNotifications([...target.notificationIds, ...target.followUpIds]);
        const next = current.filter((x) => x.id !== m.id);
        await saveMedicines(next);
        setList(next);
        refreshDiag();
      } catch (e) {
        notify('Errore', errMsg(e));
      }
    });

  const toggleTaken = (m: Medicine) => {
    const value = !taken[m.id];
    setTakenState((prev) => ({ ...prev, [m.id]: value })); // risposta immediata; la pulizia delle notifiche richiede più chiamate native
    setTaken(m, value)
      .catch((e) => notify('Errore', errMsg(e)))
      .finally(() =>
        loadMedicines().then((meds) => {
          setList(meds);
          return refreshTaken(meds);
        }),
      );
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      {catalogWarning && (
        <Text style={s.error} accessibilityRole="alert">
          Catalogo non aggiornato ({catalogWarning}). Uso l’ultima versione disponibile.
        </Text>
      )}
      <FullScreenHint />
      {diag?.exactAlarms === false && (
        <View style={{ gap: 8 }}>
          <Text style={s.error} accessibilityRole="alert">
            Orari esatti non consentiti: i promemoria possono arrivare in ritardo.
          </Text>
          <View style={{ alignSelf: 'flex-start' }}>
            <Button
              title="Consenti orari esatti"
              onPress={() =>
                requestExactAlarms()
                  .then(refreshDiag)
                  .catch((e) => notify('Errore', errMsg(e)))
              }
            />
          </View>
        </View>
      )}
      <FlatList
        data={list}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ gap: 10 }}
        ListFooterComponent={
          <View style={{ marginTop: 8, gap: 4 }}>
            <Text style={{ color: c.muted, fontSize: 12 }} accessibilityLabel="Avvertenza medica">
              Promemoria, non un dispositivo medico: non sostituisce il parere del medico. Elenco farmaci: AIFA (dati aperti, CC BY 4.0).
            </Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Apri l’informativa sulla privacy"
              onPress={() => setPrivacyOpen(true)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text style={{ color: c.primary, fontSize: 14, textDecorationLine: 'underline' }}>Informativa sulla privacy</Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={<Text style={{ color: c.muted }}>Nessun farmaco. Aggiungine uno per attivare i promemoria.</Text>}
        renderItem={({ item }) => (
          <View style={s.card}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: c.text }}>
              {item.time} · {item.name}
            </Text>
            <Text style={{ color: c.muted }}>
              {[item.dosage, RINGTONES.find((r) => r.id === item.ringtone)?.label].filter(Boolean).join(' · ')}
            </Text>
            {item.stock !== undefined && (
              <Text style={isLowStock(item) ? s.error : { color: c.muted }}>
                {isLowStock(item) ? stockMessage(item.stock, item.perDose) : `Scorta: ${item.stock}`}
              </Text>
            )}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !!taken[item.id] }}
              accessibilityLabel={`Assunta: ${item.name}`}
              onPress={() => toggleTaken(item)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, marginTop: 4 }}
            >
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  borderWidth: 2,
                  borderColor: c.primary,
                  backgroundColor: taken[item.id] ? c.primary : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {taken[item.id] && <Text style={{ color: c.onPrimary, fontWeight: '700' }}>✓</Text>}
              </View>
              <Text style={{ color: c.text, fontSize: 16 }}>Assunta</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              <Button title="Modifica" label={`Modifica ${item.name}`} variant="secondary" onPress={() => setEditor({ mode: 'edit', source: item })} />
              <Button title="Duplica" label={`Duplica ${item.name}`} variant="secondary" onPress={() => setEditor({ mode: 'copy', source: item })} />
              <Button title="Elimina" label={`Elimina ${item.name}`} variant="secondary" onPress={() => remove(item)} />
            </View>
          </View>
        )}
      />
      <PrivacyModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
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

/** Vuoto = non indicato; testo non numerico diventa NaN e viene rifiutato dalla validazione. */
const parseQuantity = (t: string) => (t.trim() === '' ? undefined : Number(t.trim().replace(',', '.')));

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
  onSave: (d: Omit<Medicine, 'id' | 'notificationIds' | 'followUpIds'>) => Promise<void>;
}) {
  const { c, s } = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [picked, setPicked] = useState<{ n: string; p: string } | null>(
    initial?.source === 'aifa' ? { n: initial.name, p: initial.activeIngredient ?? '' } : null,
  );
  const [dosage, setDosage] = useState(initial?.dosage ?? '');
  const [time, setTime] = useState(initial?.time ?? '08:00');
  const [ringtone, setRingtone] = useState<RingtoneId>(initial?.ringtone ?? DEFAULT_RINGTONE);
  // La copia non eredita la scorta: la stessa confezione verrebbe contata due volte.
  const [stock, setStock] = useState(mode === 'edit' ? String(initial?.stock ?? '') : '');
  const [perDose, setPerDose] = useState(String(initial?.perDose ?? ''));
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
      stock: parseQuantity(stock),
      perDose: parseQuantity(perDose),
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
      <Text style={s.label}>Nome (cerca nel catalogo AIFA o scrivilo a mano)</Text>
      <TextInput
        accessibilityLabel="Nome farmaco"
        placeholder="es. Paracetamolo"
        style={[s.input, s.inputText]}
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
          style={[s.input, { paddingVertical: 6 }]}
          onPress={() => {
            setName(titleCase(r.n));
            setPicked({ n: r.n, p: r.p });
          }}
        >
          <Text style={s.inputText}>{titleCase(r.n)}</Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>{[titleCase(r.p), r.f].filter(Boolean).join(' · ')}</Text>
        </Pressable>
      ))}
      {name.trim().length >= 2 && !picked && results.length === 0 && (
        <Text style={{ color: c.muted }}>Nessun risultato: verrà salvato come farmaco inserito manualmente.</Text>
      )}
      {picked && <Text style={{ color: c.muted }}>Principio attivo: {titleCase(picked.p)}</Text>}

      <Text style={s.label}>Dosaggio (facoltativo)</Text>
      <TextInput
        accessibilityLabel="Dosaggio"
        style={[s.input, s.inputText]}
        value={dosage}
        onChangeText={setDosage}
        maxLength={80}
        placeholder="es. 1 compressa da 500 mg"
      />

      <Text style={s.label}>Compresse rimaste (facoltativo)</Text>
      <TextInput
        accessibilityLabel="Compresse rimaste"
        style={[s.input, s.inputText]}
        value={stock}
        onChangeText={setStock}
        keyboardType="decimal-pad"
        maxLength={7}
        placeholder="es. 30"
      />
      <Text style={s.label}>Compresse per dose</Text>
      <TextInput
        accessibilityLabel="Compresse per dose"
        style={[s.input, s.inputText]}
        value={perDose}
        onChangeText={setPerDose}
        keyboardType="decimal-pad"
        maxLength={5}
        placeholder="1"
      />

      <Text style={s.label}>Orario</Text>
      <TimeField value={time} onChange={setTime} />

      <Text style={s.label}>Suoneria (tocca per ascoltare)</Text>
      <View style={s.row}>
        {RINGTONES.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: ringtone === r.id }}
            style={[s.chip, ringtone === r.id && s.chipOn]}
            onPress={() => {
              setRingtone(r.id);
              try {
                previewRingtone(r.id);
              } catch (e) {
                setErrors([`Anteprima non disponibile: ${errMsg(e)}`]);
              }
            }}
          >
            <Text style={{ color: ringtone === r.id ? c.onPrimary : c.text }}>{r.label}</Text>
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
          <Button title={busy ? 'Salvo…' : 'Salva'} onPress={() => !busy && submit()} />
        </View>
      </View>
    </FormModal>
  );
}
