// 3.2 Interactive Map & Vendor Location component.
// Uses react-native-maps on native when installed, and falls back to an
// interactive GPS coordinate radar map on web or before native maps is linked.
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import PrimaryButton from '../PrimaryButton';
import { formatDistance, formatPrice } from '../../services/discoveryApi';
import { colors, spacing } from '../../theme';

let NativeMapView = null;
let NativeMarker = null;
let NativeProviderGoogle = null;
if (Platform.OS !== 'web') {
  try {
    const maps = require('react-native-maps');
    NativeMapView = maps.default;
    NativeMarker = maps.Marker;
    NativeProviderGoogle = maps.PROVIDER_GOOGLE;
  } catch {
    NativeMapView = null;
    NativeMarker = null;
    NativeProviderGoogle = null;
  }
}

function projectVendors(vendors, userLocation) {
  const points = vendors
    .filter((v) => v.latitude !== null && v.longitude !== null)
    .map((v) => ({ ...v, lat: Number(v.latitude), lng: Number(v.longitude) }));

  const allLats = points.map((p) => p.lat);
  const allLngs = points.map((p) => p.lng);
  if (userLocation) {
    allLats.push(userLocation.lat);
    allLngs.push(userLocation.lng);
  }

  if (allLats.length === 0) {
    return { plotted: [], userPoint: null };
  }

  const minLat = Math.min(...allLats);
  const maxLat = Math.max(...allLats);
  const minLng = Math.min(...allLngs);
  const maxLng = Math.max(...allLngs);

  const latSpan = Math.max(maxLat - minLat, 0.004);
  const lngSpan = Math.max(maxLng - minLng, 0.004);

  const toPercent = (lat, lng) => ({
    // Higher latitude is further north (smaller top%)
    topPct: 14 + ((maxLat - lat) / latSpan) * 72,
    leftPct: 14 + ((lng - minLng) / lngSpan) * 72,
  });

  return {
    plotted: points.map((v) => ({ ...v, ...toPercent(v.lat, v.lng) })),
    userPoint: userLocation ? toPercent(userLocation.lat, userLocation.lng) : null,
  };
}

