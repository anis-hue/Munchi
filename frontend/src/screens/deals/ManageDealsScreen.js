// Manage Deals screen (for Vendors and Admins).
// Vendors see deals for their owned vendor(s) via GET /deals?mine=true.
// Admins can filter across all deals by status (active, paused, sold_out, expired).
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router'; // Expo Router's own copy: the @react-navigation one finds no navigator here
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import StatusBadge from '../../components/StatusBadge';
import FilterChips from '../../components/FilterChips';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { colors, spacing } from '../../theme';

const VENDOR_STATUS_FILTERS = [
  { value: null, label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'sold_out', label: 'Sold out' },
  { value: 'expired', label: 'Expired' },
];

const ADMIN_STATUS_FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'sold_out', label: 'Sold out' },
  { value: 'expired', label: 'Expired' },
];

function formatMoney(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `RM ${num.toFixed(2)}` : 'RM -';
}

export default function ManageDealsScreen({ navigation, route }) {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const statusOptions = isAdmin ? ADMIN_STATUS_FILTERS : VENDOR_STATUS_FILTERS;

  const [statusFilter, setStatusFilter] = useState(isAdmin ? 'active' : null);
  const [deals, setDeals] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const routeMessage = route.params?.message || null;
  const [successMessage, setSuccessMessage] = useState(routeMessage);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: '1', page_size: '50' });
      if (!isAdmin) params.set('mine', 'true');
      if (statusFilter) params.set('status', statusFilter);

      const [dealsData, vendorsData] = await Promise.all([
        apiRequest(`/deals?${params.toString()}`),
        apiRequest('/deals/vendors?mine=true'),
      ]);
      setDeals(dealsData.deals || []);
      setVendors(vendorsData.vendors || []);
      setError(null);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAdmin, statusFilter]);

  useFocusEffect(
    useCallback(() => {
      if (routeMessage) {
        setSuccessMessage(routeMessage);
      }
      loadData();
    }, [loadData, routeMessage])
  );

  async function handleDelete(deal) {
    const confirmed = await confirmAction({
      title: 'Delete this deal?',
      message: `"${deal.title}" will be permanently removed (unless it already has redemptions).`,
      confirmText: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;

    setBusyId(deal.id);
    setError(null);
    setSuccessMessage(null);
    try {
      await apiRequest(`/deals/${deal.id}`, { method: 'DELETE' });
      setDeals((current) => current.filter((item) => item.id !== deal.id));
      setSuccessMessage(`Deleted "${deal.title}".`);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusyId(null);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    loadData();
  }

  const vendorNeedsOwner = !loading && !isAdmin && vendors.length === 0;

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      <MessageBanner type="success" message={successMessage} />
      <MessageBanner type="error" message={error} />

      {vendorNeedsOwner ? (
        <MessageBanner
          type="info"
          message="Your vendor account is not assigned to a shop yet. Ask an admin to set owner_id on your vendors row in Supabase SQL."
        />
      ) : (
        <View style={styles.createButton}>
          <PrimaryButton
            title="+ Create deal"
            onPress={() => navigation.navigate('DealForm', { vendors })}
          />
        </View>
      )}

      <FilterChips
        options={statusOptions}
        value={statusFilter}
        onChange={(value) => {
          setLoading(true);
          setStatusFilter(value);
        }}
      />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : null}

      {!loading && !error && deals.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No deals found</Text>
          <Text style={styles.emptyText}>
            {vendorNeedsOwner
              ? 'Once your account owns a vendor row, your deals will appear here.'
              : 'Tap "+ Create deal" above to post a surplus food deal.'}
          </Text>
        </View>
      ) : null}

      {deals.map((deal) => (
        <View key={deal.id} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.title}>{deal.title}</Text>
            <StatusBadge type="dealStatus" value={deal.status} />
          </View>
          <Text style={styles.meta}>
            {deal.vendor_name || 'Campus Vendor'} · {deal.category}
          </Text>
          <Text style={styles.priceLine}>
            {formatMoney(deal.current_price)} (was {formatMoney(deal.original_price)}, -
            {Math.round(deal.discount_pct)}%) · {deal.stock_quantity} left
          </Text>
          {deal.expiry_date ? (
            <Text style={styles.meta}>Expires {deal.expiry_date}</Text>
          ) : null}

          <View style={styles.actions}>
            <View style={styles.actionBtn}>
              <PrimaryButton
                title="Edit"
                variant="secondary"
                disabled={busyId === deal.id}
                onPress={() => navigation.navigate('DealForm', { deal })}
              />
            </View>
            <View style={styles.actionBtn}>
              <PrimaryButton
                title="Delete"
                variant="secondary"
                loading={busyId === deal.id}
                onPress={() => handleDelete(deal)}
              />
            </View>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  createButton: { marginBottom: spacing.md },
  loader: { marginVertical: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  title: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  priceLine: { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  actionBtn: { flex: 1 },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
});
