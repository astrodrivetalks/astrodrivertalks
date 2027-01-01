import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { config } from '../config';
import { initials } from '../format';
import { colors } from '../theme';

/** A round photo. Without one, or if it can't be loaded, the initials are shown. */
export function Avatar({
  name,
  photo,
  size = 56,
  online,
}: {
  name: string;
  photo?: string;
  size?: number;
  online?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const round = { width: size, height: size, borderRadius: size / 2 };
  const dot = size * 0.28;
  return (
    <View style={[styles.avatar, round]}>
      <Text style={[styles.initials, { fontSize: size * 0.36 }]}>
        {initials(name)}
      </Text>
      {!!photo && failed !== photo && (
        <Image
          source={{
            uri: photo.startsWith('/') ? config.apiBaseUrl + photo : photo,
          }}
          style={[styles.photo, round]}
          onError={() => setFailed(photo)}
        />
      )}
      {online !== undefined && (
        <View
          accessible
          accessibilityLabel={online ? 'Online' : 'Offline'}
          style={[
            styles.dot,
            { width: dot, height: dot, borderRadius: dot / 2 },
            online && styles.dotOnline,
          ]}
        />
      )}
    </View>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: string;
  tone?: 'neutral' | 'primary' | 'success';
}) {
  return (
    <View style={[styles.badge, styles[tone]]}>
      <Text
        style={[styles.badgeText, tone === 'success' && styles.successText]}
      >
        {children}
      </Text>
    </View>
  );
}

export function ErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.error}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable
        onPress={onRetry}
        style={styles.retry}
        accessibilityRole="button"
      >
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    backgroundColor: colors.primary200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { color: colors.ink900, fontWeight: '600' },
  photo: { position: 'absolute', top: 0, left: 0 },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.ink400,
  },
  dotOnline: { backgroundColor: colors.success },
  badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  neutral: { backgroundColor: colors.fundo },
  primary: { backgroundColor: colors.primary100 },
  success: { backgroundColor: colors.successSoft },
  badgeText: { color: colors.ink900, fontSize: 12, fontWeight: '600' },
  successText: { color: colors.success },
  error: {
    backgroundColor: colors.dangerSoft,
    padding: 14,
    borderRadius: 16,
    gap: 12,
  },
  errorText: { color: colors.danger, fontSize: 14 },
  retry: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary500,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryText: { color: colors.ink900, fontWeight: '700' },
});
