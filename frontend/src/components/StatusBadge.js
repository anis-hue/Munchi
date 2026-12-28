// Small coloured "pill" for roles and statuses, e.g. [Pending] or [Vendor].
// Usage: <StatusBadge type="verification" value={profile.verification_status} />
//
// For type="role", also pass verificationStatus so students show as
// "Verified Student" (approved by an admin) or "Public User" (everyone else):
//   <StatusBadge type="role" value={profile.role} verificationStatus={profile.verification_status} />
import { StyleSheet, Text, View } from 'react-native';
import { accountTypeKey } from '../lib/accountType';
import { colors } from '../theme';

const GREY = { backgroundColor: '#F3F4F6', color: '#374151' };
const AMBER = { backgroundColor: '#FEF3C7', color: '#92400E' };
const GREEN = { backgroundColor: colors.successBg, color: colors.success };
const RED = { backgroundColor: colors.errorBg, color: colors.error };
const BLUE = { backgroundColor: colors.infoBg, color: colors.info };
const ORANGE = { backgroundColor: '#FFEDD5', color: colors.primaryDark };
const PURPLE = { backgroundColor: '#F3E8FF', color: '#7E22CE' };

// One table per badge type: database value -> { label, colours }.
const BADGES = {
  role: {
    verified_student: { label: 'Verified Student', ...PURPLE },
    public: { label: 'Public User', ...BLUE },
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
  // My Orders (Module 1): claim statuses as the user sees them.
  order: {
    reserved: { label: 'Reserved', ...BLUE },
    completed: { label: 'Completed', ...GREEN },
    cancelled: { label: 'Cancelled', ...RED },
    expired: { label: 'Expired', ...GREY },
  },
  dealStatus: {
    active: { label: 'Active', ...GREEN },
    paused: { label: 'Paused', ...AMBER },
    sold_out: { label: 'Sold out', ...RED },
    expired: { label: 'Expired', ...GREY },
  },
  vendorApproval: {
    pending: { label: 'Pending approval', ...AMBER },
    approved: { label: 'Approved', ...GREEN },
    rejected: { label: 'Rejected', ...RED },
  },
};

function badgeKey(type, value, verificationStatus) {
  if (type === 'role' && verificationStatus !== undefined) {
    return accountTypeKey(value, verificationStatus);
  }
  return value;
}

// Plain-text labels, for places that need words rather than a badge.
export function badgeLabel(type, value, verificationStatus) {
  return BADGES[type]?.[badgeKey(type, value, verificationStatus)]?.label ?? value;
}

export default function StatusBadge({ type, value, verificationStatus }) {
  const key = badgeKey(type, value, verificationStatus);
  const badge = BADGES[type]?.[key] ?? { label: value ?? 'Unknown', ...GREY };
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
