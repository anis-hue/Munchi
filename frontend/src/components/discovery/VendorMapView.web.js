// 3.2 Interactive Map & Vendor Location (Web implementation).
// Renders a real zoomable/pannable street map via Leaflet inside an iframe
// with clickable vendor pins, user GPS marker, search radius circle,
// store preview card, and matching deals for the selected store.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import DealCard from './DealCard';
import VendorPreviewCard from './VendorPreviewCard';
import { colors, spacing } from '../../theme';

function buildMapHtml({ vendors, userLocation, initialSelectedId, maxDistanceKm }) {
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
    initialSelectedId,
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
      border: 2px solid #B9362B; border-radius: 999px;
      padding: 4px 10px; font-size: 12px; font-weight: 700;
      box-shadow: 0 3px 10px rgba(0,0,0,0.2);
      white-space: nowrap; cursor: pointer;
      transform: translate(-50%, -50%);
    }
    .munchi-pin.selected {
      background: #B9362B; color: #ffffff; border-color: #6E1F18;
      transform: translate(-50%, -50%) scale(1.08);
    }
    .munchi-pin .badge {
      background: #F8E1DE; color: #8E2820;
      border-radius: 999px; padding: 1px 6px; font-size: 11px; font-weight: 800;
    }
    .munchi-pin.selected .badge { background: #ffffff; color: #B9362B; }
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
          color: '#B9362B',
          fillColor: '#D9695F',
          fillOpacity: 0.1,
          weight: 1.5,
          dashArray: '6 4'
        }).addTo(map);
      }
    }

    const markersById = {};
    function makePinIcon(v, isSelected) {
      const safeName = v.name.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return L.divIcon({
        className: '',
        html: '<div class="munchi-pin ' + (isSelected ? 'selected' : '') + '"><span>' + safeName + '</span><span class="badge">' + v.count + '</span></div>',
      });
    }

    function applySelected(selectedId) {
      DATA.vendors.forEach((v) => {
        const marker = markersById[v.id];
        if (marker) {
          marker.setIcon(makePinIcon(v, v.id === selectedId));
          marker.setZIndexOffset(v.id === selectedId ? 1000 : 0);
        }
      });
    }

    DATA.vendors.forEach((v) => {
      const pos = [v.lat, v.lng];
      bounds.push(pos);
      const marker = L.marker(pos, { icon: makePinIcon(v, v.id === DATA.initialSelectedId) }).addTo(map);
      markersById[v.id] = marker;
      marker.on('click', () => {
        applySelected(v.id);
        window.parent.postMessage({ type: 'munchi:selectVendor', vendorId: v.id }, '*');
      });
    });

    window.addEventListener('message', (event) => {
      if (event && event.data && event.data.type === 'munchi:highlightVendor') {
        applySelected(event.data.vendorId);
      }
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 17 });
    }
  </script>
</body>
</html>`;
}

export default function VendorMapView({
  vendors,
  deals = [],
  userLocation,
  maxDistanceKm,
  onSelectVendor,
  onPressDeal,
  initialVendorId,
}) {
  const iframeRef = useRef(null);
  const [selectionState, setSelectionState] = useState({
    forInitialId: initialVendorId ? String(initialVendorId) : null,
    vendorId: null,
  });

  const normalizedInitialId = initialVendorId ? String(initialVendorId) : null;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleMessage = (event) => {
      if (event?.data?.type === 'munchi:selectVendor' && event.data.vendorId) {
        setSelectionState({
          forInitialId: normalizedInitialId,
          vendorId: String(event.data.vendorId),
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [normalizedInitialId]);

  const selectedVendorId =
    selectionState.forInitialId === normalizedInitialId && selectionState.vendorId
      ? selectionState.vendorId
      : normalizedInitialId;

  const activeSelection = useMemo(() => {
    if (!vendors.length) return null;
    if (selectedVendorId) {
      const found = vendors.find((v) => String(v.id) === selectedVendorId);
      if (found) return found;
    }
    return vendors[0];
  }, [vendors, selectedVendorId]);

  const activeSelectionId = activeSelection?.id ? String(activeSelection.id) : null;

  // Keep the Leaflet marker highlight synced without reloading the iframe.
  useEffect(() => {
    if (!activeSelectionId) return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'munchi:highlightVendor', vendorId: activeSelectionId },
      '*'
    );
  }, [activeSelectionId]);

  const mapHtml = useMemo(
    () =>
      buildMapHtml({
        vendors,
        userLocation,
        initialSelectedId: normalizedInitialId || (vendors[0]?.id ? String(vendors[0].id) : null),
        maxDistanceKm,
      }),
    [vendors, userLocation, normalizedInitialId, maxDistanceKm]
  );

  const selectedDeals = useMemo(() => {
    if (!activeSelectionId) return [];
    return deals.filter(
      (deal) => String(deal.vendor_id || deal.vendor?.id || '') === activeSelectionId
    );
  }, [deals, activeSelectionId]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.mapFrameWrap}>
        <iframe
          ref={iframeRef}
          title="Munchi Nearby Stores Map"
          srcDoc={mapHtml}
          style={{ width: '100%', height: 320, border: 'none', display: 'block' }}
        />
      </View>

      {vendors.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No stores with active deals in this radius.</Text>
        </View>
      ) : null}

      <VendorPreviewCard vendor={activeSelection} onSelectVendor={onSelectVendor} />

      {activeSelection ? (
        <View style={styles.storeDealsSection}>
          <Text style={styles.storeDealsHeading}>
            Deals at {activeSelection.name?.trim()} ({selectedDeals.length})
          </Text>
          {selectedDeals.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No deals match your current search/category filter at this store.
              </Text>
            </View>
          ) : (
            selectedDeals.map((deal) => (
              <DealCard
                key={deal.id}
                deal={deal}
                onPressDeal={onPressDeal}
                onPressVendor={onSelectVendor}
              />
            ))
          )}
        </View>
      ) : null}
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
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  storeDealsSection: { marginTop: spacing.md },
  storeDealsHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
});
