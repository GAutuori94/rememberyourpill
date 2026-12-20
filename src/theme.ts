import { useMemo } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

export type Palette = {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  danger: string;
  onDanger: string;
  warnBg: string;
  warnText: string;
  alarmBg: string;
  alarmText: string;
};

// Contrasti verificati ≥ 4.5:1 per testo/sfondo (WCAG AA).
export const lightPalette: Palette = {
  bg: '#F2F7F5',
  surface: '#FFFFFF',
  text: '#1D2B28',
  muted: '#566663',
  border: '#D3E1DD',
  primary: '#24756A',
  onPrimary: '#FFFFFF',
  primarySoft: '#DDF0EC',
  danger: '#B3261E',
  onDanger: '#FFFFFF',
  warnBg: '#FFF3D1',
  warnText: '#5C4400',
  alarmBg: '#FDE7E4',
  alarmText: '#7A1B14',
};

export const darkPalette: Palette = {
  bg: '#0E1614',
  surface: '#17231F',
  text: '#E5EFEC',
  muted: '#A3B5B1',
  border: '#2B3D38',
  primary: '#5CC4B5',
  onPrimary: '#06201C',
  primarySoft: '#1F3A35',
  danger: '#F2877F',
  onDanger: '#2B0704',
  warnBg: '#3A2F0B',
  warnText: '#FBE6A6',
  alarmBg: '#3F1B17',
  alarmText: '#FFD6D1',
};

export const radius = { card: 20, control: 14, chip: 22 };

export function createStyles(c: Palette) {
  return StyleSheet.create({
    btn: { minHeight: 48, paddingHorizontal: 18, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
    primary: { backgroundColor: c.primary },
    secondary: { borderWidth: 1.5, borderColor: c.primary, backgroundColor: 'transparent' },
    danger: { backgroundColor: c.danger },
    btnText: { color: c.onPrimary, fontSize: 16, fontWeight: '600' },
    modal: { padding: 20, paddingBottom: 32, gap: 12 },
    h1: { fontSize: 24, fontWeight: '700', color: c.text },
    label: { fontSize: 14, fontWeight: '600', color: c.muted, marginTop: 6 },
    input: {
      minHeight: 50,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      borderRadius: radius.control,
      paddingHorizontal: 14,
      justifyContent: 'center',
    },
    inputText: { fontSize: 16, color: c.text },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: radius.chip,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      justifyContent: 'center',
    },
    chipOn: { backgroundColor: c.primary, borderColor: c.primary },
    card: {
      backgroundColor: c.surface,
      borderRadius: radius.card,
      padding: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.border,
      gap: 4,
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 2,
    },
    error: { color: c.danger, fontSize: 14 },
  });
}

export type Styles = ReturnType<typeof createStyles>;

export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return useMemo(() => {
    const c = isDark ? darkPalette : lightPalette;
    return { c, s: createStyles(c), isDark };
  }, [isDark]);
}
