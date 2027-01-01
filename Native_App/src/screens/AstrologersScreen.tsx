import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, type Paged, type PublicAstrologer } from '../api/client';
import { AstrologerCard } from '../components/AstrologerCard';
import { ErrorBox } from '../components/ui';
import { colors } from '../theme';

export function AstrologersScreen({
  onOpen,
}: {
  onOpen: (slug: string) => void;
}) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [online, setOnline] = useState(false);
  const [data, setData] = useState<Paged<PublicAstrologer> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0); // an older, slower answer must not replace a newer one

  const ignorePending = useCallback(() => {
    latest.current++;
  }, []);
  const load = useCallback(
    (page = 1) => {
      const id = ++latest.current;
      const query = [
        `page=${page}`,
        ...(q ? [`q=${encodeURIComponent(q)}`] : []),
        ...(online ? ['online=true'] : []),
      ].join('&');
      setBusy(true);
      setError(null);
      api<Paged<PublicAstrologer>>(`/public/astrologers?${query}`, {
        screen: 'AstrologersScreen',
      })
        .then(next => {
          if (id !== latest.current) return;
          setData(prev => {
            if (page === 1 || !prev) return next;
            // Someone going online moves the order, so a next page can repeat a person.
            const seen = new Set(prev.items.map(a => a._id));
            return {
              ...next,
              items: [
                ...prev.items,
                ...next.items.filter(a => !seen.has(a._id)),
              ],
            };
          });
        })
        .catch((e: Error) => {
          if (id === latest.current) setError(e.message);
        })
        .finally(() => {
          if (id === latest.current) setBusy(false);
        });
    },
    [q, online],
  );

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => {
    load();
    // Who is online changes while the app is in the background.
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') load();
    });
    return () => {
      ignorePending();
      sub.remove();
    };
  }, [load, ignorePending]);

  const more = !!data && data.page * data.limit < data.total;
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Text style={styles.title}>Find your astrologer</Text>
      <View style={styles.filters}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Name, speciality, city…"
          placeholderTextColor={colors.ink600}
          accessibilityLabel="Search"
          autoCorrect={false}
          maxLength={60}
          returnKeyType="search"
          style={styles.input}
        />
        <Pressable
          onPress={() => setOnline(v => !v)}
          accessibilityRole="switch"
          accessibilityState={{ checked: online }}
          style={[styles.toggle, online && styles.toggleOn]}
        >
          <Text style={styles.toggleText}>Online now</Text>
        </Pressable>
      </View>
      {!!error && <ErrorBox message={error} onRetry={() => load()} />}
      {!data ? (
        !error && <ActivityIndicator color={colors.ink900} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={a => a._id}
          renderItem={({ item }) => (
            <AstrologerCard a={item} onPress={() => onOpen(item.slug)} />
          )}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          refreshing={busy}
          onRefresh={() => load()}
          onEndReached={() => {
            if (more && !busy && !error) load(data.page + 1);
          }}
          ListHeaderComponent={
            <Text style={styles.count}>
              {data.total} {data.total === 1 ? 'astrologer' : 'astrologers'}
            </Text>
          }
          ListEmptyComponent={
            <Text style={styles.count}>
              No astrologers match. Try another search or turn off Online now.
            </Text>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.fundo,
    paddingHorizontal: 16,
    gap: 14,
  },
  title: {
    color: colors.ink900,
    fontSize: 28,
    fontWeight: '800',
    marginTop: 16,
  },
  filters: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    color: colors.ink900,
  },
  toggle: {
    height: 44,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  toggleOn: {
    borderColor: colors.ink900,
    backgroundColor: colors.primary100,
  },
  toggleText: { color: colors.ink900, fontWeight: '600' },
  list: { gap: 14, paddingBottom: 24 },
  count: { color: colors.ink600, fontSize: 14 },
});
