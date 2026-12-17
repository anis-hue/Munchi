// Small coloured "pill" for roles and statuses, e.g. [Pending] or [Vendor].
// Usage: <StatusBadge type="verification" value={profile.verification_status} />
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

const GREY = { backgroundColor: '#F3F4F6', color: '#374151' };
const AMBER = { backgroundColor: '#FEF3C7', color: '#92400E' };
const GREEN = { backgroundColor: colors.successBg, color: colors.success };
const RED = { backgroundColor: colors.errorBg, color: colors.error };
const BLUE = { backgroundColor: colors.infoBg, color: colors.info };
const ORANGE = { backgroundColor: '#FFEDD5', color: colors.primaryDark };

// One table per badge type: database value -> { label, colours }.
const BADGES = {
  role: {
    student: { label: 'Student', ...BLUE },
    vendor: { label: 'Vendor', ...ORANGE },
    admin: { label: 'Administrator', ...GREY },
  },
  verification: {
    unverified: { label: 'Not verified', ...GREY },
    pending: { label: 'Pending', ...AMBER },
    approved: { label: 'Approved', ...GREEN },
    rejected: { label: 'Rejected', ...RED },
  },
  account: {
    active: { label: 'Active', ...GREEN },
    suspended: { label: 'Suspended', ...RED },
  },
  dealStatus: {
    active: { label: 'Active', ...GREEN },
    paused: { label: 'Paused', ...AMBER },
    sold_out: { label: 'Sold out', ...RED },
    expired: { label: 'Expired', ...GREY },
  },
};

// Plain-text labels, for places that need words rather than a badge.
export function badgeLabel(type, value) {
  return BADGES[type]?.[value]?.label ?? value;
}

export default function StatusBadge({ type, value }) {
  const badge = BADGES[type]?.[value] ?? { label: value ?? 'Unknown', ...GREY };
  return (
    <View style={[styles.badge, { backgroundColor: badge.backgroundColor }]}>
      <Text style={[styles.text, { color: badge.color }]}>{badge.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: { fontSize: 13, fontWeight: '700' },
});
