// Deal management, used by two tabs:
//   vendors: "My Listing", their own shop's deals (GET /deals?mine=true)
//   admins:  "All deals", every shop's deals, any status (GET /admin/deals)
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router'; // Expo Router's own copy: the @react-navigation one finds no navigator here
import Screen from '../../components/Screen';
import MunchiHeader from '../../components/MunchiHeader';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FormInput from '../../components/FormInput';
import PageHeader from '../../components/layout/PageHeader';
import { CardGrid } from '../../components/layout/Responsive';
import StatusBadge from '../../components/StatusBadge';
import FilterChips from '../../components/FilterChips';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { colors, spacing } from '../../theme';

const STATUS_FILTERS = [
  { value: null, label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'sold_out', label: 'Sold out' },
  { value: 'expired', label: 'Expired' },
];

const PAGE_SIZE = 50;

function formatMoney(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `RM ${num.toFixed(2)}` : 'RM -';
}

// A deal past its expiry date is no longer sold, even if it was left active.
function shownStatus(deal) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return deal.status === 'active' && deal.expiry_date && deal.expiry_date < today ? 'expired' : deal.status;
}

export default function ManageDealsScreen({ navigation, route, header = null }) {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [statusFilter, setStatusFilter] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [deals, setDeals] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const routeMessage = route.params?.message || null;
  const [successMessage, setSuccessMessage] = useState(routeMessage);
  const latestRequest = useRef(0); // ignore answers to older filters

  // Page 1 replaces the list; later pages are added to it.
  const loadData = useCallback(async (pageNumber = 1) => {
    const requestNumber = ++latestRequest.current;
    try {
      const params = new URLSearchParams({ page: String(pageNumber), page_size: String(PAGE_SIZE) });
      if (!isAdmin) params.set('mine', 'true');
      if (statusFilter) params.set('status', statusFilter);
      if (isAdmin && search) params.set('search', search);

      const [dealsData, vendorsData] = await Promise.all([
        apiRequest(`${isAdmin ? '/admin/deals' : '/deals'}?${params.toString()}`),
        apiRequest('/deals/vendors?mine=true'),
      ]);
      if (requestNumber !== latestRequest.current) return;
      const loaded = dealsData.deals || [];
      setDeals((current) => (pageNumber === 1 ? loaded : [...current, ...loaded]));
      setTotal(dealsData.total || 0);
      setPage(pageNumber);
      setVendors(vendorsData.vendors || []);
      setError(null);
    } catch (loadError) {
      if (requestNumber === latestRequest.current) setError(loadError.message);
    } finally {
      if (requestNumber === latestRequest.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [isAdmin, statusFilter, search]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // "Created ..." from the deal form: show it once, then drop it from the URL
  // so it does not come back when this tab is opened again.
  useEffect(() => {
    if (!routeMessage) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSuccessMessage(routeMessage);
    navigation.setParams({ message: undefined });
  }, [routeMessage, navigation]);

  function applySearch() {
    if (searchText.trim() === search) return;
    setLoading(true);
    setSearch(searchText.trim());
  }

  async function handleLoadMore() {
    setLoadingMore(true);
    await loadData(page + 1);
    setLoadingMore(false);
  }

  // Quick availability switch: active <-> paused.
  async function handleToggle(deal) {
    const nextStatus = deal.status === 'active' ? 'paused' : 'active';
    setBusyId(deal.id);
    setError(null);
    setSuccessMessage(null);
    try {
      await apiRequest(`/deals/${deal.id}`, { method: 'PATCH', body: { status: nextStatus } });
      setSuccessMessage(nextStatus === 'active' ? `"${deal.title}" is on sale again.` : `Paused "${deal.title}".`);
      await loadData();
    } catch (toggleError) {
      setError(toggleError.message);
    } finally {
      setBusyId(null);
    }
  }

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
      setTotal((current) => Math.max(0, current - 1));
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
    <Screen edges={['top', 'bottom']} top={<MunchiHeader />} wide onRefresh={handleRefresh} refreshing={refreshing}>
      {header ?? <PageHeader title="My Listing" subtitle="Add deals, change prices and discounts, and update availability" />}
      <MessageBanner type="success" message={successMessage} />
      <MessageBanner type="error" message={error} />

      {vendorNeedsOwner ? (
        <MessageBanner
          type="info"
          message="No visible shop is linked to your account yet. Ask a Munchi administrator to link or approve your shop."
        />
      ) : (
        <View style={styles.createButton}>
          <PrimaryButton
            title="+ Create deal"
            onPress={() => navigation.navigate('DealForm', { vendors })}
          />
          {isAdmin ? (
            <PrimaryButton title="Verify a claim" variant="secondary" onPress={() => navigation.navigate('VerifyClaim')} />
          ) : null}
        </View>
      )}

      {isAdmin ? (
        <FormInput
          label="Search deals"
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Deal title, then press Enter"
          returnKeyType="search"
          onSubmitEditing={applySearch}
          onBlur={applySearch}
        />
      ) : null}

      <FilterChips
        options={STATUS_FILTERS}
        value={statusFilter}
        onChange={(value) => {
          if (value === statusFilter) return;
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
              ? 'Once your shop is linked, your deals will appear here.'
              : statusFilter || search
                ? 'No deals match this filter.'
                : 'Tap "+ Create deal" above to post a surplus food deal.'}
          </Text>
        </View>
      ) : null}

      {!loading && deals.length > 0 ? (
        <Text style={styles.count}>
          Showing {deals.length} of {total} {total === 1 ? 'deal' : 'deals'}
        </Text>
      ) : null}

      <CardGrid>
      {deals.map((deal) => (
        <View key={deal.id} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.title}>{deal.title}</Text>
            <StatusBadge type="dealStatus" value={shownStatus(deal)} />
          </View>
          <Text style={styles.meta}>
            {deal.vendor_name || 'Campus Vendor'} · {deal.category}
          </Text>
          <Text style={styles.priceLine}>
            {formatMoney(deal.current_price)} (was {formatMoney(deal.original_price)}, -
            {Math.round(deal.discount_pct)}%) · {deal.stock_quantity} left
          </Text>
          {deal.expiry_date ? (
            <Text style={styles.meta}>
              {shownStatus(deal) === 'expired' ? 'Expired' : 'Expires'} {deal.expiry_date}
            </Text>
          ) : null}

          <View style={styles.actions}>
            {['active', 'paused'].includes(shownStatus(deal)) ? (
              <View style={styles.actionBtn}>
                <PrimaryButton
                  title={deal.status === 'active' ? 'Pause' : 'Resume'}
                  variant={deal.status === 'active' ? 'secondary' : 'primary'}
                  disabled={busyId === deal.id}
                  onPress={() => handleToggle(deal)}
                />
              </View>
            ) : null}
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
      </CardGrid>
      {!loading && deals.length < total ? (
        <PrimaryButton title="Load more" variant="secondary" onPress={handleLoadMore} loading={loadingMore} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  createButton: { marginBottom: spacing.md, width: '100%', maxWidth: 420 },
  count: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.sm },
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
