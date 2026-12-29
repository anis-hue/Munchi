// "Rewards & achievements" card on the profile: points, level progress,
// the next achievement to aim for, and a row of badges.
// "See all" opens the full Rewards screen.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import SectionCard from './SectionCard';
import ProgressBar from './ProgressBar';
import AchievementBadge, { progressText } from './AchievementBadge';
import { colors, radius, spacing, tints } from '../../theme';

export default function RewardsSummary({ data, onSeeAll }) {
  if (!data) return null; // ImpactSection already shows loading and errors

  const { points, level, achievements, next_achievement: nextAchievement } = data;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <SectionCard
      title="Rewards & achievements"
      subtitle={`${unlockedCount} of ${achievements.length} badges unlocked`}
      icon="trophy-outline"
      tint={tints.amber}
      right={
        <Pressable onPress={onSeeAll} accessibilityRole="button" hitSlop={10}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      }
    >
      {/* Points + level */}
      <View style={styles.levelBox}>
        <View style={styles.levelTop}>
          <View style={styles.levelIcon}>
            <MaterialCommunityIcons name={level.icon} size={24} color="#FFFFFF" />
          </View>
          <View style={styles.levelTexts}>
            <Text style={styles.levelName}>{level.name}</Text>
            <Text style={styles.levelPoints}>{points.total} points</Text>
          </View>
        </View>
        <ProgressBar progress={level.progress} color={colors.primary} track="#FFFFFF" height={10} />
        <Text style={styles.levelHint}>
          {level.next
            ? `${level.next.points_needed} more points to reach ${level.next.name}`
            : 'You reached the highest level. Thank you for rescuing food!'}
        </Text>
      </View>

      {/* Next achievement */}
      {nextAchievement ? (
        <View style={styles.next}>
          <Text style={styles.nextLabel}>NEXT ACHIEVEMENT</Text>
          <View style={styles.nextRow}>
            <MaterialCommunityIcons name={nextAchievement.icon} size={20} color={colors.primary} />
            <Text style={styles.nextName}>{nextAchievement.name}</Text>
            <Text style={styles.nextProgress}>{progressText(nextAchievement)}</Text>
          </View>
          <ProgressBar progress={nextAchievement.progress} />
        </View>
      ) : null}

      {/* Badges (scrolls sideways) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badges}>
        {achievements.map((achievement) => (
          <AchievementBadge key={achievement.key} achievement={achievement} compact />
        ))}
      </ScrollView>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  seeAll: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  levelBox: {
    backgroundColor: tints.orange.bg,
    borderRadius: radius.md + 2,
    padding: spacing.md,
    gap: spacing.sm,
  },
  levelTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4 },
  levelIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelTexts: { flex: 1 },
  levelName: { fontSize: 17, fontWeight: '800', color: colors.primaryDark },
  levelPoints: { fontSize: 14, fontWeight: '600', color: colors.text },
  levelHint: { fontSize: 13, color: colors.primaryDark, fontWeight: '600' },
  next: { marginTop: spacing.md, gap: 6 },
  nextLabel: { fontSize: 11, fontWeight: '800', color: colors.textMuted, letterSpacing: 0.8 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nextName: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  nextProgress: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  badges: { gap: spacing.sm, paddingTop: spacing.md, paddingBottom: spacing.xs },
});
