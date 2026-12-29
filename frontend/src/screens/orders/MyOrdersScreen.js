// My Orders: every claim the user made, newest first, with filters and totals.
// Data: GET /users/me/orders (the user's own claims only).
import { useCallback, useEffect, useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import FilterChips from '../../components/FilterChips';
import OrderCard from '../../components/orders/OrderCard';
import { apiRequest } from '../../lib/api';
import { formatRM } from '../../lib/useImpact';
import { colors, radius, shadow, spacing } from '../../theme';

const FILTERS = [
  { value: null, label: 'All' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
];

const EMPTY_TEXT = {
  null: 'You have not claimed any deals yet. Explore nearby deals to rescue your first meal!',
  reserved: 'No reserved orders right now.',
  completed: 'No completed orders yet. Collect a claimed deal at the counter to complete it.',
  cancelled: 'No cancelled orders.',
  expired: 'No expired orders.',
};

export default function MyOrdersScreen({ navigation }) {
  const [filter, setFilter] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const query = filter ? `?status=${filter}` : '';
      setData(await apiRequest(`/users/me/orders${query}`));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const summary = data?.summary;

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      {summary ? (
        <View style={styles.summary}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{formatRM(summary.total_saved)}</Text>
            <Text style={styles.summaryLabel}>Total saved</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary.counts.completed}</Text>
            <Text style={styles.summaryLabel}>Completed</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{summary.total_orders}</Text>
            <Text style={styles.summaryLabel}>All orders</Text>
          </View>
        </View>
      ) : null}

      <FilterChips options={FILTERS} value={filter} onChange={setFilter} />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : error ? (
        <View>
          <Text style={styles.error}>{error}</Text>
          <PrimaryButton title="Try again" variant="secondary" onPress={load} />
        </View>
      ) : data.orders.length === 0 ? (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="receipt-text-outline" size={48} color={colors.textMuted} />
          <Text style={styles.emptyText}>{EMPTY_TEXT[filter]}</Text>
        </View>
      ) : (
        data.orders.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            onPress={() => navigation.navigate('OrderDetail', { id: order.id })}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    ...shadow.raised,
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  summaryLabel: { fontSize: 12, fontWeight: '600', color: colors.primarySoft, marginTop: 2 },
  summaryDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
  loader: { marginTop: spacing.xl },
  error: { color: colors.error, fontSize: 14, marginBottom: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl, paddingHorizontal: spacing.lg },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
});
