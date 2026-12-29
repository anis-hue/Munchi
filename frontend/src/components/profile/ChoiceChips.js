// Tappable chips for picking options.
//   multiple (default): each chip toggles on/off -> value is an array
//   single:             exactly one chip on      -> value is one key
// options: [{ key, label, icon? }]
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, tints } from '../../theme';

export default function ChoiceChips({ options, value, onChange, single = false }) {
  const isOn = (key) => (single ? value === key : value.includes(key));

  function press(key) {
    if (single) return onChange(key);
    onChange(isOn(key) ? value.filter((k) => k !== key) : [...value, key]);
  }

  return (
    <View style={styles.row}>
      {options.map((option) => {
        const on = isOn(option.key);
        return (
          <Pressable
            key={option.key}
            onPress={() => press(option.key)}
            accessibilityRole={single ? 'radio' : 'checkbox'}
            accessibilityState={single ? { selected: on } : { checked: on }}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.75 }]}
          >
            {on ? (
              <MaterialCommunityIcons name="check" size={14} color={colors.primaryDark} />
            ) : option.icon ? (
              <MaterialCommunityIcons name={option.icon} size={14} color={colors.textMuted} />
            ) : null}
            <Text style={[styles.text, on && styles.textOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 38,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: tints.orange.bg, borderColor: colors.primary },
  text: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  textOn: { color: colors.primaryDark },
});
