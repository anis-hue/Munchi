// Card displaying a discovered surplus/near-expiry food deal with store & distance info.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDistance, formatPrice } from '../../services/discoveryApi';
import { colors, spacing } from '../../theme';

export default function DealCard({ deal, onPressVendor }) {
  const vendor = deal.vendor;
  const distanceLabel = formatDistance(deal.distance_km);
  const discount = Math.round(Number(deal.discount_pct || 0));

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.categoryPill}>
          <Text style={styles.categoryText}>{deal.category}</Text>
        </View>
        {discount > 0 ? (
          <View style={styles.discountPill}>
            <Text style={styles.discountText}>-{discount}%</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.title}>{deal.title}</Text>

      {vendor ? (
        <Pressable
          onPress={() => onPressVendor?.(vendor)}
          disabled={!onPressVendor}
          accessibilityRole={onPressVendor ? 'button' : 'text'}
          style={styles.vendorRow}
        >
          <Text style={styles.vendorName}>
            {vendor.name?.trim()} {vendor.category ? `• ${vendor.category}` : ''}
          </Text>
          {distanceLabel ? <Text style={styles.distanceText}>{distanceLabel}</Text> : null}
        </Pressable>
      ) : null}

      <View style={styles.priceRow}>
        <View style={styles.prices}>
          <Text style={styles.currentPrice}>{formatPrice(deal.current_price)}</Text>
          {deal.original_price > deal.current_price ? (
            <Text style={styles.originalPrice}>{formatPrice(deal.original_price)}</Text>
          ) : null}
        </View>
        <Text style={styles.stockText}>{deal.stock_quantity} left</Text>
      </View>

      <View style={styles.footerRow}>
        {deal.expiry_date ? (
          <Text style={styles.metaText}>Best before {deal.expiry_date}</Text>
        ) : (
          <Text style={styles.metaText}>Available today</Text>
        )}
        {deal.student_only ? (
          <View style={styles.studentPill}>
            <Text style={styles.studentText}>Student only</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  categoryPill: {
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  categoryText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  discountPill: {
    backgroundColor: '#FFEDD5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  discountText: { fontSize: 12, fontWeight: '800', color: colors.primaryDark },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  vendorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  vendorName: { fontSize: 14, fontWeight: '600', color: colors.primary, flex: 1, marginRight: spacing.sm },
  distanceText: { fontSize: 13, fontWeight: '700', color: colors.info },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: spacing.xs,
  },
  prices: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  currentPrice: { fontSize: 19, fontWeight: '800', color: colors.text },
  originalPrice: {
    fontSize: 14,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  stockText: { fontSize: 13, fontWeight: '700', color: colors.success },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  metaText: { fontSize: 12, color: colors.textMuted },
  studentPill: {
    backgroundColor: colors.infoBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  studentText: { fontSize: 11, fontWeight: '700', color: colors.info },
});
