import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { api, type ZodiacSign } from './src/api/client';
import { colors } from './src/theme';

const GLYPH: Record<string, string> = {
  MESHA: '♈',
  VRISHABHA: '♉',
  MITHUNA: '♊',
  KARKA: '♋',
  SIMHA: '♌',
  KANYA: '♍',
  TULA: '♎',
  VRISCHIKA: '♏',
  DHANUS: '♐',
  MAKARA: '♑',
  KUMBHA: '♒',
  MEENA: '♓',
};

function RasiScreen() {
  const [signs, setSigns] = useState<ZodiacSign[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    setSigns(null);
    api<ZodiacSign[]>('/master/zodiac-signs', { screen: 'RasiScreen' })
      .then(setSigns)
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <View style={styles.logo}>
          <Text style={styles.logoGlyph}>✦</Text>
        </View>
        <Text style={styles.brand}>Astro Drive Talks</Text>
      </View>
      <Text style={styles.title}>Rasi palan</Text>
      <Text style={styles.subtitle}>Choose your moon sign</Text>

      {error ? (
        <View style={styles.error}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={load}
            style={styles.button}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : !signs ? (
        <ActivityIndicator color={colors.ink900} style={styles.loader} />
      ) : (
        <FlatList
          data={signs}
          keyExtractor={s => s.code}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${item.westernName}`}
            >
              <View style={styles.glyphBox}>
                <Text style={styles.glyph}>{GLYPH[item.code] ?? '✦'}</Text>
              </View>
              <Text style={styles.ta}>{item.translations.ta}</Text>
              <Text style={styles.en}>
                {item.name} · {item.westernName}
              </Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <RasiScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.fundo, paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
  },
  logo: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.primary500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlyph: { color: colors.ink900, fontSize: 16 },
  brand: { color: colors.ink900, fontWeight: '700', fontSize: 16 },
  title: {
    color: colors.ink900,
    fontSize: 28,
    fontWeight: '800',
    marginTop: 20,
  },
  subtitle: {
    color: colors.ink600,
    fontSize: 14,
    marginTop: 2,
    marginBottom: 16,
  },
  loader: { marginTop: 32 },
  list: { gap: 12, paddingBottom: 32 },
  row: { gap: 12 },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardPressed: {
    borderColor: colors.ink900,
    backgroundColor: colors.primary50,
  },
  glyphBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  glyph: { fontSize: 20, color: colors.ink900 },
  ta: { color: colors.ink900, fontSize: 17, fontWeight: '700' },
  en: { color: colors.ink600, fontSize: 13, marginTop: 2 },
  error: {
    backgroundColor: colors.dangerSoft,
    padding: 14,
    borderRadius: 16,
    gap: 12,
  },
  errorText: { color: colors.danger, fontSize: 14 },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary500,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  buttonText: { color: colors.ink900, fontWeight: '700' },
});
