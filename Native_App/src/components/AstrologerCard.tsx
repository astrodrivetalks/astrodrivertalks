import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PublicAstrologer } from '../api/client';
import {
  bookableModes,
  bookLabel,
  hasFreeChat,
  humanize,
  languageNames,
  MODE_LABEL,
  rateUnit,
  shownRate,
} from '../format';
import { colors } from '../theme';
import { Avatar, Badge } from './ui';

export function AstrologerCard({
  a,
  onPress,
}: {
  a: PublicAstrologer;
  onPress: () => void;
}) {
  const modes = bookableModes(a);
  const from = modes.length ? Math.min(...modes.map(m => a.rates[m])) : 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${a.displayName}, ${
        a.isOnline ? 'online' : 'offline'
      }. ${bookLabel(a.isOnline)}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <Avatar name={a.displayName} photo={a.photoUrl} online={a.isOnline} />
        <View style={styles.grow}>
          <View style={styles.wrap}>
            <Text style={styles.name}>{a.displayName}</Text>
            {a.isAi && <Badge>AI</Badge>}
            {hasFreeChat(a) && <Badge tone="success">Free chat</Badge>}
            {a.featured && <Badge tone="primary">Top</Badge>}
          </View>
          {!!a.headline && (
            <Text style={styles.small} numberOfLines={2}>
              {a.headline}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.wrap}>
        {a.specializations.slice(0, 3).map(s => (
          <Badge key={s}>{humanize(s)}</Badge>
        ))}
      </View>
      <View style={styles.facts}>
        <Fact label="Rating" value={`★ ${a.rating.toFixed(1)}`} />
        {a.isAi ? (
          <Fact label="Type" value="AI" />
        ) : (
          <Fact label="Experience" value={`${a.experienceYears} yrs`} />
        )}
        <Fact label="Speaks" value={languageNames(a.languages)} />
      </View>
      <View style={styles.priceRow}>
        <Text style={styles.small}>
          {from > 0 ? (
            <>
              From <Text style={styles.price}>{shownRate(a, from)}</Text>/
              {rateUnit(a)}
            </>
          ) : (
            'Pricing on request'
          )}
        </Text>
        <Text style={styles.small}>
          {modes.map(m => MODE_LABEL[m]).join(' · ')}
        </Text>
      </View>
      <View style={[styles.button, a.isOnline && styles.buttonOnline]}>
        <Text style={styles.buttonText}>{bookLabel(a.isOnline)}</Text>
      </View>
    </Pressable>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.grow}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 14,
  },
  pressed: { borderColor: colors.ink900 },
  top: { flexDirection: 'row', gap: 14 },
  grow: { flex: 1 },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  name: { color: colors.ink900, fontSize: 16, fontWeight: '700' },
  small: { color: colors.ink600, fontSize: 14 },
  facts: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 14,
  },
  label: { color: colors.ink600, fontSize: 12 },
  value: {
    color: colors.ink900,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: { color: colors.ink900, fontSize: 16, fontWeight: '700' },
  button: {
    minHeight: 44,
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
  buttonText: { color: colors.ink900, fontSize: 14, fontWeight: '700' },
});