export default function VendorMapView({ vendors, userLocation, maxDistanceKm, onSelectVendor }) {
  const [selectedVendor, setSelectedVendor] = useState(null);

  const activeSelection = useMemo(() => {
    if (!selectedVendor) return vendors[0] ?? null;
    return vendors.find((v) => v.id === selectedVendor.id) ?? vendors[0] ?? null;
  }, [vendors, selectedVendor]);

  const { plotted, userPoint } = useMemo(
    () => projectVendors(vendors, userLocation),
    [vendors, userLocation]
  );

  const initialRegion = useMemo(() => {
    const centerLat = userLocation?.lat ?? vendors[0]?.latitude ?? 5.3558;
    const centerLng = userLocation?.lng ?? vendors[0]?.longitude ?? 100.3019;
    return {
      latitude: Number(centerLat),
      longitude: Number(centerLng),
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };
  }, [userLocation, vendors]);

  return (
    <View style={styles.wrapper}>
      {NativeMapView && NativeMarker ? (
        <View style={styles.mapContainer}>
          <NativeMapView
            style={styles.nativeMap}
            provider={Platform.OS === 'android' ? NativeProviderGoogle : undefined}
            initialRegion={initialRegion}
            showsUserLocation={Boolean(userLocation)}
          >
            {vendors
              .filter((v) => v.latitude !== null && v.longitude !== null)
              .map((vendor) => (
                <NativeMarker
                  key={vendor.id}
                  coordinate={{
                    latitude: Number(vendor.latitude),
                    longitude: Number(vendor.longitude),
                  }}
                  title={vendor.name?.trim()}
                  description={`${vendor.active_deals_count} active deal(s)`}
                  pinColor={activeSelection?.id === vendor.id ? colors.primary : '#2563EB'}
                  onPress={() => setSelectedVendor(vendor)}
                />
              ))}
          </NativeMapView>
        </View>
      ) : (
        <View style={styles.radarBox}>
          <View style={styles.radarHeader}>
            <Text style={styles.radarTitle}>Nearby Stores Map</Text>
            <Text style={styles.radarSubtitle}>
              {maxDistanceKm ? `Within ${maxDistanceKm} km` : `${plotted.length} active store(s)`}
            </Text>
          </View>

          <View style={styles.canvas}>
            <View style={styles.ringOuter} />
            <View style={styles.ringInner} />

            {userPoint ? (
              <View
                style={[
                  styles.userDot,
                  { top: `${userPoint.topPct}%`, left: `${userPoint.leftPct}%` },
                ]}
              >
                <Text style={styles.userLabel}>You</Text>
              </View>
            ) : null}

            {plotted.map((vendor) => {
              const isSelected = activeSelection?.id === vendor.id;
              return (
                <Pressable
                  key={vendor.id}
                  onPress={() => setSelectedVendor(vendor)}
                  style={[
                    styles.pin,
                    isSelected && styles.pinSelected,
                    { top: `${vendor.topPct}%`, left: `${vendor.leftPct}%` },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${vendor.name}`}
                >
                  <Text style={[styles.pinCount, isSelected && styles.pinCountSelected]}>
                    {vendor.active_deals_count}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.hint}>Tap any numbered store pin below to inspect its deals.</Text>
        </View>
      )}

      {activeSelection ? (
        <View style={styles.previewCard}>
          <View style={styles.previewTop}>
            <View style={styles.previewInfo}>
              <Text style={styles.previewName}>{activeSelection.name?.trim()}</Text>
              <Text style={styles.previewMeta}>
                {activeSelection.category || 'Store'}
                {activeSelection.distance_km !== null && activeSelection.distance_km !== undefined
                  ? ` • ${formatDistance(activeSelection.distance_km)}`
                  : ''}
              </Text>
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>
                {activeSelection.active_deals_count} deal{activeSelection.active_deals_count === 1 ? '' : 's'}
              </Text>
            </View>
          </View>

          <Text style={styles.previewSummary}>
            {activeSelection.active_deals_count > 0
              ? `From ${formatPrice(activeSelection.min_price)}${
                  activeSelection.max_discount_pct
                    ? ` • Up to ${Math.round(activeSelection.max_discount_pct)}% off`
                    : ''
                }`
              : 'No active deals available right now.'}
          </Text>

          <PrimaryButton
            title="View store deals"
            onPress={() => onSelectVendor?.(activeSelection)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  mapContainer: {
    height: 280,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  nativeMap: { flex: 1 },
  radarBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  radarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  radarTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  radarSubtitle: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  canvas: {
    height: 220,
    backgroundColor: '#F0F9FF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    position: 'relative',
    overflow: 'hidden',
  },
  ringOuter: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    top: '50%',
    left: '50%',
    marginTop: -90,
    marginLeft: -90,
  },
  ringInner: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    borderColor: '#7DD3FC',
    top: '50%',
    left: '50%',
    marginTop: -48,
    marginLeft: -48,
  },
  userDot: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.info,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -14,
    marginTop: -14,
    zIndex: 5,
  },
  userLabel: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  pin: {
    position: 'absolute',
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginLeft: -14,
    marginTop: -14,
    zIndex: 10,
  },
  pinSelected: {
    backgroundColor: colors.primary,
    transform: [{ scale: 1.15 }],
  },
  pinCount: { fontSize: 12, fontWeight: '800', color: colors.primary },
  pinCountSelected: { color: '#FFFFFF' },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm, textAlign: 'center' },
  previewCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  previewInfo: { flex: 1, marginRight: spacing.sm },
  previewName: { fontSize: 17, fontWeight: '800', color: colors.text },
  previewMeta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  countBadge: {
    backgroundColor: '#FFEDD5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countBadgeText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  previewSummary: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
});
