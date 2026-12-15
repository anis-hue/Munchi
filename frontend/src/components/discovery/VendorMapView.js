// 3.2 Interactive Map & Vendor Location (Native iOS / Android with Google Maps).
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import VendorPreviewCard from './VendorPreviewCard';
import { colors, spacing } from '../../theme';

export default function VendorMapView({ vendors, userLocation, maxDistanceKm, onSelectVendor }) {
  const [selectedVendorId, setSelectedVendorId] = useState(null);

  const activeSelection = useMemo(() => {
    if (!vendors.length) return null;
    if (selectedVendorId) {
      const found = vendors.find((v) => v.id === selectedVendorId);
      if (found) return found;
    }
    return vendors[0];
  }, [vendors, selectedVendorId]);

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
          style={styles.nativeMap}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          initialRegion={initialRegion}
          showsUserLocation={Boolean(userLocation)}
          showsMyLocationButton
        >
          {userLocation && maxDistanceKm ? (
            <Circle
              center={{ latitude: userLocation.lat, longitude: userLocation.lng }}
              radius={maxDistanceKm * 1000}
              strokeColor={colors.primary}
              fillColor="rgba(234, 88, 12, 0.1)"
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
                pinColor={activeSelection?.id === vendor.id ? colors.primary : '#2563EB'}
                onPress={() => setSelectedVendorId(vendor.id)}
              />
            ))}
        </MapView>
      </View>

      <VendorPreviewCard vendor={activeSelection} onSelectVendor={onSelectVendor} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  mapContainer: {
    height: 360,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  nativeMap: { flex: 1 },
});
