// Admin Dashboard: key numbers plus links to user management and
// verification review. Only registered in the navigator for admins, and
// every number comes from /admin/stats, which the backend protects too.
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { apiRequest } from '../../lib/api';
import { colors, spacing } from '../../theme';

// Which numbers to show, in order. `key` matches the /admin/stats response.
const STAT_CARDS = [
  { key: 'total_users', label: 'Registered users' },
  { key: 'students', label: 'Students' },
  { key: 'vendors', label: 'Vendors' },
  { key: 'admins', label: 'Administrators' },
  { key: 'verified_students', label: 'Verified students' },
  { key: 'suspended_users', label: 'Suspended accounts' },
];

function StatCard({ label, value, highlight = false }) {
  return (
    <View style={[styles.statCard, highlight && styles.statCardHighlight]}>
      <Text style={[styles.statValue, highlight && styles.statValueHighlight]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function AdminDashboardScreen({ navigation }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async () => {
    setError(null);
    try {
      setStats(await apiRequest('/admin/stats'));
    } catch (loadError) {
      setError(loadError.message);
    }
  }, []);

  // Reload whenever the dashboard is shown (e.g. after approving requests).
  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats])
  );

  async function handleRefresh() {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  }

  const pending = stats?.pending_verifications ?? 0;

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      <MessageBanner type="error" message={error} />

      {!stats && !error ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : null}

      {stats ? (
        <>
          <StatCard
            label="Pending verification requests"
            value={pending}
            highlight={pending > 0}
          />
          <View style={styles.grid}>
            {STAT_CARDS.map((card) => (
              <StatCard key={card.key} label={card.label} value={stats[card.key]} />
            ))}
          </View>
        </>
      ) : null}

      <PrimaryButton
        title={pending > 0 ? `Review verifications (${pending})` : 'Review verifications'}
        onPress={() => navigation.navigate('AdminVerifications')}
      />
      <PrimaryButton
        title="Manage users"
        variant="secondary"
        onPress={() => navigation.navigate('AdminUsers')}
      />
      <PrimaryButton
        title="Vendor halal status"
        variant="secondary"
        onPress={() => navigation.navigate('AdminVendors')}
      />
      {error ? <PrimaryButton title="Try again" variant="secondary" onPress={loadStats} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  statCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    flexBasis: '48.5%', // two cards per row
    flexGrow: 1,
  },
  statCardHighlight: { borderColor: colors.primary, backgroundColor: '#FFEDD5', flexBasis: '100%' },
  statValue: { fontSize: 28, fontWeight: '800', color: colors.text },
  statValueHighlight: { color: colors.primaryDark },
  statLabel: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
});
