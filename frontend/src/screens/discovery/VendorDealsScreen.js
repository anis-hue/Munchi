// 3.2 Store Deals screen: shown after tapping a vendor pin on the map or a store name.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FilterChips from '../../components/FilterChips';
import MessageBanner from '../../components/MessageBanner';
import DealGrid from '../../components/discovery/DealGrid';
import { formatCategoryLabel } from '../../components/discovery/VendorPreviewCard';
import { formatDistance, getVendorDeals } from '../../services/discoveryApi';
import { colors, spacing } from '../../theme';

const STORE_SORT_OPTIONS = [
  { value: 'price_asc', label: 'Lowest price' },
  { value: 'discount_desc', label: 'Biggest discount' },
  { value: 'expiry_asc', label: 'Expiring soon' },
  { value: 'newest', label: 'Newest' },
];

export default function VendorDealsScreen({ navigation, route }) {
  const { vendorId, userLocation } = route.params || {};
  const userLat = userLocation?.lat;
  const userLng = userLocation?.lng;
  const [sortBy, setSortBy] = useState('price_asc');
  const [vendor, setVendor] = useState(null);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const fetchVendorDeals = useCallback(async () => {
    if (!vendorId) return { vendor: null, deals: [] };
    return getVendorDeals(vendorId, {
      lat: userLat,
      lng: userLng,
      sort_by: sortBy,
    });
  }, [vendorId, userLat, userLng, sortBy]);

  useEffect(() => {
    let cancelled = false;
    fetchVendorDeals()
      .then((data) => {
        if (cancelled) return;
        setVendor(data.vendor || null);
        setDeals(data.deals || []);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err?.message || 'Failed to load store deals.');
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchVendorDeals]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchVendorDeals()
      .then((data) => {
        setVendor(data.vendor || null);
        setDeals(data.deals || []);
        setErrorMsg(null);
      })
      .catch((err) => {
        setErrorMsg(err?.message || 'Failed to load store deals.');
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [fetchVendorDeals]);

  const distanceLabel = formatDistance(vendor?.distance_km);
  const dealsWithVendor = useMemo(
    () => (vendor ? deals.map((deal) => (deal.vendor ? deal : { ...deal, vendor })) : deals),
    [deals, vendor],
  );

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing} wide>
      {navigation?.goBack ? (
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityRole="button"
        >
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
      ) : null}

      {vendor ? (
        <View style={styles.headerCard}>
          <Text style={styles.vendorName}>{vendor.name?.trim()}</Text>
          <Text style={styles.vendorMeta}>
            {formatCategoryLabel(vendor.category)}
            {distanceLabel ? ` • ${distanceLabel} away` : ''}
          </Text>
          {vendor.latitude !== null && vendor.longitude !== null ? (
            <Text style={styles.coords}>
              GPS: {Number(vendor.latitude).toFixed(4)}, {Number(vendor.longitude).toFixed(4)}
            </Text>
          ) : null}
        </View>
      ) : null}

      <FilterChips options={STORE_SORT_OPTIONS} value={sortBy} onChange={setSortBy} />
      <MessageBanner type="error" message={errorMsg} />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : deals.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No active deals at this store right now.</Text>
        </View>
      ) : (
        <View style={styles.dealsWrap}>
          <DealGrid
            deals={dealsWithVendor}
            onPressDeal={
              navigation
                ? (item) => navigation.navigate('DealDetail', { dealId: item.id })
                : undefined
            }
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  backText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  vendorName: { fontSize: 20, fontWeight: '800', color: colors.text },
  vendorMeta: { fontSize: 14, color: colors.primary, fontWeight: '600', marginTop: 4 },
  coords: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  loader: { marginVertical: spacing.xl },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyText: { fontSize: 14, color: colors.textMuted },
  dealsWrap: { marginTop: spacing.xs },
});
