// One achievement: a coloured medal when unlocked, a grey medal with a lock
// and a progress bar when still locked.
//   compact: small medal + name only (for the profile summary row)
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';
import ProgressBar from './ProgressBar';
import { colors, radius, spacing, tints } from '../../theme';

// "3 / 5 orders", "RM 12 / 20 saved", "2 / 3 shops"
export function progressText(achievement) {
  const { metric, current, target } = achievement;
  if (metric === 'saved') return `RM ${Math.floor(current)} / ${target} saved`;
  if (metric === 'shops') return `${current} / ${target} shops`;
  return `${current} / ${target} orders`;
}

export default function AchievementBadge({ achievement, compact = false }) {
  const { unlocked, icon, name } = achievement;
  const medalColor = unlocked ? tints.orange : tints.grey;

  const medal = (
    <View style={[compact ? styles.medalSmall : styles.medal, { backgroundColor: medalColor.bg }, !unlocked && styles.locked]}>
      <MaterialCommunityIcons name={icon} size={compact ? 24 : 28} color={unlocked ? colors.primary : '#9CA3AF'} />
      {!unlocked ? (
        <View style={styles.lock}>
          <MaterialCommunityIcons name="lock" size={11} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );

  const label = `${name}, ${unlocked ? 'unlocked' : `locked, ${progressText(achievement)}`}`;

  if (compact) {
    return (
      <View style={styles.compact} accessible accessibilityLabel={label}>
        {medal}
        <Text style={[styles.compactName, !unlocked && styles.mutedText]} numberOfLines={2}>
          {name}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {medal}
      <View style={styles.texts}>
        <View style={styles.titleRow}>
          <Text style={[styles.name, !unlocked && styles.mutedText]}>{name}</Text>
          {unlocked ? (
            <View style={styles.unlockedPill}>
              <MaterialCommunityIcons name="check" size={12} color={tints.green.fg} />
              <Text style={styles.unlockedText}>Unlocked</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.description}>{achievement.description}</Text>
        {!unlocked ? (
          <View style={styles.progress}>
            <ProgressBar progress={achievement.progress} />
            <Text style={styles.progressText}>{progressText(achievement)}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  medal: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalSmall: {
    width: 50,
    height: 50,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locked: { opacity: 0.85 },
  lock: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#6B7280',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  compact: { width: 76, alignItems: 'center', gap: 6 },
  compactName: { fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm + 4 },
  texts: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  name: { fontSize: 15, fontWeight: '800', color: colors.text },
  mutedText: { color: colors.textMuted },
  description: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  unlockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: tints.green.bg,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  unlockedText: { fontSize: 11, fontWeight: '700', color: tints.green.fg },
  progress: { marginTop: spacing.sm, gap: 4 },
  progressText: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
});
