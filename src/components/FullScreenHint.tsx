import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { getFlag, setFlag } from '../services/storage';
import { needsFullScreenPermission } from '../services/runtime';
import { notify } from './dialog';
import { Button } from './ui';
import { useTheme } from '../theme';

const FLAG = 'fullScreenHintDone';
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Promemoria una tantum: su Android 14+ l'allarme a schermo intero va abilitato dall'utente. */
export function FullScreenHint() {
  const { c } = useTheme();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!needsFullScreenPermission()) return;
    getFlag(FLAG)
      .then((done) => setVisible(!done))
      .catch((e) => notify('Errore', errMsg(e)));
  }, []);

  if (!visible) return null;
  return (
    <View style={{ backgroundColor: c.warnBg, borderRadius: 16, padding: 12, gap: 8 }}>
      <Text style={{ color: c.warnText }}>
        Per far comparire l'allarme a schermo intero quando il telefono è bloccato, apri le impostazioni dell'app e abilita
        "Notifiche a schermo intero" (Notifiche → Altre impostazioni, o Permessi speciali).
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button title="Apri impostazioni" variant="secondary" onPress={() => Linking.openSettings().catch((e) => notify('Errore', errMsg(e)))} />
        <Button
          title="Fatto"
          variant="secondary"
          onPress={() =>
            setFlag(FLAG)
              .then(() => setVisible(false))
              .catch((e) => notify('Errore', errMsg(e)))
          }
        />
      </View>
    </View>
  );
}
