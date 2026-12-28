// Admin Dashboard: what needs attention, key numbers for a chosen period,
// a chart of completed orders, and links to every admin tool.
// All numbers come from GET /admin/overview (real Supabase rows); the
// backend answers it only to administrators.
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router'; // Expo Router's own copy: the @react-navigation one finds no navigator here
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import SectionCard from '../../components/profile/SectionCard';
import MenuRow from '../../components/profile/MenuRow';
import StatCard, { StatGrid } from '../../components/profile/StatCard';
import BarChart from '../../components/charts/BarChart';
import { useApiData } from '../../lib/useApiData';
import { formatRM } from '../../lib/useImpact';
import { RANGE_OPTIONS, toBars } from '../../lib/reports';
import { colors, radius, spacing, tints } from '../../theme';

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

  const rangeLabel = RANGE_OPTIONS.find((option) => option.value === days)?.label.toLowerCase();

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      <MessageBanner type="error" message={error} />
      {error && !data ? <PrimaryButton title="Try again" variant="secondary" onPress={reload} /> : null}

      {data ? (
        <>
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
              tint={tints.orange}
              onPress={() => navigation.navigate('AdminVendors')}
            />
            <AttentionCard
              icon="account-cancel-outline"
              count={data.users.suspended}
              label="Suspended accounts"
              tint={tints.red}
              onPress={() => navigation.navigate('AdminUsers')}
            />
          </View>
        </>
      ) : null}

      <FilterChips options={RANGE_OPTIONS} value={days} onChange={setDays} />

      {loading && !data ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : null}

      {data ? (
        <>
          <SectionCard title="At a glance" subtitle={`In the ${rangeLabel}`} icon="view-dashboard-outline">
            <StatGrid>
              <StatCard
                icon="account-plus-outline"
                value={data.users.new_in_range}
                label="New accounts"
                hint={`${data.users.total} in total`}
                tint={tints.blue}
              />
              <StatCard icon="food-variant" value={data.orders.meals_rescued} label="Meals rescued" tint={tints.green} />
              <StatCard
                icon="piggy-bank-outline"
                value={formatRM(data.orders.money_saved)}
                label="Saved by students"
                tint={tints.purple}
              />
              <StatCard
                icon="cash-multiple"
                value={formatRM(data.orders.revenue)}
                label="Paid to vendors"
                tint={tints.orange}
              />
            </StatGrid>
          </SectionCard>

          <SectionCard
            title="Completed orders"
            subtitle={data.range.bucket === 'week' ? 'Per week · tap a bar' : 'Per day · tap a bar'}
            icon="chart-bar"
            tint={tints.green}
          >
            <BarChart
              data={toBars(data.series.completed_orders, data.range.bucket)}
              formatValue={(value) => `${value} ${value === 1 ? 'order' : 'orders'}`}
              emptyText="No orders were completed in this period."
            />
          </SectionCard>
        </>
      ) : null}

      <SectionCard title="Admin tools" icon="tools" tint={tints.grey}>
        <MenuRow
          icon="chart-box-outline"
          tint={tints.green}
          label="Reports & analytics"
          subtitle="Users, orders, shops and verification in detail"
          onPress={() => navigation.navigate('AdminReports')}
        />
        <MenuRow
          icon="account-group-outline"
          tint={tints.blue}
          label="Manage users"
          subtitle="Search, view, edit, suspend or reactivate"
          onPress={() => navigation.navigate('AdminUsers')}
        />
        <MenuRow
          icon="account-check-outline"
          tint={tints.purple}
          label="Student verification"
          subtitle="Approve or reject requests"
          onPress={() => navigation.navigate('AdminVerifications')}
        />
        <MenuRow
          icon="storefront-outline"
          tint={tints.orange}
          label="Manage vendors"
          subtitle="Approve shops, owners, halal, visibility"
          onPress={() => navigation.navigate('AdminVendors')}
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
