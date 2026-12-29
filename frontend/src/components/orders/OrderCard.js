// One order in the My Orders list: photo, deal, shop, date, prices, status.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import StatusBadge from '../StatusBadge';
import { formatRM } from '../../lib/useImpact';
import { colors, radius, shadow, spacing, tints } from '../../theme';

export function formatOrderDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function OrderCard({ order, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${order.deal_title} from ${order.vendor_name}, ${order.status_label}, paid ${formatRM(order.paid_price)}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
    >
      {order.image_url ? (
        <Image source={{ uri: order.image_url }} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.photoPlaceholder]}>
          <MaterialCommunityIcons name="food-outline" size={28} color={tints.orange.fg} />
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={styles.title} numberOfLines={1}>
            {order.deal_title}
          </Text>
          <StatusBadge type="order" value={order.status} />
        </View>
        <View style={styles.meta}>
          <MaterialCommunityIcons name="storefront-outline" size={14} color={colors.textMuted} />
          <Text style={styles.metaText} numberOfLines={1}>
            {order.vendor_name}
          </Text>
        </View>
        <Text style={styles.metaText}>{formatOrderDate(order.ordered_at)}</Text>

        <View style={styles.priceRow}>
          <Text style={styles.paid}>{formatRM(order.paid_price)}</Text>
          {order.original_price > order.paid_price ? (
            <Text style={styles.original}>{formatRM(order.original_price)}</Text>
          ) : null}
          {order.status === 'completed' && order.saving > 0 ? (
            <Text style={styles.saving}>Saved {formatRM(order.saving)}</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.sm + 4,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm + 4,
    marginBottom: spacing.sm + 4,
    ...shadow.card,
  },
  photo: { width: 76, height: 76, borderRadius: radius.md },
  photoPlaceholder: { backgroundColor: tints.orange.bg, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 3 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginTop: 2, flexWrap: 'wrap' },
  paid: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  original: { fontSize: 13, color: colors.textMuted, textDecorationLine: 'line-through' },
  saving: { fontSize: 12, fontWeight: '700', color: tints.green.fg },
});
