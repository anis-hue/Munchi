// 3.2 Interactive Map & Vendor Location (Web implementation).
// Renders a real zoomable/pannable street map via Leaflet inside an iframe
// with clickable vendor pins, user GPS marker, search radius circle, and
// direct Google Maps directions.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import VendorPreviewCard from './VendorPreviewCard';
import { colors, spacing } from '../../theme';

function buildMapHtml({ vendors, userLocation, selectedId, maxDistanceKm }) {
  const payload = JSON.stringify({
    vendors: vendors
      .filter((v) => v.latitude !== null && v.longitude !== null)
      .map((v) => ({
        id: v.id,
        name: (v.name || 'Store').trim(),
        lat: Number(v.latitude),
        lng: Number(v.longitude),
        count: v.active_deals_count || 0,
      })),
    userLocation: userLocation
      ? { lat: Number(userLocation.lat), lng: Number(userLocation.lng) }
      : null,
    selectedId,
    maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : null,
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: system-ui, -apple-system, sans-serif; }
    .munchi-pin {
      display: inline-flex; align-items: center; gap: 5px;
      background: #ffffff; color: #1f2937;
      border: 2px solid #ea580c; border-radius: 999px;
      padding: 4px 10px; font-size: 12px; font-weight: 700;
      box-shadow: 0 3px 10px rgba(0,0,0,0.2);
      white-space: nowrap; cursor: pointer;
      transform: translate(-50%, -50%);
    }
    .munchi-pin.selected {
      background: #ea580c; color: #ffffff; border-color: #9a3412;
      transform: translate(-50%, -50%) scale(1.08);
    }
    .munchi-pin .badge {
      background: #ffedd5; color: #c2410c;
      border-radius: 999px; padding: 1px 6px; font-size: 11px; font-weight: 800;
    }
    .munchi-pin.selected .badge { background: #ffffff; color: #ea580c; }
    .user-dot {
      width: 16px; height: 16px; border-radius: 50%;
      background: #2563eb; border: 3px solid #ffffff;
      box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.25);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const DATA = ${payload};
    const defaultCenter = DATA.userLocation
      ? [DATA.userLocation.lat, DATA.userLocation.lng]
      : DATA.vendors.length
        ? [DATA.vendors[0].lat, DATA.vendors[0].lng]
        : [5.3558, 100.3019];

    const map = L.map('map', { zoomControl: true }).setView(defaultCenter, 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const bounds = [];
    if (DATA.userLocation) {
      const uLatLng = [DATA.userLocation.lat, DATA.userLocation.lng];
      bounds.push(uLatLng);
      L.marker(uLatLng, {
        icon: L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] })
      }).addTo(map).bindTooltip('You are here', { direction: 'top' });

      if (DATA.maxDistanceKm) {
        L.circle(uLatLng, {
          radius: DATA.maxDistanceKm * 1000,
          color: '#ea580c',
          fillColor: '#fb923c',
          fillOpacity: 0.1,
          weight: 1.5,
          dashArray: '6 4'
        }).addTo(map);
      }
    }

    DATA.vendors.forEach((v) => {
      const pos = [v.lat, v.lng];
      bounds.push(pos);
      const isSelected = v.id === DATA.selectedId;
      const safeName = v.name.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const icon = L.divIcon({
        className: '',
        html: '<div class="munchi-pin ' + (isSelected ? 'selected' : '') + '"><span>' + safeName + '</span><span class="badge">' + v.count + '</span></div>',
      });
      const marker = L.marker(pos, { icon }).addTo(map);
      marker.on('click', () => {
        window.parent.postMessage({ type: 'munchi:selectVendor', vendorId: v.id }, '*');
      });
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 17 });
    }
  </script>
</body>
</html>`;
}

export default function VendorMapView({ vendors, userLocation, maxDistanceKm, onSelectVendor }) {
  const [selectedVendorId, setSelectedVendorId] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleMessage = (event) => {
      if (event?.data?.type === 'munchi:selectVendor' && event.data.vendorId) {
        setSelectedVendorId(event.data.vendorId);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const activeSelection = useMemo(() => {
    if (!vendors.length) return null;
    if (selectedVendorId) {
      const found = vendors.find((v) => v.id === selectedVendorId);
      if (found) return found;
    }
    return vendors[0];
  }, [vendors, selectedVendorId]);

  const mapHtml = useMemo(
    () =>
      buildMapHtml({
        vendors,
        userLocation,
        selectedId: activeSelection?.id || null,
        maxDistanceKm,
      }),
    [vendors, userLocation, activeSelection?.id, maxDistanceKm]
  );

  return (
    <View style={styles.wrapper}>
      <View style={styles.mapFrameWrap}>
        <iframe
          title="Munchi Nearby Stores Map"
          srcDoc={mapHtml}
          style={{ width: '100%', height: 380, border: 'none', display: 'block' }}
        />
      </View>

      {vendors.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No stores with active deals in this radius.</Text>
        </View>
      ) : null}

      <VendorPreviewCard vendor={activeSelection} onSelectVendor={onSelectVendor} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  mapFrameWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#E5E7EB',
    marginBottom: spacing.md,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  emptyText: { fontSize: 14, color: colors.textMuted },
});
