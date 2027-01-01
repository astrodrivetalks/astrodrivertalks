import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, type PublicAstrologer, type Review } from '../api/client';
import { Avatar, Badge, ErrorBox } from '../components/ui';
import { config } from '../config';
import {
  bookableModes,
  bookLabel,
  FREE_CHATS,
  hasFreeChat,
  humanize,
  languageNames,
  MODE_LABEL,
  rateUnit,
  shownRate,
} from '../format';
import { colors } from '../theme';

interface Detail {
  astrologer: PublicAstrologer;
  reviews: Review[];
}

export function AstrologerScreen({
  slug,
  onBack,
}: {
  slug: string;
  onBack: () => void;
}) {
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<Detail>(`/public/astrologers/${encodeURIComponent(slug)}`, {
      screen: 'AstrologerScreen',
    })
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [slug]);
  useEffect(load, [load]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        style={styles.back}
      >
        <Text style={styles.backText}>‹ All astrologers</Text>
      </Pressable>
      {error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : !data ? (
        <ActivityIndicator color={colors.ink900} />
      ) : (
        <Profile a={data.astrologer} reviews={data.reviews} />
      )}
    </SafeAreaView>
  );
}

function Profile({ a, reviews }: { a: PublicAstrologer; reviews: Review[] }) {
  const [failed, setFailed] = useState(false);
  const modes = bookableModes(a);
  const book = () => {
    setFailed(false);
    Linking.openURL(
      `${config.webBaseUrl}/astrologers/${encodeURIComponent(a.slug)}`,
    ).catch(() => setFailed(true));
  };
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Avatar
          name={a.displayName}
          photo={a.photoUrl}
          size={88}
          online={a.isOnline}
        />
        <View style={styles.wrap}>
          <Text style={styles.name}>{a.displayName}</Text>
          {a.isAi && <Badge>AI astrologer</Badge>}
          <Badge tone={a.isOnline ? 'success' : 'neutral'}>
            {a.isOnline ? 'Online' : 'Offline'}
          </Badge>
        </View>
        {!!a.headline && <Text style={styles.muted}>{a.headline}</Text>}
        <Text style={styles.body}>
          ★ {a.rating.toFixed(1)} ({a.reviewCount} reviews) ·{' '}
          {a.isAi ? 'AI, not a person' : `${a.experienceYears} years`} ·{' '}
          {a.consultationCount} sessions
        </Text>
        <Text style={styles.body}>Speaks {languageNames(a.languages)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Book a session</Text>
        {modes.length > 0 && (
          <View style={styles.modes}>
            {modes.map(m => (
              <View key={m} style={styles.mode}>
                <Text style={styles.tiny}>{MODE_LABEL[m]}</Text>
                <Text style={styles.price}>{shownRate(a, a.rates[m])}</Text>
                <Text style={styles.tiny}>per {rateUnit(a)}</Text>
              </View>
            ))}
          </View>
        )}
        {hasFreeChat(a) && (
          <Text style={styles.offer}>
            New customers: {FREE_CHATS} free chats. No payment needed.
          </Text>
        )}
        {a.isAi && (
          <Text style={styles.notice}>
            {a.displayName} is an AI, not a person, and can make mistakes. Your
            messages, your question and the birth details you share are sent to
            our AI provider, Anthropic, to write the replies.
          </Text>
        )}
        <Pressable
          onPress={book}
          accessibilityRole="link"
          style={[styles.button, a.isOnline && styles.buttonOnline]}
        >
          <Text style={styles.buttonText}>{bookLabel(a.isOnline)}</Text>
        </Pressable>
        <Text style={styles.tiny}>Opens our website to sign in and book.</Text>
        {failed && (
          <Text style={styles.danger}>The website could not be opened.</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>About</Text>
        <Text style={styles.body}>{a.bio || a.headline}</Text>
        <View style={styles.wrap}>
          {a.specializations.map(s => (
            <Badge key={s} tone="primary">
              {humanize(s)}
            </Badge>
          ))}
        </View>
        {!!a.city && <Text style={styles.muted}>{a.city}</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Reviews</Text>
        {!reviews.length && <Text style={styles.muted}>No reviews yet.</Text>}
        {reviews.map(r => (
          <View key={r._id} style={styles.review}>
            <Text style={styles.reviewer}>
              {r.customerName ?? 'Customer'} · ★ {r.rating}
            </Text>
            {!!r.comment && <Text style={styles.body}>{r.comment}</Text>}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.fundo, paddingHorizontal: 16 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { color: colors.ink800, fontSize: 15, fontWeight: '600' },
  content: { gap: 14, paddingBottom: 24 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 12,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  name: { color: colors.ink900, fontSize: 24, fontWeight: '800' },
  heading: { color: colors.ink900, fontSize: 18, fontWeight: '700' },
  body: { color: colors.ink800, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.ink600, fontSize: 15 },
  tiny: { color: colors.ink600, fontSize: 12, textAlign: 'center' },
  modes: { flexDirection: 'row', gap: 8 },
  mode: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 12,
    gap: 2,
  },
  price: {
    color: colors.ink900,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  offer: {
    color: colors.ink900,
    fontWeight: '600',
    backgroundColor: colors.primary100,
    borderRadius: 16,
    padding: 14,
    overflow: 'hidden',
  },
  notice: {
    color: colors.ink800,
    fontSize: 14,
    lineHeight: 20,
    backgroundColor: colors.fundo,
    borderRadius: 16,
    padding: 14,
    overflow: 'hidden',
  },
  button: {
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOnline: {
    backgroundColor: colors.primary500,
    borderColor: colors.primary500,
  },
  buttonText: { color: colors.ink900, fontSize: 15, fontWeight: '700' },
  danger: { color: colors.danger, fontSize: 14 },
  review: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
    gap: 4,
  },
  reviewer: { color: colors.ink900, fontWeight: '600' },
});
