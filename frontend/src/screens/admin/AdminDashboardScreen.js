// Admin tab 1, Dashboard: platform totals, what needs attention, and charts
// for a chosen period. Users, vendors and deals have their own tabs.
// All numbers come from GET /admin/overview (real Supabase rows); the
// backend answers it only to administrators.
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router'; // Expo Router's own copy: the @react-navigation one finds no navigator here
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Screen from '../../components/Screen';
import MunchiHeader from '../../components/MunchiHeader';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import SectionCard from '../../components/profile/SectionCard';
import MenuRow from '../../components/profile/MenuRow';
import StatCard, { StatGrid } from '../../components/profile/StatCard';
import BarChart from '../../components/charts/BarChart';
import BreakdownBars from '../../components/charts/BreakdownBars';
import PageHeader from '../../components/layout/PageHeader';
import { Columns, useWide } from '../../components/layout/Responsive';
import { useApiData } from '../../lib/useApiData';
import { formatRM } from '../../lib/useImpact';
import { DEAL_STATUS_ITEMS, RANGE_OPTIONS, ROLE_ITEMS, toBars, withValues } from '../../lib/reports';
import { colors, radius, shadow, spacing, tints } from '../../theme';

function AttentionCard({ icon, count, label, tint, onPress }) {
  const active = count > 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.attention,
        { backgroundColor: active ? tint.bg : colors.surface },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${count}`}
    >
      <MaterialCommunityIcons name={icon} size={20} color={active ? tint.fg : colors.textMuted} />
      <Text style={[styles.attentionCount, { color: active ? tint.fg : colors.text }]}>{count}</Text>
      <Text style={styles.attentionLabel}>{label}</Text>
    </Pressable>
  );
}

export default function AdminDashboardScreen({ navigation }) {
  const [days, setDays] = useState(7);
  const { data, loading, error, reload } = useApiData(`/admin/overview?days=${days}`);
  const [refreshing, setRefreshing] = useState(false);
  const firstFocus = useRef(true);

  // Reload whenever the dashboard is shown again (e.g. after approving requests).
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

  const wide = useWide();
  const perBar = data?.range.bucket === 'week' ? 'Per week' : 'Per day';
  const rangeLabel = RANGE_OPTIONS.find((option) => option.value === days)?.label.toLowerCase();

  return (
    <Screen edges={['top', 'bottom']} top={<MunchiHeader />} wide onRefresh={handleRefresh} refreshing={refreshing}>
      <PageHeader title="Dashboard" subtitle="The whole Munchi platform at a glance" />
      <MessageBanner type="error" message={error} />
      {error && !data ? <PrimaryButton title="Try again" variant="secondary" onPress={reload} /> : null}
      {loading && !data ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : null}

      {data ? (
        <>
          <View style={styles.hero}>
            {[
              { label: 'Registered users', value: data.users.total },
              { label: 'Vendor shops', value: data.vendors.total },
              { label: 'Active deals', value: data.deals.counts.active },
              { label: 'Transactions', value: data.orders.transactions_total },
            ].map((figure) => (
              <View key={figure.label} style={styles.heroItem}>
                <Text style={styles.heroValue}>{figure.value}</Text>
                <Text style={styles.heroLabel}>{figure.label}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.heading}>Needs attention</Text>
          <View style={styles.attentionRow}>
            <AttentionCard
              icon="account-clock-outline"
              count={data.verifications.counts.pending}
              label="Verifications waiting"
              tint={tints.amber}
              onPress={() => navigation.navigate('AdminVerifications')}
            />
            <AttentionCard
              icon="storefront-outline"
              count={data.vendors.counts.pending}
              label="Shops to approve"
              tint={tints.brand}
              onPress={() => navigation.navigate('AdminShopRequests')}
            />
            <AttentionCard
              icon="account-cancel-outline"
              count={data.users.suspended}
              label="Suspended accounts"
              tint={tints.red}
              onPress={() => navigation.navigate('AdminUsers')}
            />
          </View>

          <FilterChips options={RANGE_OPTIONS} value={days} onChange={setDays} />

          <SectionCard title="Platform activity" subtitle={`In the ${rangeLabel}`} icon="view-dashboard-outline">
            <StatGrid four={wide}>
              <StatCard icon="account-plus-outline" value={data.users.new_in_range} label="New accounts" tint={tints.sand} />
              <StatCard icon="food-variant" value={data.orders.meals_rescued} label="Meals rescued" tint={tints.green} />
              <StatCard
                icon="piggy-bank-outline"
                value={formatRM(data.orders.money_saved)}
                label="Saved by customers"
                tint={tints.rose}
              />
              <StatCard icon="cash-multiple" value={formatRM(data.orders.revenue)} label="Paid to vendors" tint={tints.brand} />
            </StatGrid>
          </SectionCard>

          <Columns>
            <SectionCard title="Completed orders" subtitle={`${perBar} · tap a bar`} icon="chart-bar" tint={tints.green}>
              <BarChart
                data={toBars(data.series.completed_orders, data.range.bucket)}
                formatValue={(value) => `${value} ${value === 1 ? 'order' : 'orders'}`}
                emptyText="No orders were completed in this period."
              />
            </SectionCard>
            <SectionCard title="New accounts" subtitle={`${perBar} · tap a bar`} icon="account-plus-outline" tint={tints.sand}>
              <BarChart
                data={toBars(data.series.signups, data.range.bucket)}
                formatValue={(value) => `${value} new ${value === 1 ? 'account' : 'accounts'}`}
                emptyText="No new accounts in this period."
              />
            </SectionCard>
          </Columns>

          <Columns>
            <SectionCard title="Users by role" icon="account-group-outline" tint={tints.sand}>
              <BreakdownBars items={withValues(ROLE_ITEMS, data.users.by_role)} />
            </SectionCard>
            <SectionCard title="Deals by status" subtitle={`${data.deals.total} in total`} icon="tag-multiple-outline">
              <BreakdownBars items={withValues(DEAL_STATUS_ITEMS, data.deals.counts)} />
            </SectionCard>
          </Columns>
        </>
      ) : null}

      <SectionCard title="More detail" icon="chart-box-outline" tint={tints.grey}>
        <MenuRow
          icon="chart-box-outline"
          tint={tints.green}
          label="Reports & analytics"
          subtitle="Users, orders, shops and verification in detail"
          onPress={() => navigation.navigate('AdminReports')}
        />
        <MenuRow
          icon="history"
          tint={tints.grey}
          label="Activity log"
          subtitle="Every change made by administrators"
          onPress={() => navigation.navigate('AdminActivity')}
          last
        />
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.raised,
  },
  heroItem: { flexGrow: 1, flexBasis: 130 },
  heroValue: { fontSize: 28, fontWeight: '900', color: '#FFFFFF' },
  heroLabel: { fontSize: 13, fontWeight: '600', color: colors.primarySoft, marginTop: 2 },
  loader: { marginVertical: spacing.xl },
  heading: { fontSize: 13, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', marginBottom: spacing.sm },
  attentionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  attention: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 2,
    gap: 2,
  },
  pressed: { opacity: 0.7 },
  attentionCount: { fontSize: 22, fontWeight: '800' },
  attentionLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
});
