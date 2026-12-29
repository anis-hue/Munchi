// My claims: the student's claims, split into three views.
//   Live      -> still valid at the counter; tap to show the QR code again
//   Redeemed  -> verified by the counter
//   Past      -> cancelled or expired
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router'; // Expo Router's own copy: the @react-navigation one finds no navigator here
import Screen from '../../components/Screen';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import { apiRequest } from '../../lib/api';
import { colors, spacing } from '../../theme';

const VIEWS = [
  { value: 'live', label: 'Live' },
  { value: 'redeemed', label: 'Redeemed' },
  { value: 'past', label: 'Expired deals' },
];

const EMPTY_TEXT = {
  live: 'Open a deal and slide "Claim in store" to get a QR code for the counter.',
  redeemed: 'Claims the counter has verified will show here.',
  past: 'Expired and cancelled claims will show here.',
};

const PAST_LABEL = { cancelled: 'Cancelled', expired: 'Expired', reserved: 'Expired' };

function formatTime(value) {
  return value ? new Date(value).toLocaleString() : '-';
}

export default function MyClaimsScreen({ navigation }) {
  const [view, setView] = useState('live');
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadClaims = useCallback(async () => {
    try {
      const data = await apiRequest(`/redemptions/claims/mine?view=${view}`);
      setClaims(data.claims || []);
      setError(null);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [view]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadClaims();
    }, [loadClaims])
  );

  return (
    <Screen
      onRefresh={() => {
        setRefreshing(true);
        loadClaims();
      }}
      refreshing={refreshing}
    >
      <FilterChips options={VIEWS} value={view} onChange={setView} />
      <MessageBanner type="error" message={error} />

      {loading ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : null}

      {!loading && !error && claims.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={styles.emptyText}>{EMPTY_TEXT[view]}</Text>
        </View>
      ) : null}

      {claims.map((claim) => {
        const title = claim.deals?.title || 'Deal';
        const price = `RM ${Number(claim.locked_price).toFixed(2)}`;

        if (view === 'live') {
          return (
            <Pressable
              key={claim.id}
              style={styles.card}
              accessibilityRole="button"
              onPress={() => navigation.navigate('ClaimQR', { claim, dealTitle: title })}
            >
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.meta}>
                Code {claim.backup_code} · {price}
              </Text>
              <Text style={styles.meta}>Valid until {formatTime(claim.expires_at)}</Text>
            </Pressable>
          );
        }

        if (view === 'redeemed') {
          return (
            <View key={claim.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.title}>{title}</Text>
                <View style={styles.redeemedPill}>
                  <Text style={styles.redeemedText}>Redeemed</Text>
                </View>
              </View>
              <Text style={styles.meta}>{price}</Text>
              <Text style={styles.meta}>Picked up {formatTime(claim.redeemed_at)}</Text>
            </View>
          );
        }

        return (
          <View key={claim.id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.title}>{title}</Text>
              <View style={styles.pastPill}>
                <Text style={styles.pastText}>{PAST_LABEL[claim.status] || 'Past'}</Text>
              </View>
            </View>
            <Text style={styles.meta}>{price}</Text>
            <Text style={styles.meta}>
              {claim.status === 'cancelled'
                ? `Cancelled ${formatTime(claim.cancelled_at)}`
                : `Expired ${formatTime(claim.expires_at)}`}
            </Text>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, flexShrink: 1 },
  meta: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
  redeemedPill: {
    backgroundColor: colors.successBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  redeemedText: { fontSize: 13, fontWeight: '700', color: colors.success },
  pastPill: { backgroundColor: colors.infoBg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pastText: { fontSize: 13, fontWeight: '700', color: '#374151' },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, marginTop: spacing.xs },
});
