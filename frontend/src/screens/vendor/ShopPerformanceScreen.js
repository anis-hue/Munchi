// Vendor tab 1, Shop Performance: earnings, sales, results and insights.
// Every number comes from GET /users/me/shop-summary (real orders on the
// vendor's own shops); nothing here is estimated.
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Screen from '../../components/Screen';
import MunchiHeader from '../../components/MunchiHeader';
import MessageBanner from '../../components/MessageBanner';
import PrimaryButton from '../../components/PrimaryButton';
import SectionCard from '../../components/profile/SectionCard';
import MenuRow from '../../components/profile/MenuRow';
import BreakdownBars from '../../components/charts/BreakdownBars';
import PageHeader from '../../components/layout/PageHeader';
import { Columns } from '../../components/layout/Responsive';
import { NoShopCard, Performance, Sales } from '../../components/profile/VendorDashboard';
import { useApiData } from '../../lib/useApiData';
import { formatRM } from '../../lib/useImpact';
import { ORDER_STATUS_ITEMS, withValues } from '../../lib/reports';
import { colors, radius, shadow, spacing, tints } from '../../theme';

function EarningsHero({ sales }) {
  const week = sales.last_7_days.reduce((sum, day) => sum + day.revenue, 0);
  const figures = [
    { label: 'This month', value: formatRM(sales.revenue_this_month) },
    { label: 'Last 7 days', value: formatRM(week) },
    { label: 'Items sold', value: sales.items_sold },
  ];
  return (
    <View style={styles.hero}>
      <Text style={styles.heroLabel}>Total earnings</Text>
      <Text style={styles.heroValue}>{formatRM(sales.revenue_total)}</Text>
      <View style={styles.heroRow}>
        {figures.map((figure) => (
          <View key={figure.label} style={styles.heroItem}>
            <Text style={styles.heroSmall}>{figure.value}</Text>
            <Text style={styles.heroLabel}>{figure.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// Things worth acting on, worked out from the summary. Only true ones show.
function Insights({ data, navigation }) {
  const { listings, orders } = data;
  const soldOut = listings.counts.sold_out;
  const lowStock = listings.items.filter((d) => d.status === 'active' && d.stock_quantity > 0 && d.stock_quantity <= 2).length;
  const rows = [
    orders.counts.reserved > 0 && {
      icon: 'timer-sand',
      tint: tints.amber,
      label: `${orders.counts.reserved} ${orders.counts.reserved === 1 ? 'order is' : 'orders are'} waiting`,
      subtitle: 'Customers have 10 minutes to collect',
      to: 'VendorOrders',
    },
    soldOut > 0 && {
      icon: 'package-variant-remove',
      tint: tints.red,
      label: `${soldOut} ${soldOut === 1 ? 'deal is' : 'deals are'} sold out`,
      subtitle: 'Add stock to start selling again',
      to: 'ManageDeals',
    },
    lowStock > 0 && {
      icon: 'package-variant',
      tint: tints.amber,
      label: `${lowStock} ${lowStock === 1 ? 'deal has' : 'deals have'} 2 or fewer left`,
      subtitle: 'Restock before they sell out',
      to: 'ManageDeals',
    },
    listings.counts.active === 0 && {
      icon: 'tag-plus-outline',
      tint: tints.brand,
      label: 'You have no active deals',
      subtitle: 'Customers cannot order until a deal is active',
      to: 'ManageDeals',
    },
  ].filter(Boolean);

  return (
    <SectionCard title="Insights" subtitle="What to look at next" icon="lightbulb-on-outline" tint={tints.amber}>
      {rows.length === 0 ? (
        <Text style={styles.muted}>All good: stock is healthy and no orders are waiting.</Text>
      ) : (
        rows.map((row, i) => (
          <MenuRow
            key={row.label}
            icon={row.icon}
            tint={row.tint}
            label={row.label}
            subtitle={row.subtitle}
            onPress={() => navigation.navigate(row.to)}
            last={i === rows.length - 1}
          />
        ))
      )}
    </SectionCard>
  );
}

export default function ShopPerformanceScreen({ navigation }) {
  const { data, loading, error, reload } = useApiData('/users/me/shop-summary');
  const [refreshing, setRefreshing] = useState(false);
  const firstFocus = useRef(true);

  // Reload when coming back, e.g. after verifying an order.
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false; // the first load already happened
        return;
      }
      reload();
    }, [reload])
  );

  async function handleRefresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  const shopNames = data?.shops.map((shop) => shop.name).join(', ');

  return (
    <Screen edges={['top', 'bottom']} top={<MunchiHeader />} wide onRefresh={handleRefresh} refreshing={refreshing}>
      <PageHeader title="Shop Performance" subtitle={shopNames || 'Your sales and earnings on Munchi'} />
      <MessageBanner type="error" message={error} />
      {error && !data ? <PrimaryButton title="Try again" variant="secondary" onPress={reload} /> : null}
      {loading && !data ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : null}

      {data && data.shops.length === 0 ? <NoShopCard /> : null}
      {data && data.shops.length > 0 ? (
        <>
          <EarningsHero sales={data.sales} />
          <Columns>
            <View>
              <Performance summary={data} />
              <Insights data={data} navigation={navigation} />
            </View>
            <View>
              <Sales summary={data} />
            </View>
          </Columns>
          <Columns>
            <SectionCard title="Best sellers" subtitle="Collected orders, all time" icon="trophy-outline">
              {data.performance.top_deals.length === 0 ? (
                <Text style={styles.muted}>Your best selling deals show here after the first collected order.</Text>
              ) : (
                <BreakdownBars
                  showShare={false}
                  items={data.performance.top_deals.map((deal) => ({ key: deal.id, label: deal.title, value: deal.sold }))}
                  formatValue={(value) => `${value} sold`}
                />
              )}
            </SectionCard>
            <SectionCard
              title="Orders by status"
              subtitle={`${data.orders.total} ${data.orders.total === 1 ? 'order' : 'orders'} in total`}
              icon="chart-donut"
              tint={tints.sand}
            >
              <BreakdownBars items={withValues(ORDER_STATUS_ITEMS, data.orders.counts)} />
            </SectionCard>
          </Columns>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.raised,
  },
  heroLabel: { fontSize: 13, fontWeight: '600', color: colors.primarySoft },
  heroValue: { fontSize: 34, fontWeight: '900', color: '#FFFFFF', marginTop: 2 },
  heroRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.3)',
  },
  heroItem: { flex: 1 },
  heroSmall: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
});
