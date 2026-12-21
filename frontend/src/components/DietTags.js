// Dietary and halal tags for deals: the shared list, small pills on cards,
// and a multi-select filter for the browse screen.
// Tags are declared by the vendor and are not verified by Munchi.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme';

export const DIET_TAGS = [
  { key: 'halal', label: 'Halal', bg: '#DCFCE7', text: '#15803D' },
  { key: 'veg', label: 'Veg', bg: '#D1FAE5', text: '#047857' },
  { key: 'no_nuts', label: 'No nuts', bg: '#FEF3C7', text: '#B45309' },
  { key: 'spicy', label: 'Spicy', bg: '#FEE2E2', text: '#B91C1C' },
];

const BY_KEY = Object.fromEntries(DIET_TAGS.map((tag) => [tag.key, tag]));

export function TagPills({ tags }) {
  const known = (tags || []).map((key) => BY_KEY[key]).filter(Boolean);
  if (known.length === 0) return null;

  return (
    <View style={styles.row}>
      {known.map((tag) => (
        <View key={tag.key} style={[styles.pill, { backgroundColor: tag.bg }]}>
          <Text style={[styles.pillText, { color: tag.text }]}>{tag.label}</Text>
        </View>
      ))}
    </View>
  );
}

// Multi-select toggle buttons. `selected` is an array of tag keys.
export function TagPicker({ selected, onChange, label }) {
  function toggle(key) {
    onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  }

  return (
    <View style={styles.picker}>
      {label ? <Text style={styles.pickerLabel}>{label}</Text> : null}
      <View style={styles.row}>
        {DIET_TAGS.map((tag) => {
          const on = selected.includes(tag.key);
          return (
            <Pressable
              key={tag.key}
              onPress={() => toggle(tag.key)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={[styles.choice, on && { backgroundColor: tag.bg, borderColor: tag.text }]}
            >
              <Text style={[styles.choiceText, on && { color: tag.text }]}>
                {on ? '✓ ' : ''}
                {tag.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Browse filter: a deal must have every selected tag to show up.
export function matchesTagFilter(deal, selected) {
  if (!selected || selected.length === 0) return true;
  const dealTags = deal.tags || [];
  return selected.every((key) => dealTags.includes(key));
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontSize: 12, fontWeight: '700' },
  picker: { marginBottom: spacing.md },
  pickerLabel: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  choice: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.surface,
  },
  choiceText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
});
