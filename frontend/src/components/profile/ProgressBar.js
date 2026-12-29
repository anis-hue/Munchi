// A rounded progress bar. `progress` is 0..1.
import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme';

export default function ProgressBar({ progress = 0, color = colors.primary, track = colors.border, height = 8 }) {
  const percent = Math.round(Math.min(Math.max(progress, 0), 1) * 100);
  return (
    <View
      style={[styles.track, { backgroundColor: track, height, borderRadius: height }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: color, borderRadius: height }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
  fill: { height: '100%' },
});
