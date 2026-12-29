// One tappable row in a list: icon, label, optional subtitle, chevron.
//   <MenuRow icon="food-apple-outline" label="Food preferences" onPress={...} />
// Set `danger` for destructive actions (shown in red, e.g. Log out).
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, tints } from '../../theme';

export default function MenuRow({ icon, label, subtitle, onPress, tint = tints.orange, danger = false, last = false }) {
  const iconTint = danger ? tints.red : tint;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${label}. ${subtitle}` : label}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, { backgroundColor: iconTint.bg }]}>
        <MaterialCommunityIcons name={icon} size={20} color={iconTint.fg} />
      </View>
      <View style={styles.texts}>
        <Text style={[styles.label, danger && { color: colors.error }]}>{label}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {!danger ? <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    paddingVertical: spacing.sm + 4,
    minHeight: 56, // comfortable touch target
  },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  pressed: { opacity: 0.6 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1 },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
});
