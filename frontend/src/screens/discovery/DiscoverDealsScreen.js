// Module 3: GPS & Deals Discovery screen (3.1 Location, 3.2 Interactive Map, 3.3 Search & Filters).
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import FilterChips from "../../components/FilterChips";
import MessageBanner from "../../components/MessageBanner";
import DealCard from "../../components/discovery/DealCard";
import VendorMapView from "../../components/discovery/VendorMapView";
import { formatCategoryLabel } from "../../components/discovery/VendorPreviewCard";
import {
  discoverDeals,
  discoverVendors,
  getDiscoveryCategories,
} from "../../services/discoveryApi";
import {
  DEFAULT_CAMPUS_LOCATION,
  detectUserLocation,
} from "../../services/locationService";
import { colors, spacing } from "../../theme";

const DISTANCE_OPTIONS = [
  { value: null, label: "Any distance" },
  { value: 0.5, label: "0.5 km" },
  { value: 1, label: "1 km" },
  { value: 3, label: "3 km" },
  { value: 5, label: "5 km" },
];

const SORT_OPTIONS = [
  { value: "distance", label: "Nearest" },
  { value: "price_asc", label: "Lowest price" },
  { value: "discount_desc", label: "Best discount" },
  { value: "expiry_asc", label: "Expiring soon" },
];

