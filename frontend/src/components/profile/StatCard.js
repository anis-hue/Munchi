// A coloured statistic tile: icon, big value, label. Used by My Munchi
// Impact (students) and the shop dashboard (vendors).
import { createContext, useContext } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';

const Basis = createContext('45%');

export default function StatCard({ icon, value, label, tint, hint }) {
  const flexBasis = useContext(Basis);
  return (
    <View style={[styles.stat, { backgroundColor: tint.bg, flexBasis }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.statIcon}>
        <MaterialCommunityIcons name={icon} size={22} color={tint.fg} />
      </View>
      <Text style={[styles.statValue, { color: tint.fg }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

// Wrap StatCards in this: two per row, or four when the card is wide.
export function StatGrid({ children, four = false }) {
  return (
    <Basis.Provider value={four ? '22%' : '45%'}>
      <View style={styles.grid}>{children}</View>
    </Basis.Provider>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2 },
  stat: {
    flexGrow: 1,
    borderRadius: radius.md + 2,
    padding: spacing.md,
    minHeight: 112,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  statValue: { fontSize: 24, fontWeight: '800' },
  statLabel: { fontSize: 13, color: colors.textMuted, fontWeight: '600', marginTop: 2 },
  statHint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
