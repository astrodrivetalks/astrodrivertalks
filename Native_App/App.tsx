import { useEffect, useState } from 'react';
import {
  BackHandler,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AstrologerScreen } from './src/screens/AstrologerScreen';
import { AstrologersScreen } from './src/screens/AstrologersScreen';
import { RasiScreen } from './src/screens/RasiScreen';
import { colors } from './src/theme';

const TABS = [
  { key: 'rasi', label: 'Rasi palan' },
  { key: 'astrologers', label: 'Astrologers' },
] as const;

export default function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('rasi');
  const [slug, setSlug] = useState<string | null>(null);

  // Android's back button leaves the profile instead of the app.
  useEffect(() => {
    if (!slug) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSlug(null);
      return true;
    });
    return () => sub.remove();
  }, [slug]);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <View style={styles.app}>
        {tab === 'rasi' ? (
          <RasiScreen />
        ) : (
          <>
            {/* Kept while a profile is open, so the search and scroll position stay. */}
            <View style={slug ? styles.hidden : styles.app}>
              <AstrologersScreen onOpen={setSlug} />
            </View>
            {!!slug && (
              <AstrologerScreen slug={slug} onBack={() => setSlug(null)} />
            )}
          </>
        )}
      </View>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.tabs}>
        {TABS.map(t => (
          <Pressable
            key={t.key}
            onPress={() => {
              setTab(t.key);
              setSlug(null);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.key }}
            style={styles.tab}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabActive]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  hidden: { display: 'none' },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { color: colors.ink600, fontSize: 14, fontWeight: '600' },
  tabActive: { color: colors.ink900, fontWeight: '800' },
});
