// A small vertical bar chart: one series, one colour, bars start at the
// baseline. Tap a bar to read its exact value (the phone version of hover).
//
//   <BarChart
//     data={[{ key: '2026-12-28', axisLabel: 'Mo', title: 'Mon 28 Dec', value: 3 }]}
//     formatValue={(value, bar) => `${value} orders`}
//   />
// Each bar also has an accessibility label, so screen readers can read all values.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../../theme';

export default function BarChart({ data, formatValue = String, height = 120, emptyText = 'Nothing in this period.' }) {
  const [picked, setPicked] = useState(null);
  const selected = picked != null && picked < data.length ? picked : data.length - 1;
  const max = Math.max(...data.map((d) => d.value), 0);
  const current = data[selected];
  // Label every bar when there are few; otherwise about six labels.
  const labelEvery = data.length <= 8 ? 1 : Math.ceil(data.length / 6);

  if (!current) return null;
  return (
    <View>
      <Text style={styles.readout}>
        {current.title}: <Text style={styles.readoutValue}>{formatValue(current.value, current)}</Text>
      </Text>
      <View style={[styles.chart, { height }]}>
        {data.map((d, i) => {
          const barHeight = max > 0 ? Math.max((d.value / max) * 100, d.value > 0 ? 4 : 0) : 0;
          const isSelected = i === selected;
          const showLabel = i % labelEvery === 0 || i === data.length - 1;
          return (
            <Pressable
              key={d.key}
              style={[styles.slot, { paddingHorizontal: data.length > 14 ? 1 : 4 }]}
              onPress={() => setPicked(i)}
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`${d.title}: ${formatValue(d.value, d)}`}
            >
              <View style={styles.track}>
                <View
                  style={[
                    styles.bar,
                    { height: `${barHeight}%`, backgroundColor: isSelected ? colors.primaryDark : colors.primary },
                  ]}
                />
              </View>
              <Text style={[styles.axis, isSelected && styles.axisSelected]} numberOfLines={1}>
                {showLabel ? d.axisLabel : ' '}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {max === 0 ? <Text style={styles.empty}>{emptyText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.sm },
  readoutValue: { fontWeight: '800', color: colors.text },
  chart: { flexDirection: 'row', alignItems: 'flex-end' },
  slot: { flex: 1, height: '100%', alignItems: 'center' },
  track: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  bar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { fontSize: 10, color: colors.textMuted, paddingTop: 4, minWidth: 18, textAlign: 'center' },
  axisSelected: { color: colors.text, fontWeight: '800' },
  empty: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
});
