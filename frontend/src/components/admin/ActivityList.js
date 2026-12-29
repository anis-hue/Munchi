// A list of admin activity log entries (GET /admin/activity, or the
// "activity" part of a user or shop detail). Tapping an entry opens what it
// was about.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatOrderDate } from '../orders/OrderCard';
import { colors, radius, spacing, tints } from '../../theme';

const ICONS = {
  'user.suspended': ['account-cancel-outline', tints.red],
  'user.reactivated': ['account-check-outline', tints.green],
  'user.edited': ['account-edit-outline', tints.blue],
  'verification.approved': ['school-outline', tints.green],
  'verification.rejected': ['school-outline', tints.red],
  'vendor.approved': ['storefront-check-outline', tints.green],
  'vendor.rejected': ['storefront-remove-outline', tints.red],
  'vendor.set_pending': ['storefront-outline', tints.amber],
  'vendor.edited': ['store-edit-outline', tints.blue],
  'vendor.owner_changed': ['account-switch-outline', tints.purple],
  'vendor.shown': ['eye-outline', tints.green],
  'vendor.hidden': ['eye-off-outline', tints.grey],
  'vendor.halal_changed': ['food-halal', tints.green],
};

const FIELD_NAMES = { full_name: 'name', phone: 'phone', name: 'name', category: 'category' };

function detailText(entry) {
  const d = entry.details || {};
  if (d.reason) return `Reason: ${d.reason}`;
  if (d.note) return `Note: ${d.note}`;
  if (d.fields) return `Changed ${d.fields.map((f) => FIELD_NAMES[f] || f).join(', ')}`;
  if (d.owner) return d.owner === 'linked' ? 'Owner linked' : 'Owner removed';
  if (typeof d.is_halal === 'boolean') return d.is_halal ? 'Now halal' : 'Now not halal';
  return null;
}

export default function ActivityList({ entries, onOpen, showTarget = true, emptyText = 'No admin actions yet.' }) {
  if (!entries.length) return <Text style={styles.empty}>{emptyText}</Text>;
  return (
    <View>
      {entries.map((entry, i) => {
        const [icon, tint] = ICONS[entry.action] || ['history', tints.grey];
        const detail = detailText(entry);
        const canOpen = Boolean(onOpen && entry.link);
        return (
          <Pressable
            key={entry.id}
            onPress={canOpen ? () => onOpen(entry.link) : undefined}
            disabled={!canOpen}
            style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}
            accessibilityRole={canOpen ? 'button' : undefined}
          >
            <View style={[styles.icon, { backgroundColor: tint.bg }]}>
              <MaterialCommunityIcons name={icon} size={18} color={tint.fg} />
            </View>
            <View style={styles.main}>
              <Text style={styles.title}>
                {entry.action_label}
                {showTarget ? <Text style={styles.target}> · {entry.target_label}</Text> : null}
              </Text>
              {detail ? <Text style={styles.detail}>{detail}</Text> : null}
              <Text style={styles.meta}>
                by {entry.admin_name} · {formatOrderDate(entry.created_at)}
              </Text>
            </View>
            {canOpen ? <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontSize: 14, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, paddingVertical: spacing.sm },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { opacity: 0.6 },
  icon: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1 },
  title: { fontSize: 14, fontWeight: '700', color: colors.text },
  target: { fontWeight: '600', color: colors.text },
  detail: { fontSize: 13, color: colors.text, marginTop: 1 },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
});
