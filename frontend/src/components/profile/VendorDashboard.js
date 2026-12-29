// Vendor profile: shop info, performance, sales, listings and orders received.
// Every number comes from GET /users/me/shop-summary, which only answers to
// vendors and only counts shops they own (backend/routers/role_profile.py).
// Orders never show who placed them: the server does not send it.
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import SectionCard from './SectionCard';
import StatCard, { StatGrid } from './StatCard';
import MenuRow from './MenuRow';
import BarChart from '../charts/BarChart';
import PrimaryButton from '../PrimaryButton';
import StatusBadge from '../StatusBadge';
import { formatOrderDate } from '../orders/OrderCard';
import { formatRM } from '../../lib/useImpact';
import { categoryLabel } from '../../lib/shopCategory';
import { colors, radius, spacing, tints } from '../../theme';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayOf(isoDate) {
  // "2026-12-28" is a Malaysian calendar day; read it as a plain date.
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function percent(rate) {
  return rate == null ? '–' : `${Math.round(rate * 100)}%`;
}

function Pill({ label, tint, icon }) {
  return (
    <View style={[styles.pill, { backgroundColor: tint.bg }]}>
      {icon ? <MaterialCommunityIcons name={icon} size={13} color={tint.fg} /> : null}
      <Text style={[styles.pillText, { color: tint.fg }]}>{label}</Text>
    </View>
  );
}

function ShopInfo({ summary }) {
  const { shops, account } = summary;
  return (
    <SectionCard
      title="My shop"
      subtitle={shops.length > 1 ? `${shops.length} shops linked to your account` : undefined}
      icon="storefront-outline"
      tint={tints.orange}
      right={<StatusBadge type="account" value={account.account_status} />}
    >
      {shops.length === 0 ? (
        <Text style={styles.muted}>
          No shop is linked to your vendor account yet. Ask a Munchi administrator to link your shop, then
          your listings and sales will show here.
        </Text>
      ) : (
        shops.map((shop, i) => (
          <View key={shop.id} style={[styles.shop, i > 0 && styles.divider]}>
            <Text style={styles.shopName}>{shop.name}</Text>
            {shop.category ? <Text style={styles.muted}>{categoryLabel(shop.category)}</Text> : null}
            <View style={styles.pillRow}>
              <Pill
                label={shop.is_active ? 'Open on Munchi' : 'Hidden from students'}
                tint={shop.is_active ? tints.green : tints.grey}
                icon={shop.is_active ? 'check-circle-outline' : 'eye-off-outline'}
              />
              {shop.is_halal ? <Pill label="Halal" tint={tints.green} icon="food-halal" /> : null}
              {shop.created_at ? (
                <Pill label={`Since ${new Date(shop.created_at).getFullYear()}`} tint={tints.grey} />
              ) : null}
            </View>
          </View>
        ))
      )}
    </SectionCard>
  );
}

function Performance({ summary }) {
  const p = summary.performance;
  return (
    <SectionCard
      title="Shop performance"
      subtitle="Food saved from the bin through Munchi"
      icon="leaf"
      tint={tints.green}
    >
      <StatGrid>
        <StatCard icon="food-variant" value={p.meals_rescued} label="Meals rescued" tint={tints.green} />
        <StatCard
          icon="check-decagram-outline"
          value={percent(p.completion_rate)}
          label="Collected"
          hint="of finished claims"
          tint={tints.blue}
        />
        <StatCard icon="tag-outline" value={p.active_listings} label="Active listings" tint={tints.orange} />
        <StatCard icon="package-variant" value={summary.listings.stock_left} label="Items on sale" tint={tints.purple} />
      </StatGrid>
    </SectionCard>
  );
}

// Seven bars, one per day, height = revenue that day. Tap a bar for its numbers.
function WeekBars({ days }) {
  const data = days.map((d) => {
    const day = dayOf(d.date);
    return {
      key: d.date,
      axisLabel: WEEKDAY[day.getDay()].slice(0, 2),
      title: `${WEEKDAY[day.getDay()]} ${day.getDate()}`,
      value: d.revenue,
      items: d.items,
    };
  });
  return (
    <BarChart
      data={data}
      emptyText="No sales in the last 7 days."
      formatValue={(value, bar) => `${formatRM(value)} · ${bar.items} ${bar.items === 1 ? 'item' : 'items'} sold`}
    />
  );
}

function Sales({ summary }) {
  const s = summary.sales;
  return (
    <SectionCard title="Sales & earnings" subtitle="Paid at your counter for collected orders" icon="cash-multiple" tint={tints.amber}>
      <View style={styles.moneyRow}>
        <View style={styles.money}>
          <Text style={styles.moneyValue}>{formatRM(s.revenue_this_month)}</Text>
          <Text style={styles.muted}>This month</Text>
        </View>
        <View style={styles.money}>
          <Text style={styles.moneyValue}>{formatRM(s.revenue_total)}</Text>
          <Text style={styles.muted}>All time</Text>
        </View>
      </View>
      <View style={styles.moneyRow}>
        <View style={styles.money}>
          <Text style={styles.moneySmall}>{s.items_sold}</Text>
          <Text style={styles.muted}>Items sold</Text>
        </View>
        <View style={styles.money}>
          <Text style={styles.moneySmall}>{formatRM(s.average_order)}</Text>
          <Text style={styles.muted}>Average order</Text>
        </View>
        <View style={styles.money}>
          <Text style={styles.moneySmall}>{formatRM(s.discount_given)}</Text>
          <Text style={styles.muted}>Discount given</Text>
        </View>
      </View>
      <Text style={styles.subheading}>Last 7 days</Text>
      <WeekBars days={s.last_7_days} />
    </SectionCard>
  );
}

function Listings({ summary, onManage }) {
  const { counts, items, total } = summary.listings;
  return (
    <SectionCard
      title="My listings"
      subtitle={`${total} ${total === 1 ? 'deal' : 'deals'} · ${counts.active} active, ${counts.paused} paused, ${counts.sold_out} sold out`}
      icon="tag-multiple-outline"
      tint={tints.blue}
    >
      {items.length === 0 ? (
        <Text style={styles.muted}>You have not listed any deals yet.</Text>
      ) : (
        items.slice(0, 5).map((deal, i) => (
          <View key={deal.id} style={[styles.row, i > 0 && styles.divider]}>
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {deal.title}
              </Text>
              <Text style={styles.muted}>
                {formatRM(deal.current_price)} · {deal.stock_quantity} left · {deal.sold} sold
                {deal.student_only ? ' · students only' : ''}
              </Text>
            </View>
            <StatusBadge type="dealStatus" value={deal.status} />
          </View>
        ))
      )}
      <PrimaryButton title={total ? 'Manage deals' : 'Create your first deal'} variant="secondary" onPress={onManage} />
    </SectionCard>
  );
}

function OrdersReceived({ summary, onVerify }) {
  const { counts, recent, total } = summary.orders;
  return (
    <SectionCard
      title="Orders received"
      subtitle={`${total} ${total === 1 ? 'claim' : 'claims'} on your deals`}
      icon="receipt-text-outline"
      tint={tints.purple}
    >
      <View style={styles.pillRow}>
        <Pill label={`${counts.reserved} waiting`} tint={tints.blue} />
        <Pill label={`${counts.completed} completed`} tint={tints.green} />
        <Pill label={`${counts.cancelled} cancelled`} tint={tints.red} />
        <Pill label={`${counts.expired} expired`} tint={tints.grey} />
      </View>
      {recent.length === 0 ? (
        <Text style={[styles.muted, styles.spaced]}>No one has claimed your deals yet.</Text>
      ) : (
        recent.slice(0, 5).map((order, i) => (
          <View key={order.id} style={[styles.row, i === 0 ? styles.spaced : styles.divider]}>
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {order.deal_title}
              </Text>
              <Text style={styles.muted}>
                #{order.reference} · {formatOrderDate(order.ordered_at)} · {formatRM(order.price)}
              </Text>
            </View>
            <StatusBadge type="order" value={order.status} />
          </View>
        ))
      )}
      <PrimaryButton title="Verify a claim at the counter" onPress={onVerify} />
    </SectionCard>
  );
}

export default function VendorDashboard({ data, loading, error, onRetry, onManageDeals, onVerifyClaim }) {
  if (loading && !data) {
    return (
      <SectionCard title="My shop" icon="storefront-outline">
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </SectionCard>
    );
  }
  if (error && !data) {
    return (
      <SectionCard title="My shop" icon="storefront-outline">
        <Text style={styles.error}>{error}</Text>
        <PrimaryButton title="Try again" variant="secondary" onPress={onRetry} />
      </SectionCard>
    );
  }
  if (!data) return null;

  const hasShop = data.shops.length > 0;
  return (
    <>
      <ShopInfo summary={data} />
      {hasShop ? (
        <>
          <Performance summary={data} />
          <Sales summary={data} />
          <Listings summary={data} onManage={onManageDeals} />
          <OrdersReceived summary={data} onVerify={onVerifyClaim} />
        </>
      ) : (
        <SectionCard title="Vendor tools" icon="tools" tint={tints.grey}>
          <MenuRow icon="tag-edit-outline" label="Manage deals" onPress={onManageDeals} />
          <MenuRow icon="qrcode-scan" label="Verify a claim" onPress={onVerifyClaim} last />
        </SectionCard>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.lg },
  error: { fontSize: 14, color: colors.error, marginBottom: spacing.xs },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  spaced: { marginTop: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.sm, paddingTop: spacing.sm },
  shop: { gap: 2 },
  shopName: { fontSize: 17, fontWeight: '800', color: colors.text },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2, marginTop: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  pillText: { fontSize: 12, fontWeight: '700' },
  moneyRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  money: { flex: 1 },
  moneyValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  moneySmall: { fontSize: 16, fontWeight: '800', color: colors.text },
  subheading: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowMain: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
});
