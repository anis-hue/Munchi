// One order in the vendor's Orders Received list.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import StatusBadge from '../StatusBadge';
import { formatOrderDate } from './OrderCard';
import { formatRM } from '../../lib/useImpact';
import { colors, radius, shadow, spacing } from '../../theme';

function Meta({ icon, text }) {
  return (
    <View style={styles.meta}>
      <MaterialCommunityIcons name={icon} size={15} color={colors.textMuted} />
      <Text style={styles.metaText} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

export default function VendorOrderCard({ order, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${order.deal_title} for ${order.customer.name}, ${order.status_label}, ${formatRM(order.price)}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.top}>
        <Text style={styles.title} numberOfLines={1}>
          {order.deal_title}
        </Text>
        <StatusBadge type="vendorOrder" value={order.status} />
      </View>
      <Meta icon="account-outline" text={order.customer.name} />
      <Meta icon="clock-outline" text={`${formatOrderDate(order.ordered_at)} · #${order.reference}`} />
      <Text style={styles.price}>{formatRM(order.price)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
    gap: 5,
    ...shadow.card,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flex: 1, fontSize: 13, color: colors.textMuted },
  price: { fontSize: 16, fontWeight: '800', color: colors.primaryDark, marginTop: 2 },
});
