// Switches between the sections inside one tab, e.g. Vendors | All deals.
// options: [{ value: 'vendors', label: 'Vendors' }, ...]
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';

export default function SectionSwitch({ options, value, onChange }) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.item, selected && styles.itemSelected]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.infoBg,
    borderRadius: radius.md,
    padding: 4,
    marginBottom: spacing.md,
  },
  item: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm + 1,
    paddingHorizontal: spacing.xs,
  },
  itemSelected: { backgroundColor: colors.primary },
  text: { fontSize: 14, fontWeight: '700', color: colors.textMuted, textAlign: 'center' },
  textSelected: { color: '#FFFFFF' },
});
