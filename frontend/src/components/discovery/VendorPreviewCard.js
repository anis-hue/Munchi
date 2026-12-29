// Shared store preview card rendered below the interactive map.
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import PrimaryButton from '../PrimaryButton';
import { formatDistance, formatPrice } from '../../services/discoveryApi';
import { colors, spacing } from '../../theme';

export function formatCategoryLabel(raw) {
  if (!raw) return 'Store';
  return String(raw)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function openGoogleMapsDirections(vendor) {
  if (!vendor?.latitude || !vendor?.longitude) return;
  const url = `https://www.google.com/maps/dir/?api=1&destination=${vendor.latitude},${vendor.longitude}`;
  Linking.openURL(url);
}

export default function VendorPreviewCard({ vendor, onSelectVendor }) {
  if (!vendor) return null;

  const distanceText =
    vendor.distance_km === 0
      ? 'Right here'
      : vendor.distance_km !== null && vendor.distance_km !== undefined
        ? `${formatDistance(vendor.distance_km)} away`
        : null;

  return (
    <View style={styles.previewCard}>
      <View style={styles.previewTop}>
        <View style={styles.previewInfo}>
          <Text style={styles.previewName}>{vendor.name?.trim()}</Text>
          <Text style={styles.previewMeta}>
            {formatCategoryLabel(vendor.category)}
            {distanceText ? ` • ${distanceText}` : ''}
          </Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>
            {vendor.active_deals_count} deal{vendor.active_deals_count === 1 ? '' : 's'}
          </Text>
        </View>
      </View>

      <Text style={styles.previewSummary}>
        {vendor.active_deals_count > 0
          ? `From ${formatPrice(vendor.min_price)}${
              vendor.max_discount_pct
                ? ` • Up to ${Math.round(vendor.max_discount_pct)}% off`
                : ''
            }`
          : 'No active deals available right now.'}
      </Text>

      <View style={styles.actionRow}>
        <View style={styles.actionMain}>
          <PrimaryButton
            title="View store deals"
            onPress={() => onSelectVendor?.(vendor)}
          />
        </View>
        <Pressable
          onPress={() => openGoogleMapsDirections(vendor)}
          style={styles.directionsBtn}
          accessibilityRole="button"
        >
          <Text style={styles.directionsText}>Directions</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  previewCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  previewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  previewInfo: { flex: 1, marginRight: spacing.sm },
  previewName: { fontSize: 18, fontWeight: '800', color: colors.text },
  previewMeta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  countBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countBadgeText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  previewSummary: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionMain: { flex: 1 },
  directionsBtn: {
    marginTop: spacing.sm,
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.info,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.infoBg,
  },
  directionsText: { fontSize: 14, fontWeight: '700', color: colors.info },
});
