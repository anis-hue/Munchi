// 3.2 Interactive Map & Vendor Location (Native iOS / Android with Google Maps).
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from "react-native-maps";
import DealGrid from "./DealGrid";
import VendorPreviewCard from "./VendorPreviewCard";
import { colors, spacing } from "../../theme";

export default function VendorMapView({
  vendors,
  deals = [],
  userLocation,
  maxDistanceKm,
  onSelectVendor,
  onPressDeal,
  initialVendorId,
  preferences,
}) {
  const normalizedInitialId = initialVendorId ? String(initialVendorId) : null;
  const [selectionState, setSelectionState] = useState({
    forInitialId: normalizedInitialId,
    vendorId: null,
  });

  const selectedVendorId =
    selectionState.forInitialId === normalizedInitialId && selectionState.vendorId
      ? selectionState.vendorId
      : normalizedInitialId;

  // Reference to control the map camera.
  const mapRef = useRef(null);

  const activeSelection = useMemo(() => {
    if (!vendors.length) return null;
    if (selectedVendorId) {
      const found = vendors.find((v) => String(v.id) === selectedVendorId);
      if (found) return found;
    }
    return vendors[0];
  }, [vendors, selectedVendorId]);

  // Move the map camera to the selected store.
  useEffect(() => {
    if (!activeSelection || !mapRef.current) return;

    if (activeSelection.latitude == null || activeSelection.longitude == null) {
      return;
    }

    mapRef.current.animateToRegion(
      {
        latitude: Number(activeSelection.latitude),
        longitude: Number(activeSelection.longitude),
        latitudeDelta: 0.006,
        longitudeDelta: 0.006,
      },
      700,
    );
  }, [activeSelection]);

  const initialRegion = useMemo(() => {
    const centerLat = userLocation?.lat ?? vendors[0]?.latitude ?? 5.3558;
    const centerLng = userLocation?.lng ?? vendors[0]?.longitude ?? 100.3019;
    return {
      latitude: Number(centerLat),
      longitude: Number(centerLng),
      latitudeDelta: 0.012,
      longitudeDelta: 0.012,
    };
  }, [userLocation, vendors]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.nativeMap}
          provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
          initialRegion={initialRegion}
          showsUserLocation={Boolean(userLocation)}
          showsMyLocationButton
        >
          {userLocation && maxDistanceKm ? (
            <Circle
              center={{
                latitude: userLocation.lat,
                longitude: userLocation.lng,
              }}
              radius={maxDistanceKm * 1000}
              strokeColor={colors.primary}
              fillColor="rgba(185, 54, 43, 0.1)"
              strokeWidth={1.5}
            />
          ) : null}

          {vendors
            .filter((v) => v.latitude !== null && v.longitude !== null)
            .map((vendor) => (
              <Marker
                key={vendor.id}
                coordinate={{
                  latitude: Number(vendor.latitude),
                  longitude: Number(vendor.longitude),
                }}
                title={vendor.name?.trim()}
                description={`${vendor.active_deals_count} active deal(s)`}
                pinColor={
                  activeSelection?.id === vendor.id ? colors.primary : colors.textMuted
                }
                onPress={() =>
                  setSelectionState({
                    forInitialId: normalizedInitialId,
                    vendorId: String(vendor.id),
                  })
                }
              />
            ))}
        </MapView>
      </View>

      {vendors.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No stores match your current filters in this radius.</Text>
        </View>
      ) : null}

      <VendorPreviewCard
        vendor={activeSelection}
        onSelectVendor={onSelectVendor}
      />

      {activeSelection ? (
        <View style={styles.storeDealsSection}>
          <Text style={styles.storeDealsHeading}>
            Deals at {activeSelection.name?.trim()} (
            {
              deals.filter(
                (d) =>
                  String(d.vendor_id || d.vendor?.id || "") ===
                  String(activeSelection.id),
              ).length
            }
            )
          </Text>
          {deals.filter(
            (d) =>
              String(d.vendor_id || d.vendor?.id || "") ===
              String(activeSelection.id),
          ).length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No deals match your current filters at this store.
              </Text>
            </View>
          ) : (
            <DealGrid
              deals={deals.filter(
                (d) =>
                  String(d.vendor_id || d.vendor?.id || "") ===
                  String(activeSelection.id),
              )}
              onPressDeal={onPressDeal}
              preferences={preferences}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  mapContainer: {
    height: 320,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  nativeMap: { flex: 1 },
  storeDealsSection: { marginTop: spacing.md },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  storeDealsHeading: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    marginBottom: spacing.sm,
  },
});
