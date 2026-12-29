// The vendor's shop sections, shared by the Shop Performance tab (Performance,
// Sales) and the profile (ShopInfoCard). Every number comes from
// GET /users/me/shop-summary, which only answers to vendors and only counts
// shops they own (backend/routers/role_profile.py).
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import SectionCard from './SectionCard';
import StatCard, { StatGrid } from './StatCard';
import BarChart from '../charts/BarChart';
import PrimaryButton from '../PrimaryButton';
import StatusBadge from '../StatusBadge';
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

export function NoShopCard() {
  return (
    <SectionCard title="My shop" icon="storefront-outline">
      <Text style={styles.muted}>
        No shop is linked to your vendor account yet. Ask a Munchi administrator to link your shop, then your
        listings and sales will show here.
      </Text>
    </SectionCard>
  );
}

function ShopInfo({ summary }) {
  const { shops, account } = summary;
  return (
    <SectionCard
      title="My shop"
      subtitle={shops.length > 1 ? `${shops.length} shops linked to your account` : undefined}
      icon="storefront-outline"
      tint={tints.brand}
      right={<StatusBadge type="account" value={account.account_status} />}
    >
      {shops.map((shop, i) => (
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
      ))}
    </SectionCard>
  );
}

export function Performance({ summary }) {
  const p = summary.performance;
  return (
    <SectionCard
      title="Food rescued"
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
          tint={tints.sand}
        />
        <StatCard icon="tag-outline" value={p.active_listings} label="Active listings" tint={tints.brand} />
        <StatCard icon="package-variant" value={summary.listings.stock_left} label="Items on sale" tint={tints.rose} />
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

export function Sales({ summary }) {
  const s = summary.sales;
  return (
    <SectionCard title="Sales & revenue" subtitle="Paid at your counter for collected orders" icon="cash-multiple" tint={tints.amber}>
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

// Shown on the vendor's profile: the shop, with its loading and error states.
export function ShopInfoCard({ data, loading, error, onRetry }) {
  if (data) return data.shops.length ? <ShopInfo summary={data} /> : <NoShopCard />;
  if (!loading && !error) return null;
  return (
    <SectionCard title="My shop" icon="storefront-outline">
      {error ? (
        <>
          <Text style={styles.error}>{error}</Text>
          <PrimaryButton title="Try again" variant="secondary" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.lg },
  error: { fontSize: 14, color: colors.error, marginBottom: spacing.xs },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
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
});
