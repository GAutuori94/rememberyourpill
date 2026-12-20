import { Linking, Text, View } from 'react-native';
import { PRIVACY_POLICY_URL } from '../config';
import { PRIVACY_SECTIONS, PRIVACY_TITLE, PRIVACY_UPDATED, parseInline } from '../privacyContent';
import { useTheme } from '../theme';
import { notify } from './dialog';
import { Button, FormModal } from './ui';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

function Rich({ text, color }: { text: string; color: string }) {
  return (
    <Text style={{ color, fontSize: 15, lineHeight: 22 }}>
      {parseInline(text).map((c, i) => (
        <Text key={i} style={[c.bold && { fontWeight: '700' }, c.code && { fontFamily: 'monospace' }]}>
          {c.text}
        </Text>
      ))}
    </Text>
  );
}

/** Informativa sulla privacy leggibile anche offline: stesso contenuto della pagina web per Play Console. */
export function PrivacyModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  return (
    <FormModal visible={visible} title={PRIVACY_TITLE} onClose={onClose}>
      <Text style={{ color: c.muted }}>Ultimo aggiornamento: {PRIVACY_UPDATED}</Text>
      {PRIVACY_SECTIONS.map((s) => (
        <View key={s.title} style={{ gap: 6, marginTop: 8 }}>
          <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>
            {s.title}
          </Text>
          {s.paragraphs?.map((p) => <Rich key={p} text={p} color={c.text} />)}
          {s.bullets?.map((b) => (
            <View key={b} style={{ flexDirection: 'row', gap: 8 }}>
              <Text style={{ color: c.text }}>•</Text>
              <View style={{ flex: 1 }}>
                <Rich text={b} color={c.text} />
              </View>
            </View>
          ))}
          {s.after?.map((p) => <Rich key={p} text={p} color={c.text} />)}
        </View>
      ))}
      <View style={{ gap: 8, marginTop: 16 }}>
        <Button
          title="Apri la versione online"
          variant="secondary"
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch((e) => notify('Impossibile aprire il link', errMsg(e)))}
        />
        <Button title="Chiudi" onPress={onClose} />
      </View>
    </FormModal>
  );
}
