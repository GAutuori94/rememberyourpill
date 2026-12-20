import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import type { Medicine } from '../domain/types';
import { findActiveAlarms, setTaken } from '../services/alarm';
import { dismissPresentedFor } from '../services/notifications';
import { startRingtoneLoop, stopRingtoneLoop } from '../services/sound';
import { notify } from './dialog';
import { Button } from './ui';
import { useTheme } from '../theme';

const POLL_MS = 5000;
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Mostra i farmaci "in allarme" e fa suonare la suoneria in loop finché non si segna il farmaco come assunta. */
export function AlarmBanner() {
  const { c } = useTheme();
  const [active, setActive] = useState<Medicine[]>([]);
  // Farmaci per cui "Assunta" è in corso: il polling non deve riproporli prima che l'interruzione sia salvata.
  const stopping = useRef(new Set<string>());
  // Con l'allarme già in primo piano la notifica sarebbe un secondo audio in loop: la si toglie una volta sola.
  const shown = useRef(new Set<string>());
  const refresh = useCallback(() => {
    findActiveAlarms()
      .then((list) => setActive(list.filter((m) => !stopping.current.has(m.id))))
      .catch((e) => notify('Errore', errMsg(e)));
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearInterval(timer);
      sub.remove();
      stopRingtoneLoop();
    };
  }, [refresh]);

  useEffect(() => {
    const ids = new Set(active.map((m) => m.id));
    shown.current.forEach((id) => ids.has(id) || shown.current.delete(id));
    for (const id of ids) {
      if (shown.current.has(id)) continue;
      shown.current.add(id);
      dismissPresentedFor(id).catch((e) => notify('Errore', errMsg(e)));
    }
  }, [active]);

  const ringtone = active[0]?.ringtone;
  useEffect(() => {
    if (!ringtone) return stopRingtoneLoop();
    try {
      startRingtoneLoop(ringtone);
    } catch (e) {
      notify('Suoneria non disponibile', errMsg(e));
    }
    return stopRingtoneLoop;
  }, [ringtone]);

  if (active.length === 0) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ backgroundColor: c.alarmBg, padding: 14, gap: 8 }}>
      {active.map((m) => (
        <View key={m.id} style={{ gap: 6 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: c.alarmText }}>
            È ora di {m.name} ({m.time}){m.dosage ? ` – ${m.dosage}` : ''}
          </Text>
          <View style={{ alignSelf: 'flex-start' }}>
            <Button
              title="Assunta"
              label={`Segna ${m.name} come assunta`}
              variant="primary"
              onPress={() => {
                // Suono e banner si fermano subito; la pulizia delle notifiche richiede più chiamate native.
                stopping.current.add(m.id);
                setActive((prev) => prev.filter((x) => x.id !== m.id));
                setTaken(m, true)
                  .catch((e) => notify('Errore', errMsg(e)))
                  .finally(() => {
                    stopping.current.delete(m.id);
                    refresh();
                  });
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
