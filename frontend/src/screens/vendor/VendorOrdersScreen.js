// Vendor tab 3, Orders Received: every order on the vendor's own deals.
// Data: GET /users/me/shop-orders (vendors only). It shows a short customer
// name and account type, never contact details.
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Screen from '../../components/Screen';
import MunchiHeader from '../../components/MunchiHeader';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import VendorOrderCard from '../../components/orders/VendorOrderCard';
import PageHeader from '../../components/layout/PageHeader';
import { CardGrid } from '../../components/layout/Responsive';
import { useApiData } from '../../lib/useApiData';
import { colors, spacing } from '../../theme';

const FILTERS = [
  { value: null, label: 'All' },
  { value: 'reserved', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
];

const EMPTY_TEXT = {
  null: 'No one has ordered your deals yet. New orders show up here.',
  reserved: 'No orders are waiting right now.',
  completed: 'No completed orders yet.',
  cancelled: 'No cancelled orders.',
  expired: 'No expired orders.',
};

export default function VendorOrdersScreen({ navigation }) {
  const [filter, setFilter] = useState(null);
  const { data, loading, error, reload } = useApiData('/users/me/shop-orders');
  const [refreshing, setRefreshing] = useState(false);
  const firstFocus = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload])
  );

  async function handleRefresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  // The server sends every status at once, so switching filters is instant.
  const shown = (data?.orders ?? []).filter((order) => !filter || order.status === filter);
  const options = FILTERS.map((option) => {
    const count = option.value ? data?.counts[option.value] : data?.total;
    return count == null ? option : { ...option, label: `${option.label} (${count})` };
  });

  return (
    <Screen edges={['top', 'bottom']} top={<MunchiHeader />} wide onRefresh={handleRefresh} refreshing={refreshing}>
      <PageHeader title="Orders Received" subtitle="Ask the customer for their QR or 4-digit code to complete an order" />
      <View style={styles.verify}>
        <PrimaryButton title="Scan or enter a customer's code" onPress={() => navigation.navigate('VerifyClaim')} />
      </View>
      <FilterChips options={options} value={filter} onChange={setFilter} />
      <MessageBanner type="error" message={error} />
      {error && !data ? <PrimaryButton title="Try again" variant="secondary" onPress={reload} /> : null}
      {loading && !data ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : null}

      {data && shown.length === 0 ? (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="receipt-text-outline" size={48} color={colors.textMuted} />
          <Text style={styles.emptyText}>{EMPTY_TEXT[filter]}</Text>
        </View>
      ) : null}
      <CardGrid>
        {shown.map((order) => (
          <VendorOrderCard
            key={order.id}
            order={order}
            onPress={() => navigation.navigate('VendorOrderDetail', { id: order.id })}
          />
        ))}
      </CardGrid>
    </Screen>
  );
}

const styles = StyleSheet.create({
  verify: { marginBottom: spacing.md, width: '100%', maxWidth: 420 },
  loader: { marginVertical: spacing.xl },
  empty: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl, paddingHorizontal: spacing.lg },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
});
