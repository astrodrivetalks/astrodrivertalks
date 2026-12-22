import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { api, type ZodiacSign } from './src/api/client';

const PURPLE = '#4B2C83';
const GOLD = '#D4A23A';

export default function App() {
  const [signs, setSigns] = useState<ZodiacSign[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<ZodiacSign[]>('/master/zodiac-signs').then(setSigns).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <Text style={styles.brand}>ASTRO DRIVE TALKS</Text>
      <Text style={styles.title}>Rasi (Zodiac signs)</Text>

      {error ? (
        <Text style={styles.error}>Couldn't reach the API: {error}</Text>
      ) : !signs ? (
        <ActivityIndicator color={PURPLE} style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={signs}
          keyExtractor={(s) => s.code}
          numColumns={2}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.ta}>{item.translations.ta}</Text>
              <Text style={styles.en}>
                {item.name} · {item.westernName}
              </Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6FA', paddingHorizontal: 16, paddingTop: 48 },
  brand: { color: GOLD, fontWeight: '700', letterSpacing: 1, fontSize: 12 },
  title: { color: PURPLE, fontSize: 24, fontWeight: '700', marginTop: 4, marginBottom: 16 },
  card: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E5E3EC' },
  ta: { color: PURPLE, fontSize: 18, fontWeight: '600' },
  en: { color: '#444', fontSize: 13, marginTop: 4 },
  error: { color: '#8A5A00', backgroundColor: '#FFF7E0', padding: 12, borderRadius: 8 },
});
