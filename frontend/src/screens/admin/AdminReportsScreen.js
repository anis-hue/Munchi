// Admin > Reports & analytics: users, orders, shops and verification for a
// chosen period, with charts, and a plain-text summary to share.
// Data: GET /admin/overview?days= (admins only, real Supabase rows).
import { useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import SectionCard from '../../components/profile/SectionCard';
import StatCard, { StatGrid } from '../../components/profile/StatCard';
import BarChart from '../../components/charts/BarChart';
import BreakdownBars from '../../components/charts/BreakdownBars';
import { useApiData } from '../../lib/useApiData';
import { formatRM } from '../../lib/useImpact';
import {
  ORDER_STATUS_ITEMS,
  RANGE_OPTIONS,
  ROLE_ITEMS,
  percent,
  shortDate,
  toBars,
  withValues,
} from '../../lib/reports';
import { colors, spacing, tints } from '../../theme';

const DEAL_ITEMS = [
  { key: 'active', label: 'Active', color: colors.success },
  { key: 'paused', label: 'Paused', color: '#D97706' },
  { key: 'sold_out', label: 'Sold out', color: colors.error },
  { key: 'expired', label: 'Expired', color: '#9CA3AF' },
];
const APPROVAL_ITEMS = [
  { key: 'approved', label: 'Approved', color: colors.success },
  { key: 'pending', label: 'Pending', color: '#D97706' },
  { key: 'rejected', label: 'Rejected', color: colors.error },
];

function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function reportText(d) {
  const lines = [
    `Munchi report: ${shortDate(d.range.start)} – ${shortDate(d.range.end)} (${d.range.days} days)`,
    '',
    `Users: ${d.users.total} (${d.users.by_role.student} students, ${d.users.by_role.vendor} vendors, ${d.users.by_role.admin} admins)`,
    `New accounts: ${d.users.new_in_range} · Verified students: ${d.users.verified_students} · Suspended: ${d.users.suspended}`,
    '',
    `Claims: ${d.orders.total} · Completed: ${d.orders.counts.completed} · Cancelled: ${d.orders.counts.cancelled} · Expired: ${d.orders.counts.expired}`,
    `Collected: ${percent(d.orders.completion_rate)} of finished claims`,
    `Meals rescued: ${d.orders.meals_rescued} · Saved by students: ${formatRM(d.orders.money_saved)} · Paid to vendors: ${formatRM(d.orders.revenue)}`,
    '',
    `Shops: ${d.vendors.total} (${d.vendors.visible} visible, ${d.vendors.counts.pending} pending approval)`,
    `Deals: ${d.deals.total} (${d.deals.counts.active} active)`,
    ...d.top_shops.map((s, i) => `  ${i + 1}. ${s.name}: ${plural(s.orders, 'order')}, ${formatRM(s.revenue)}`),
    '',
    `Verification requests pending: ${d.verifications.counts.pending}`,
    d.verifications.average_review_hours != null
      ? `Average review time: ${d.verifications.average_review_hours} hours (${d.verifications.reviewed_in_range} reviewed)`
      : 'No requests reviewed in this period',
  ];
  return lines.join('\n');
}

export default function AdminReportsScreen() {
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useApiData(`/admin/overview?days=${days}`);
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  async function handleShare() {
    try {
      await Share.share({ message: reportText(data) });
    } catch {
      // The person closed the share sheet or sharing isn't available: nothing to do.
    }
  }

  const perBar = data?.range.bucket === 'week' ? 'Per week' : 'Per day';

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      <FilterChips options={RANGE_OPTIONS} value={days} onChange={setDays} />
      <MessageBanner type="error" message={error} />
      {error && !data ? <PrimaryButton title="Try again" variant="secondary" onPress={reload} /> : null}
      {loading && !data ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : null}

      {data ? (
        <>
          <Text style={styles.period}>
            {shortDate(data.range.start)} – {shortDate(data.range.end)}
            {loading ? '  · updating…' : ''}
          </Text>

          <SectionCard title="Users" subtitle={`${data.users.total} accounts`} icon="account-group-outline" tint={tints.blue}>
            <BreakdownBars items={withValues(ROLE_ITEMS, data.users.by_role)} />
            <View style={styles.facts}>
              <Text style={styles.fact}>Verified students: {data.users.verified_students}</Text>
              <Text style={styles.fact}>Suspended: {data.users.suspended}</Text>
              <Text style={styles.fact}>Deleted by owner: {data.users.deleted}</Text>
            </View>
            <Text style={styles.subheading}>New accounts · {perBar.toLowerCase()}</Text>
            <BarChart
              data={toBars(data.series.signups, data.range.bucket)}
              formatValue={(value) => plural(value, 'new account')}
              emptyText="No new accounts in this period."
            />
          </SectionCard>

          <SectionCard
            title="Orders"
            subtitle={`${plural(data.orders.total, 'claim')} made in this period`}
            icon="receipt-text-outline"
            tint={tints.green}
          >
            <StatGrid>
              <StatCard
                icon="check-decagram-outline"
                value={percent(data.orders.completion_rate)}
                label="Collected"
                hint="of finished claims"
                tint={tints.green}
              />
              <StatCard icon="food-variant" value={data.orders.meals_rescued} label="Meals rescued" tint={tints.green} />
              <StatCard icon="piggy-bank-outline" value={formatRM(data.orders.money_saved)} label="Saved by students" tint={tints.purple} />
              <StatCard icon="cash-multiple" value={formatRM(data.orders.revenue)} label="Paid to vendors" tint={tints.orange} />
            </StatGrid>
            <Text style={styles.subheading}>By status</Text>
            <BreakdownBars items={withValues(ORDER_STATUS_ITEMS, data.orders.counts)} />
            <Text style={styles.subheading}>All claims · {perBar.toLowerCase()}</Text>
            <BarChart
              data={toBars(data.series.claims, data.range.bucket)}
              formatValue={(value) => plural(value, 'claim')}
              emptyText="No claims in this period."
            />
          </SectionCard>

          <SectionCard
            title="Shops & deals"
            subtitle={`${data.vendors.total} shops · ${data.vendors.visible} visible to students`}
            icon="storefront-outline"
            tint={tints.orange}
          >
            <Text style={styles.subheadingFirst}>Top shops by completed orders</Text>
            {data.top_shops.length === 0 ? (
              <Text style={styles.fact}>No completed orders in this period.</Text>
            ) : (
              data.top_shops.map((shop, i) => (
                <View key={shop.id} style={[styles.rank, i > 0 && styles.divider]}>
                  <Text style={styles.rankNumber}>{i + 1}</Text>
                  <Text style={styles.rankName} numberOfLines={1}>
                    {shop.name}
                  </Text>
                  <Text style={styles.rankValue}>
                    {plural(shop.orders, 'order')} · {formatRM(shop.revenue)}
                  </Text>
                </View>
              ))
            )}
            <Text style={styles.subheading}>Shop approval</Text>
            <BreakdownBars items={withValues(APPROVAL_ITEMS, data.vendors.counts)} />
            <Text style={styles.subheading}>Deals ({data.deals.total} in total, all time)</Text>
            <BreakdownBars items={withValues(DEAL_ITEMS, data.deals.counts)} />
          </SectionCard>

          <SectionCard title="Student verification" icon="school-outline" tint={tints.purple}>
            <StatGrid>
              <StatCard
                icon="account-clock-outline"
                value={data.verifications.counts.pending}
                label="Waiting now"
                tint={tints.amber}
              />
              <StatCard
                icon="timer-sand"
                value={
                  data.verifications.average_review_hours != null ? `${data.verifications.average_review_hours} h` : '–'
                }
                label="Average review time"
                hint={`${plural(data.verifications.reviewed_in_range, 'request')} reviewed`}
                tint={tints.purple}
              />
            </StatGrid>
            <View style={styles.facts}>
              <Text style={styles.fact}>Approved (all time): {data.verifications.counts.approved}</Text>
              <Text style={styles.fact}>Rejected (all time): {data.verifications.counts.rejected}</Text>
            </View>
          </SectionCard>

          <PrimaryButton title="Share report" variant="secondary" onPress={handleShare} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  period: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.sm },
  subheading: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
  subheadingFirst: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  facts: { marginTop: spacing.md, gap: 2 },
  fact: { fontSize: 13, color: colors.textMuted },
  rank: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs + 2 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  rankNumber: { width: 20, fontSize: 14, fontWeight: '800', color: colors.primaryDark },
  rankName: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  rankValue: { fontSize: 13, color: colors.textMuted },
});
