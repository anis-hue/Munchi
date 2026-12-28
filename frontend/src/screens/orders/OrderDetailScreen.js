// One order: deal, shop, price breakdown, savings, points, and a timeline.
// A reserved order can open its QR code (the claims module's Claim QR screen).
// Data: GET /users/me/orders/{id} (the backend only returns the user's own order).
import { useCallback, useEffect, useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import StatusBadge from '../../components/StatusBadge';
import SectionCard from '../../components/profile/SectionCard';
import { formatOrderDate } from '../../components/orders/OrderCard';
import { apiRequest } from '../../lib/api';
import { formatRM } from '../../lib/useImpact';
import { colors, radius, shadow, spacing, tints } from '../../theme';

function PriceRow({ label, value, strong, color }) {
  return (
    <View style={styles.priceRow}>
      <Text style={[styles.priceLabel, strong && styles.strong]}>{label}</Text>
      <Text style={[styles.priceValue, strong && styles.strong, color && { color }]}>{value}</Text>
    </View>
  );
}

function TimelineStep({ icon, label, time, tint, last }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepRail}>
        <View style={[styles.stepDot, { backgroundColor: tint.bg }]}>
          <MaterialCommunityIcons name={icon} size={16} color={tint.fg} />
        </View>
        {!last ? <View style={styles.stepLine} /> : null}
      </View>
      <View style={styles.stepText}>
        <Text style={styles.stepLabel}>{label}</Text>
        <Text style={styles.stepTime}>{time}</Text>
      </View>
    </View>
  );
}

export default function OrderDetailScreen({ navigation, orderId }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest(`/users/me/orders/${orderId}`);
      setOrder(data.order);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [orderId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (!order) {
    return (
      <Screen>
        {error ? (
          <>
            <Text style={styles.error}>{error}</Text>
            <PrimaryButton title="Try again" variant="secondary" onPress={load} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
        )}
      </Screen>
    );
  }

  // Timeline steps that actually happened, from the claim's own timestamps.
  const steps = [{ icon: 'cart-check', label: 'Order claimed', time: formatOrderDate(order.ordered_at), tint: tints.blue }];
  if (order.status === 'completed') {
    steps.push({ icon: 'check-decagram', label: 'Collected at the counter', time: formatOrderDate(order.completed_at), tint: tints.green });
  } else if (order.status === 'cancelled') {
    steps.push({ icon: 'close-circle-outline', label: 'Cancelled', time: formatOrderDate(order.cancelled_at), tint: tints.red });
  } else if (order.status === 'expired') {
    steps.push({ icon: 'timer-off-outline', label: 'Expired before collection', time: formatOrderDate(order.expires_at), tint: tints.grey });
  } else {
    steps.push({ icon: 'timer-sand', label: 'Collect before', time: formatOrderDate(order.expires_at), tint: tints.amber });
  }

  function showQr() {
    const claim = {
      id: order.id,
      qr_token: order.qr_token,
      backup_code: order.backup_code,
      locked_price: order.paid_price,
      expires_at: order.expires_at,
    };
    navigation.navigate('ClaimQR', { claim: JSON.stringify(claim), dealTitle: order.deal_title });
  }

  return (
    <Screen onRefresh={load} refreshing={false}>
      <View style={styles.hero}>
        {order.image_url ? (
          <Image source={{ uri: order.image_url }} style={styles.heroImage} />
        ) : (
          <View style={[styles.heroImage, styles.heroPlaceholder]}>
            <MaterialCommunityIcons name="food-outline" size={48} color={tints.orange.fg} />
          </View>
        )}
        <View style={styles.heroBody}>
          <StatusBadge type="order" value={order.status} />
          <Text style={styles.title}>{order.deal_title}</Text>
          <View style={styles.shopRow}>
            <MaterialCommunityIcons name="storefront-outline" size={16} color={colors.textMuted} />
            <Text style={styles.shop}>{order.vendor_name}</Text>
          </View>
        </View>
      </View>

      {order.status === 'reserved' && order.qr_token ? (
        <PrimaryButton title="Show QR code to collect" onPress={showQr} />
      ) : null}

      <SectionCard title="Price" icon="cash-multiple" tint={tints.orange} style={styles.section}>
        <PriceRow label="Original price" value={formatRM(order.original_price)} />
        <PriceRow label="Munchi discount" value={`- ${formatRM(order.saving)}`} color={tints.green.fg} />
        <View style={styles.divider} />
        <PriceRow
          label={order.status === 'completed' ? 'You paid' : 'Price to pay'}
          value={formatRM(order.paid_price)}
          strong
        />
        {order.status === 'completed' ? (
          <View style={styles.highlights}>
            <View style={[styles.highlight, { backgroundColor: tints.green.bg }]}>
              <Text style={[styles.highlightValue, { color: tints.green.fg }]}>{formatRM(order.saving)}</Text>
              <Text style={styles.highlightLabel}>You saved</Text>
            </View>
            <View style={[styles.highlight, { backgroundColor: tints.purple.bg }]}>
              <Text style={[styles.highlightValue, { color: tints.purple.fg }]}>+{order.points_earned}</Text>
              <Text style={styles.highlightLabel}>Points earned</Text>
            </View>
          </View>
        ) : null}
      </SectionCard>

      <SectionCard title="Order timeline" icon="timeline-clock-outline" tint={tints.blue}>
        {steps.map((step, index) => (
          <TimelineStep key={step.label} {...step} last={index === steps.length - 1} />
        ))}
        <Text style={styles.orderId}>Order ID: {order.id.slice(0, 8).toUpperCase()}</Text>
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl * 2 },
  error: { color: colors.error, fontSize: 14, marginBottom: spacing.sm },
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  heroImage: { width: '100%', height: 170 },
  heroPlaceholder: { backgroundColor: tints.orange.bg, alignItems: 'center', justifyContent: 'center' },
  heroBody: { padding: spacing.md, gap: 6 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shop: { fontSize: 14, color: colors.textMuted },
  section: { marginTop: spacing.md },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  priceLabel: { fontSize: 14, color: colors.textMuted },
  priceValue: { fontSize: 14, color: colors.text, fontWeight: '600' },
  strong: { fontSize: 16, fontWeight: '800', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  highlights: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  highlight: { flex: 1, borderRadius: radius.md, padding: spacing.sm + 4, alignItems: 'center' },
  highlightValue: { fontSize: 18, fontWeight: '900' },
  highlightLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  step: { flexDirection: 'row', gap: spacing.sm + 4 },
  stepRail: { alignItems: 'center' },
  stepDot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepLine: { width: 2, flex: 1, minHeight: 16, backgroundColor: colors.border, marginVertical: 2 },
  stepText: { flex: 1, paddingBottom: spacing.md },
  stepLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  stepTime: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  orderId: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
});
