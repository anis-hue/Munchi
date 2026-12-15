// Module 3: GPS & Deals Discovery screen (3.1 Location, 3.2 Map, 3.3 Search & Filters).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import FilterChips from '../../components/FilterChips';
import MessageBanner from '../../components/MessageBanner';
import DealCard from '../../components/discovery/DealCard';
import VendorMapView from '../../components/discovery/VendorMapView';
import {
  discoverDeals,
  discoverVendors,
  getDiscoveryCategories,
} from '../../services/discoveryApi';
import {
  DEFAULT_CAMPUS_LOCATION,
  detectUserLocation,
} from '../../services/locationService';
import { colors, spacing } from '../../theme';

const VIEW_MODES = [
  { value: 'list', label: 'List View' },
  { value: 'map', label: 'Map View' },
];

const DISTANCE_OPTIONS = [
  { value: null, label: 'Any distance' },
  { value: 0.5, label: 'Within 0.5 km' },
  { value: 1, label: 'Within 1 km' },
  { value: 3, label: 'Within 3 km' },
  { value: 5, label: 'Within 5 km' },
];

const SORT_OPTIONS = [
  { value: 'distance', label: 'Nearest' },
  { value: 'price_asc', label: 'Lowest price' },
  { value: 'discount_desc', label: 'Biggest discount' },
  { value: 'expiry_asc', label: 'Expiring soon' },
];

export default function DiscoverDealsScreen({ navigation }) {
  const [viewMode, setViewMode] = useState('list');
  const [userLocation, setUserLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [sortBy, setSortBy] = useState('distance');

  const [categories, setCategories] = useState([]);
  const [deals, setDeals] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const refreshLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationError(null);
    const { coords, error } = await detectUserLocation();
    if (coords) {
      setUserLocation(coords);
    } else {
      setLocationError(error);
    }
    setLocationLoading(false);
  }, []);

  // 3.1 Automatically detect user's GPS location when opening Discovery.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { coords, error } = await detectUserLocation();
      if (cancelled) return;
      if (coords) {
        setUserLocation(coords);
      } else {
        setLocationError(error);
      }
      setLocationLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounce search text so typing does not fire a request on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load filter chip categories from the backend once.
  useEffect(() => {
    getDiscoveryCategories()
      .then((data) => setCategories(data.deal_categories || []))
      .catch(() => setCategories([]));
  }, []);

  const fetchDiscoveryPayload = useCallback(async () => {
    const gpsParams = userLocation
      ? { lat: userLocation.lat, lng: userLocation.lng }
      : {};
    const effectiveMaxDist = userLocation ? maxDistanceKm : null;

    const [dealsData, vendorsData] = await Promise.all([
      discoverDeals({
        ...gpsParams,
        max_distance_km: effectiveMaxDist,
        q: debouncedSearch || undefined,
        category: selectedCategory || undefined,
        sort_by: sortBy,
      }),
      discoverVendors({
        ...gpsParams,
        max_distance_km: effectiveMaxDist,
        q: debouncedSearch || undefined,
        only_with_deals: true,
      }),
    ]);

    return {
      deals: dealsData.deals || [],
      vendors: vendorsData.vendors || [],
    };
  }, [userLocation, maxDistanceKm, debouncedSearch, selectedCategory, sortBy]);

  useEffect(() => {
    if (locationLoading) return undefined;
    let cancelled = false;
    fetchDiscoveryPayload()
      .then((result) => {
        if (cancelled) return;
        setDeals(result.deals);
        setVendors(result.vendors);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err?.message || 'Failed to load nearby food deals.');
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
  }, [locationLoading, fetchDiscoveryPayload]);

  const categoryOptions = useMemo(
    () => [
      { value: null, label: 'All categories' },
      ...categories.map((cat) => ({ value: cat, label: cat })),
    ],
    [categories]
  );

  const handleOpenVendor = useCallback(
    (vendor) => {
      if (!vendor?.id) return;
      navigation.navigate('VendorDeals', {
        vendorId: vendor.id,
        vendorName: vendor.name?.trim() || 'Store deals',
        userLocation,
      });
    },
    [navigation, userLocation]
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchDiscoveryPayload()
      .then((result) => {
        setDeals(result.deals);
        setVendors(result.vendors);
        setErrorMsg(null);
      })
      .catch((err) => {
        setErrorMsg(err?.message || 'Failed to load nearby food deals.');
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [fetchDiscoveryPayload]);

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      {/* 3.1 User Location & Detection */}
      <View style={styles.locationCard}>
        <View style={styles.locationInfo}>
          <Text style={styles.locationTitle}>
            {locationLoading
              ? 'Detecting your GPS location...'
              : userLocation
                ? userLocation.label
                : 'Location unavailable'}
          </Text>
          <Text style={styles.locationSub}>
            {userLocation
              ? `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`
              : locationError || 'Enable GPS or tap Use USM Campus to sort by distance.'}
          </Text>
        </View>
        <View style={styles.locationActions}>
          <Pressable onPress={refreshLocation} style={styles.smallBtn}>
            <Text style={styles.smallBtnText}>Refresh GPS</Text>
          </Pressable>
          {!userLocation ? (
            <Pressable
              onPress={() => {
                setUserLocation(DEFAULT_CAMPUS_LOCATION);
                setLocationError(null);
              }}
              style={[styles.smallBtn, styles.campusBtn]}
            >
              <Text style={styles.campusBtnText}>Use USM Campus</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* 3.3 Search input */}
      <FormInput
        label="Search nearby food deals"
        value={searchInput}
        onChangeText={setSearchInput}
        placeholder="Search food, store, or category..."
        autoCapitalize="none"
        returnKeyType="search"
      />

      {/* View toggle: List vs Interactive Map */}
      <FilterChips options={VIEW_MODES} value={viewMode} onChange={setViewMode} />

      {/* Distance filter (requires detected location) */}
      <Text style={styles.filterLabel}>Distance</Text>
      <FilterChips
        options={DISTANCE_OPTIONS}
        value={maxDistanceKm}
        onChange={(val) => {
          if (val !== null && !userLocation) {
            setUserLocation(DEFAULT_CAMPUS_LOCATION);
          }
          setMaxDistanceKm(val);
        }}
      />

      {/* Category filter */}
      <Text style={styles.filterLabel}>Category</Text>
      <FilterChips
        options={categoryOptions}
        value={selectedCategory}
        onChange={setSelectedCategory}
      />

      {/* Sort options (in list view) */}
      {viewMode === 'list' ? (
        <>
          <Text style={styles.filterLabel}>Sort by</Text>
          <FilterChips options={SORT_OPTIONS} value={sortBy} onChange={setSortBy} />
        </>
      ) : null}

      <MessageBanner type="error" message={errorMsg} />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : viewMode === 'map' ? (
        <VendorMapView
          vendors={vendors}
          userLocation={userLocation}
          maxDistanceKm={maxDistanceKm}
          onSelectVendor={handleOpenVendor}
        />
      ) : deals.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No matching deals found</Text>
          <Text style={styles.emptyText}>
            Try clearing your search keyword or increasing the distance radius.
          </Text>
        </View>
      ) : (
        <>
          <Text style={styles.resultsCount}>
            {deals.length} deal{deals.length === 1 ? '' : 's'} found
          </Text>
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} onPressVendor={handleOpenVendor} />
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  locationCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  locationInfo: { marginBottom: spacing.sm },
  locationTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  locationSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  locationActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  smallBtn: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  campusBtn: { backgroundColor: '#FFEDD5' },
  campusBtnText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  filterLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  loader: { marginVertical: spacing.xl },
  resultsCount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: spacing.xs },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
});
