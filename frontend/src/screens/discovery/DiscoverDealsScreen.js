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
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import FilterChips from "../../components/FilterChips";
import MessageBanner from "../../components/MessageBanner";
import MunchiHeader from "../../components/MunchiHeader";
import DealGridCard from "../../components/discovery/DealGridCard";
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
import { useAuth } from "../../context/AuthContext";
import {
  isHalalDeal,
  matchedPreferences,
  matchesUserPreferences,
  sortByPreferences,
} from "../../lib/preferences";

// Special tab, shown next to "All": lists only halal deals. It is not a real category.
const HALAL_TAB = "__halal__";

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

// Default order for users with saved food preferences: matching deals first,
// nearest first among equal matches. Done in the app, not on the server.
const FOR_YOU_SORT = "for_you";

// Quick filter pills shown in both List and Map views.
const QUICK_FILTERS = [
  { key: "halal", label: "Halal" },
  { key: "under5", label: "Under RM5" },
  { key: "veg", label: "Vegetarian" },
];

function matchesQuickFilters(deal, filters) {
  if (filters.halal && !isHalalDeal(deal)) return false;
  if (filters.under5 && !(Number(deal.current_price) < 5)) return false;
  if (filters.veg && !(deal.tags || []).includes("veg")) return false;
  return true;
}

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

  // Grid layout for the list view: 1 column on phones, 2 on tablets, 3 on wide screens.
  const { width: windowWidth } = useWindowDimensions();
  const gridColumns = windowWidth >= 960 ? 3 : windowWidth >= 600 ? 2 : 1;
  const contentWidth = Math.min(windowWidth, 1080) - spacing.md * 2;
  const gridCardWidth = Math.floor(
    (contentWidth - spacing.md * (gridColumns - 1)) / gridColumns,
  );

  const [userLocation, setUserLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [maxDistanceKm, setMaxDistanceKm] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  // null until the user picks an order themselves.
  const [pickedSort, setPickedSort] = useState(null);
  const { profile } = useAuth();
  const preferences = profile?.preferences;
  const hasPreferences = Boolean(preferences?.length);
  const defaultSort = hasPreferences ? FOR_YOU_SORT : "distance";
  const sortBy = pickedSort ?? defaultSort;
  const serverSort = sortBy === FOR_YOU_SORT ? "distance" : sortBy;
  const sortOptions = hasPreferences
    ? [{ value: FOR_YOU_SORT, label: "Best match" }, ...SORT_OPTIONS]
    : SORT_OPTIONS;
  const quickFilterOptions = useMemo(
    () =>
      hasPreferences
        ? [{ key: "forYou", label: "For you" }, ...QUICK_FILTERS]
        : QUICK_FILTERS,
    [hasPreferences],
  );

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
        // The Halal tab is not a category, so it is not sent to the server.
        category:
          selectedCategory && selectedCategory !== HALAL_TAB
            ? selectedCategory
            : undefined,
        sort_by: serverSort,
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
  }, [userLocation, maxDistanceKm, debouncedSearch, selectedCategory, serverSort]);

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
      { value: HALAL_TAB, label: "Halal" },
      ...categories.map((cat) => ({
        value: cat,
        label: formatCategoryLabel(cat),
      })),
    ],
    [categories],
  );

  const [quickFilters, setQuickFilters] = useState({
    forYou: false,
    halal: false,
    under5: false,
    veg: false,
  });
  const toggleQuickFilter = useCallback(
    (key) => setQuickFilters((prev) => ({ ...prev, [key]: !prev[key] })),
    [],
  );
  const resetAllFilters = useCallback(() => {
    setQuickFilters({ forYou: false, halal: false, under5: false, veg: false });
    setPickedSort(null);
    setMaxDistanceKm(null);
    setSelectedCategory(null);
  }, []);

  // Deals after quick filters, Halal tab, and the strict "For you" preference filter.
  const visibleDeals = useMemo(() => {
    const filtered = deals.filter(
      (deal) =>
        matchesQuickFilters(deal, quickFilters) &&
        (selectedCategory !== HALAL_TAB || isHalalDeal(deal)) &&
        (!quickFilters.forYou ||
          !hasPreferences ||
          matchesUserPreferences(deal, preferences)),
    );
    return sortBy === FOR_YOU_SORT || (quickFilters.forYou && hasPreferences)
      ? sortByPreferences(filtered, preferences)
      : filtered;
  }, [deals, quickFilters, selectedCategory, sortBy, preferences, hasPreferences]);

  const hasDealFilter =
    selectedCategory !== null ||
    Boolean(quickFilters.forYou && hasPreferences) ||
    quickFilters.halal ||
    quickFilters.under5 ||
    quickFilters.veg;

  // Keep map pins and store deal counts synced with active filters.
  const mapVendors = useMemo(() => {
    if (!hasDealFilter) return vendors;
    const counts = new Map();
    for (const deal of visibleDeals) {
      const vid = String(deal.vendor_id || deal.vendor?.id || "");
      if (vid) counts.set(vid, (counts.get(vid) || 0) + 1);
    }
    return vendors
      .filter((vendor) => counts.has(String(vendor.id)))
      .map((vendor) => ({
        ...vendor,
        active_deals_count: counts.get(String(vendor.id)) || 0,
      }));
  }, [hasDealFilter, vendors, visibleDeals]);

  // Counts every active filter, including sort, distance and quick pills.
  const activeFilterCount = useMemo(() => {
    const quickCount = quickFilterOptions.filter((f) => quickFilters[f.key]).length;
    return (
      (sortBy !== defaultSort ? 1 : 0) + (maxDistanceKm ? 1 : 0) + quickCount
    );
  }, [quickFilterOptions, sortBy, defaultSort, maxDistanceKm, quickFilters]);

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
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        <MunchiHeader />
        <View style={styles.container}>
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

        {/* Category underline tabs: scroll sideways, active tab gets a red underline */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabBar}
          contentContainerStyle={styles.tabRow}
          accessibilityRole="tablist"
        >
          {categoryOptions.map((option) => {
            const selected = option.value === selectedCategory;
            return (
              <Pressable
                key={String(option.value)}
                onPress={() => setSelectedCategory(option.value)}
                style={[styles.tab, selected && styles.tabActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.tabText, selected && styles.tabTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Distance filter is only useful on the map, so it hides in list view */}
        {viewMode === "map" ? (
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
        ) : null}

        {/* Expandable Filters & Sort panel (works in both List and Map views) */}
        {showFilters ? (
          <View style={styles.filterPanel}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelLabel}>Filter deals</Text>
              {activeFilterCount > 0 || selectedCategory !== null ? (
                <Pressable onPress={resetAllFilters} hitSlop={8}>
                  <Text style={styles.resetLink}>Reset all</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.panelPillRow}>
              {quickFilterOptions.map((filter) => {
                const active = Boolean(quickFilters[filter.key]);
                return (
                  <Pressable
                    key={filter.key}
                    onPress={() => toggleQuickFilter(filter.key)}
                    style={[styles.pill, active && styles.pillActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>
                      {filter.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.panelLabel, styles.panelLabelSpaced]}>Sort deals by</Text>
            <FilterChips
              options={sortOptions}
              value={sortBy}
              onChange={setPickedSort}
            />
          </View>
        ) : null}

        <MessageBanner type="error" message={errorMsg} />

        {!loading ? (
          <View style={styles.resultsRow}>
            <Text style={[styles.resultsCount, styles.resultsCountInline]}>
              {visibleDeals.length} deal{visibleDeals.length === 1 ? "" : "s"}
              {viewMode === "map"
                ? ` • ${mapVendors.length} store${mapVendors.length === 1 ? "" : "s"}`
                : " nearby"}
              {maxDistanceKm ? ` within ${maxDistanceKm} km` : ""}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.pillScroll}
              contentContainerStyle={styles.pillRow}
            >
              {quickFilterOptions.map((filter) => {
                const active = Boolean(quickFilters[filter.key]);
                return (
                  <Pressable
                    key={filter.key}
                    onPress={() => toggleQuickFilter(filter.key)}
                    style={[styles.pill, active && styles.pillActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>
                      {filter.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loader}
          />
        ) : viewMode === "map" ? (
          <VendorMapView
            vendors={mapVendors}
            deals={visibleDeals}
            userLocation={userLocation}
            maxDistanceKm={maxDistanceKm}
            onSelectVendor={handleOpenVendor}
            onPressDeal={handleOpenDeal}
            initialVendorId={initialVendorId}
            preferences={preferences}
          />
        ) : (
          <>
            {visibleDeals.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No matching deals nearby</Text>
                <Text style={styles.emptyText}>
                  Try clearing your search, turning off a filter, or widening your distance filter.
                </Text>
                {activeFilterCount > 0 || selectedCategory !== null ? (
                  <Pressable onPress={resetAllFilters} style={styles.emptyResetBtn}>
                    <Text style={styles.emptyResetText}>Clear filters</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
            <View style={styles.grid}>
              {visibleDeals.map((deal) => (
                <View key={deal.id} style={{ width: gridCardWidth }}>
                  <DealGridCard
                    deal={deal}
                    onPressDeal={handleOpenDeal}
                    forYouMatchCount={
                      hasPreferences ? matchedPreferences(deal, preferences).length : 0
                    }
                  />
                </View>
              ))}
            </View>
            )}
          </>
        )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  container: {
    flexGrow: 1,
    padding: spacing.md,
    paddingBottom: 120,
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  tabBar: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabRow: { gap: spacing.xs },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  tabActive: { borderBottomColor: colors.primary },
  tabText: { fontSize: 14, fontWeight: "600", color: colors.textMuted },
  tabTextActive: { color: colors.primaryDark, fontWeight: "800" },
  resultsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  resultsCountInline: { marginBottom: 0, flexShrink: 0 },
  pillScroll: { flex: 1, minWidth: 0, flexGrow: 0 },
  pillRow: { gap: spacing.xs, alignItems: "center" },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  pillText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  pillTextActive: { color: colors.primaryDark },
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
    backgroundColor: colors.infoBg,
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
    backgroundColor: colors.primarySoft,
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
    backgroundColor: colors.primarySoft,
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
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  resetLink: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  panelPillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  panelLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    textTransform: "uppercase",
    marginBottom: spacing.xs,
  },
  panelLabelSpaced: {
    marginTop: spacing.md,
  },
  emptyResetBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  emptyResetText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primaryDark,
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
