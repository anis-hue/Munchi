// Rewards & achievements: total points, level ladder, every badge with its
// progress, how points are earned, and the latest point awards.
// Data: GET /users/me/impact (points come only from completed orders).
import { useCallback, useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import SectionCard from '../../components/profile/SectionCard';
import ProgressBar from '../../components/profile/ProgressBar';
import AchievementBadge from '../../components/profile/AchievementBadge';
import { useImpact } from '../../lib/useImpact';
import { colors, radius, shadow, spacing, tints } from '../../theme';

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function RewardsScreen() {
  const { data, loading, error, reload } = useImpact();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  if (!data) {
    return (
      <Screen>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
        ) : (
          <>
            <Text style={styles.error}>{error}</Text>
            <PrimaryButton title="Try again" variant="secondary" onPress={reload} />
          </>
        )}
      </Screen>
    );
  }

  const { points, level, levels, achievements } = data;
  const unlocked = achievements.filter((a) => a.unlocked);
  const locked = achievements.filter((a) => !a.unlocked);

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      {/* Points hero */}
      <View style={styles.hero}>
        <MaterialCommunityIcons name="star-circle" size={40} color="#FFFFFF" />
        <Text style={styles.heroPoints}>{points.total}</Text>
        <Text style={styles.heroLabel}>Munchi reward points</Text>
        <View style={styles.heroLevel}>
          <MaterialCommunityIcons name={level.icon} size={16} color={colors.primaryDark} />
          <Text style={styles.heroLevelText}>{level.name}</Text>
        </View>
      </View>

      {/* Level ladder */}
      <SectionCard title="Levels" icon="stairs-up" tint={tints.brand}>
        {levels.map((lv, index) => {
          const reached = points.total >= lv.min_points;
          const isCurrent = lv.key === level.key;
          return (
            <View key={lv.key} style={[styles.levelRow, index < levels.length - 1 && styles.divider]}>
              <View style={[styles.levelDot, { backgroundColor: reached ? colors.primary : tints.grey.bg }]}>
                <MaterialCommunityIcons name={lv.icon} size={18} color={reached ? '#FFFFFF' : '#9CA3AF'} />
              </View>
              <View style={styles.flex}>
                <Text style={[styles.levelName, !reached && styles.muted]}>
                  {lv.name}
                  {isCurrent ? '  ·  You are here' : ''}
                </Text>
                <Text style={styles.small}>{lv.min_points} points</Text>
                {isCurrent && level.next ? (
                  <View style={styles.levelProgress}>
                    <ProgressBar progress={level.progress} />
                    <Text style={styles.small}>{level.next.points_needed} points to {level.next.name}</Text>
                  </View>
                ) : null}
              </View>
              {reached ? <MaterialCommunityIcons name="check-circle" size={20} color={tints.green.fg} /> : null}
            </View>
          );
        })}
      </SectionCard>

      {/* Achievements */}
      <SectionCard
        title="Achievements"
        subtitle={`${unlocked.length} of ${achievements.length} unlocked`}
        icon="medal-outline"
        tint={tints.amber}
      >
        {[...unlocked, ...locked].map((achievement) => (
          <AchievementBadge key={achievement.key} achievement={achievement} />
        ))}
      </SectionCard>

      {/* How it works */}
      <SectionCard title="How to earn points" icon="information-outline" tint={tints.sand}>
        <Text style={styles.body}>
          • <Text style={styles.bold}>{points.rule.base_per_order} points</Text> for every completed order (collected at
          the counter).
        </Text>
        <Text style={styles.body}>
          • <Text style={styles.bold}>+{points.rule.per_rm_saved} point</Text> for every whole RM you save on that order.
        </Text>
        <Text style={styles.body}>• Cancelled or expired claims do not earn points.</Text>
        <View style={styles.note}>
          <MaterialCommunityIcons name="gift-outline" size={18} color={tints.rose.fg} />
          <Text style={styles.noteText}>
            Points unlock levels and badges. Spending points on vouchers is planned for a later version.
          </Text>
        </View>
      </SectionCard>

      {/* Point history */}
      <SectionCard title="Recent points" icon="history" tint={tints.grey}>
        {points.recent.length === 0 ? (
          <Text style={styles.body}>No points yet. Complete your first order to earn some!</Text>
        ) : (
          points.recent.map((item, index) => (
            <View key={`${item.awarded_at}-${index}`} style={[styles.historyRow, index < points.recent.length - 1 && styles.divider]}>
              <View style={styles.flex}>
                <Text style={styles.historyTitle} numberOfLines={1}>
                  {item.deal_title || 'Completed order'}
                </Text>
                <Text style={styles.small}>{formatDate(item.awarded_at)}</Text>
              </View>
              <Text style={styles.historyPoints}>+{item.points}</Text>
            </View>
          ))
        )}
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl * 2 },
  error: { color: colors.error, fontSize: 14, marginBottom: spacing.sm },
  flex: { flex: 1 },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    alignItems: 'center',
    paddingVertical: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.raised,
  },
  heroPoints: { fontSize: 44, fontWeight: '900', color: '#FFFFFF', marginTop: spacing.xs },
  heroLabel: { fontSize: 14, fontWeight: '600', color: colors.primarySoft },
  heroLevel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: spacing.md,
  },
  heroLevelText: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4, paddingVertical: spacing.sm + 2 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  levelDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  levelName: { fontSize: 15, fontWeight: '700', color: colors.text },
  levelProgress: { marginTop: 6, gap: 4 },
  muted: { color: colors.textMuted },
  small: { fontSize: 12, color: colors.textMuted },
  body: { fontSize: 14, color: colors.text, lineHeight: 21, marginBottom: 4 },
  bold: { fontWeight: '800' },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: tints.rose.bg,
    borderRadius: radius.md,
    padding: spacing.sm + 4,
    marginTop: spacing.sm,
  },
  noteText: { flex: 1, fontSize: 13, color: tints.rose.fg, lineHeight: 19 },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm + 2, gap: spacing.sm },
  historyTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  historyPoints: { fontSize: 15, fontWeight: '800', color: tints.green.fg },
});
