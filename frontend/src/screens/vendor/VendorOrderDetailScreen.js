// One order for the vendor: customer, item, price, times, and what can still
// be done with it. A waiting order is completed with the customer's code
// (Verify a claim) or cancelled here. Finished orders cannot change.
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import StatusBadge from '../../components/StatusBadge';
import SectionCard from '../../components/profile/SectionCard';
import { formatOrderDate } from '../../components/orders/OrderCard';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { useApiData } from '../../lib/useApiData';
import { formatRM } from '../../lib/useImpact';
import { colors, spacing, tints } from '../../theme';

const ACCOUNT_TYPE = { verified_student: 'Verified Student', public: 'Public User' };

function Row({ label, value, strong }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, strong && styles.strong]}>{value}</Text>
    </View>
  );
}

export default function VendorOrderDetailScreen({ navigation, route }) {
  const { data, loading, error, reload } = useApiData(`/users/me/shop-orders/${route.params.id}`);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const order = data?.order;

  // Takes the order as an argument: the React Compiler reads values a handler
  // uses early, which would crash while the order is still loading.
  async function handleCancel(target) {
    const confirmed = await confirmAction({
      title: 'Cancel this order?',
      message: `${target.customer.name} will no longer be able to collect "${target.deal_title}". This cannot be undone.`,
      confirmText: 'Cancel order',
      destructive: true,
    });
    if (!confirmed) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiRequest(`/users/me/shop-orders/${target.id}/cancel`, { method: 'POST' });
    } catch (err) {
      setActionError(err.message);
    }
    await reload(); // also after an error: the order may have just been collected
    setBusy(false);
  }

  if (!order) {
    return (
      <Screen>
        <MessageBanner type="error" message={error} />
        {error ? <PrimaryButton title="Try again" variant="secondary" onPress={reload} /> : null}
        {loading && !error ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : null}
      </Screen>
    );
  }

  return (
    <Screen onRefresh={reload} refreshing={false}>
      <MessageBanner type="error" message={actionError} />
      <SectionCard
        title={order.deal_title}
        subtitle={`Order #${order.reference}`}
        icon="receipt-text-outline"
        right={<StatusBadge type="vendorOrder" value={order.status} />}
      >
        {order.shop_name ? <Row label="Shop" value={order.shop_name} /> : null}
        <Row label="Original price" value={formatRM(order.original_price)} />
        <Row label="Munchi discount" value={`- ${formatRM(order.discount)}`} />
        <Row label={order.status === 'completed' ? 'Customer paid' : 'Customer pays'} value={formatRM(order.price)} strong />
      </SectionCard>

      <SectionCard title="Customer" icon="account-outline" tint={tints.sand}>
        <Row label="Name" value={order.customer.name} />
        <Row label="Account type" value={ACCOUNT_TYPE[order.customer.account_type] ?? '-'} />
        <Text style={styles.note}>Contact details are kept private by Munchi.</Text>
      </SectionCard>

      <SectionCard title="Timeline" icon="timeline-clock-outline" tint={tints.sand}>
        <Row label="Ordered" value={formatOrderDate(order.ordered_at)} />
        {order.status === 'reserved' ? <Row label="Collect before" value={formatOrderDate(order.expires_at)} /> : null}
        {order.status === 'completed' ? <Row label="Collected" value={formatOrderDate(order.completed_at)} /> : null}
        {order.status === 'cancelled' ? <Row label="Cancelled" value={formatOrderDate(order.cancelled_at)} /> : null}
        {order.status === 'expired' ? <Row label="Expired" value={formatOrderDate(order.expires_at)} /> : null}
      </SectionCard>

      {order.status === 'reserved' ? (
        <>
          <PrimaryButton title="Complete with customer's code" onPress={() => navigation.navigate('VerifyClaim')} disabled={busy} />
          <PrimaryButton title="Cancel order" variant="secondary" onPress={() => handleCancel(order)} loading={busy} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 5 },
  label: { fontSize: 14, color: colors.textMuted },
  value: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.text, textAlign: 'right' },
  strong: { fontSize: 17, fontWeight: '800', color: colors.primaryDark },
  note: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm },
});
