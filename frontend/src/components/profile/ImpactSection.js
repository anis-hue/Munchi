// "My Munchi Impact": four coloured statistic cards.
// Values come from GET /users/me/impact (real completed orders).
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import SectionCard from './SectionCard';
import StatCard, { StatGrid } from './StatCard';
import PrimaryButton from '../PrimaryButton';
import { useDesktop } from '../layout/Responsive';
import { formatRM } from '../../lib/useImpact';
import { colors, spacing, tints } from '../../theme';

export default function ImpactSection({ data, loading, error, onRetry }) {
  const desktop = useDesktop(); // on tablets four tiles are too narrow for "RM 20.00"
  const impact = data?.impact;
  const points = data?.points?.total ?? 0;

  return (
    <SectionCard
      title="My Munchi Impact"
      subtitle="Every completed order saves food from the bin"
      icon="leaf"
      tint={tints.green}
    >
      {loading && !data ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : error && !data ? (
        <View>
          <Text style={styles.error}>{error}</Text>
          <PrimaryButton title="Try again" variant="secondary" onPress={onRetry} />
        </View>
      ) : impact ? (
        <>
          <StatGrid four={desktop}>
            <StatCard icon="food-variant" value={impact.meals_rescued} label="Meals rescued" tint={tints.green} />
            <StatCard icon="cash-multiple" value={formatRM(impact.money_saved)} label="Money saved" tint={tints.brand} />
            <StatCard icon="check-decagram-outline" value={impact.completed_orders} label="Completed orders" tint={tints.sand} />
            <StatCard icon="star-circle-outline" value={points} label="Reward points" tint={tints.rose} />
          </StatGrid>
          {impact.completed_orders === 0 ? (
            <Text style={styles.empty}>
              Claim a deal and collect it at the counter: your first rescued meal shows up here.
            </Text>
          ) : null}
        </>
      ) : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.lg },
  empty: { fontSize: 13, color: colors.textMuted, marginTop: spacing.md, lineHeight: 19 },
  error: { fontSize: 14, color: colors.error, marginBottom: spacing.xs },
});