export default function DiscoverDealsScreen({
  navigation,
  initialView,
  initialVendorId,
}) {
  // Open the requested view from Homepage, or default to List.
  const currentInitialKey = `${initialView || ""}:${initialVendorId || ""}`;
  const [viewState, setViewState] = useState({
    forInitialKey: currentInitialKey,
    mode: initialView === "map" ? "map" : "list",
  });
  const viewMode =
    viewState.forInitialKey === currentInitialKey
      ? viewState.mode
      : initialView === "map"
        ? "map"
        : "list";
  const setViewMode = useCallback(
    (mode) => setViewState({ forInitialKey: currentInitialKey, mode }),
    [currentInitialKey],
  );
  const [showFilters, setShowFilters] = useState(false);

  const [userLocation, setUserLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [maxDistanceKm, setMaxDistanceKm] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [sortBy, setSortBy] = useState("distance");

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

  // 3.1 Automatically detect GPS location on screen open.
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

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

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
        setErrorMsg(err?.message || "Failed to load nearby food deals.");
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
      { value: null, label: "All" },
      ...categories.map((cat) => ({
        value: cat,
        label: formatCategoryLabel(cat),
      })),
    ],
    [categories],
  );

  const activeFilterCount = useMemo(() => {
    return sortBy !== "distance" ? 1 : 0;
  }, [sortBy]);

  const handleOpenDeal = useCallback(
    (deal) => {
      if (!deal?.id) return;
      navigation.navigate("DealDetail", { dealId: deal.id });
    },
    [navigation],
  );

  const handleOpenVendor = useCallback(
    (vendor) => {
      if (!vendor?.id) return;
      navigation.navigate("VendorDeals", {
        vendorId: vendor.id,
        vendorName: vendor.name?.trim() || "Store deals",
        userLocation,
      });
    },
    [navigation, userLocation],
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
        setErrorMsg(err?.message || "Failed to load nearby food deals.");
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [fetchDiscoveryPayload]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Top bar: Location status pill + List/Map switch */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => {
              if (!userLocation) {
                setUserLocation(DEFAULT_CAMPUS_LOCATION);
                setLocationError(null);
              } else {
                refreshLocation();
              }
            }}
            style={styles.locationPill}
            accessibilityRole="button"
          >
            <View
              style={[
                styles.statusDot,
                userLocation ? styles.dotActive : styles.dotOff,
              ]}
            />
            <Text style={styles.locationText} numberOfLines={1}>
              {locationLoading
                ? "Finding your location..."
                : userLocation
                  ? userLocation.label
                  : "GPS off • Tap for USM Campus"}
            </Text>
          </Pressable>

          <View style={styles.segmented}>
            <Pressable
              onPress={() => setViewMode("list")}
              style={[
                styles.segBtn,
                viewMode === "list" && styles.segBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.segText,
                  viewMode === "list" && styles.segTextActive,
                ]}
              >
                List
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode("map")}
              style={[styles.segBtn, viewMode === "map" && styles.segBtnActive]}
            >
              <Text
                style={[
                  styles.segText,
                  viewMode === "map" && styles.segTextActive,
                ]}
              >
                Map
              </Text>
            </Pressable>
          </View>
        </View>

        {!locationLoading && !userLocation && locationError ? (
          <View style={styles.gpsPrompt}>
            <Text style={styles.gpsPromptText}>{locationError}</Text>
            <Pressable
              onPress={() => {
                setUserLocation(DEFAULT_CAMPUS_LOCATION);
                setLocationError(null);
              }}
            >
              <Text style={styles.gpsPromptAction}>Use USM Campus</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Search + collapsible Filters toggle */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <TextInput
              style={styles.searchInput}
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Search onigiri, nasi, FamilyMart..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {searchInput ? (
              <Pressable
                onPress={() => setSearchInput("")}
                style={styles.clearBtn}
              >
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={() => setShowFilters((prev) => !prev)}
            style={[
              styles.filterToggle,
              (showFilters || activeFilterCount > 0) &&
                styles.filterToggleActive,
            ]}
          >
            <Text
              style={[
                styles.filterToggleText,
                (showFilters || activeFilterCount > 0) &&
                  styles.filterToggleTextActive,
              ]}
            >
              {activeFilterCount > 0
                ? `Filters (${activeFilterCount})`
                : "Filters"}
            </Text>
          </Pressable>
        </View>

        {/* Category & Distance filter rows */}
        <FilterChips
          options={categoryOptions}
          value={selectedCategory}
          onChange={setSelectedCategory}
        />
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

        {/* Expandable Sort panel */}
        {showFilters && viewMode === "list" ? (
          <View style={styles.filterPanel}>
            <Text style={styles.panelLabel}>Sort deals by</Text>
            <FilterChips
              options={SORT_OPTIONS}
              value={sortBy}
              onChange={setSortBy}
            />
          </View>
        ) : null}

        <MessageBanner type="error" message={errorMsg} />

        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loader}
          />
        ) : viewMode === "map" ? (
          <VendorMapView
            vendors={vendors}
            deals={deals}
            userLocation={userLocation}
            maxDistanceKm={maxDistanceKm}
            onSelectVendor={handleOpenVendor}
            onPressDeal={handleOpenDeal}
            initialVendorId={initialVendorId}
          />
        ) : deals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No matching deals nearby</Text>
            <Text style={styles.emptyText}>
              Try clearing your search or widening your distance filter.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.resultsCount}>
              {deals.length} deal{deals.length === 1 ? "" : "s"} nearby
              {maxDistanceKm ? ` within ${maxDistanceKm} km` : ""}
            </Text>
            {deals.map((deal) => (
              <DealCard
                key={deal.id}
                deal={deal}
                onPressDeal={handleOpenDeal}
                onPressVendor={handleOpenVendor}
              />
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    padding: spacing.md,
    paddingBottom: 120,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  locationPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  dotActive: { backgroundColor: colors.success },
  dotOff: { backgroundColor: colors.primary },
  locationText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
    flex: 1,
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  segBtnActive: {
    backgroundColor: colors.primary,
  },
  segText: { fontSize: 13, fontWeight: "700", color: colors.textMuted },
  segTextActive: { color: "#FFFFFF" },
  gpsPrompt: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFEDD5",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  gpsPromptText: { fontSize: 12, color: colors.primaryDark, flex: 1 },
  gpsPromptAction: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
  },
  clearBtn: { paddingLeft: 8, paddingVertical: 4 },
  clearText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  filterToggle: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  filterToggleActive: {
    backgroundColor: "#FFEDD5",
    borderColor: colors.primary,
  },
  filterToggleText: { fontSize: 13, fontWeight: "700", color: colors.text },
  filterToggleTextActive: { color: colors.primaryDark },
  filterPanel: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    paddingBottom: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  panelLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    textTransform: "uppercase",
    marginBottom: spacing.xs,
  },
  loader: { marginVertical: spacing.xl },
  resultsCount: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
    marginBottom: spacing.xs,
  },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
});
