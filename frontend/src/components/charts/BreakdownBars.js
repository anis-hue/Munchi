// Horizontal bars that split a total into named parts, e.g. users by role.
// Each row shows its name and number as text, so colour is never the only cue.
//
//   <BreakdownBars items={[{ key: 'student', label: 'Students', value: 5, color: '#B9362B' }]} />
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';

export default function BreakdownBars({ items, formatValue = String, showShare = true }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const max = Math.max(...items.map((item) => item.value), 0);
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View
          key={item.key}
          style={styles.row}
          accessible
          accessibilityLabel={`${item.label}: ${formatValue(item.value)}`}
        >
          <View style={styles.labels}>
            <Text style={styles.label}>{item.label}</Text>
            <Text style={styles.value}>
              {formatValue(item.value)}
              {showShare && total > 0 ? <Text style={styles.share}>  {Math.round((item.value / total) * 100)}%</Text> : null}
            </Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${max > 0 ? (item.value / max) * 100 : 0}%`, backgroundColor: item.color || colors.primary },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm + 2 },
  row: { gap: 4 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { flexShrink: 1, fontSize: 14, color: colors.text, fontWeight: '600' },
  value: { fontSize: 14, color: colors.text, fontWeight: '800' },
  share: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.infoBg, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
