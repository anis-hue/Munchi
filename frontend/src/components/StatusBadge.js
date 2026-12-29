// Small coloured "pill" for roles and statuses, e.g. [Pending] or [Vendor].
// Usage: <StatusBadge type="verification" value={profile.verification_status} />
//
// For type="role", also pass verificationStatus so students show as
// "Verified Student" (approved by an admin) or "Public User" (everyone else):
//   <StatusBadge type="role" value={profile.role} verificationStatus={profile.verification_status} />
import { StyleSheet, Text, View } from 'react-native';
import { accountTypeKey } from '../lib/accountType';
import { colors, tints } from '../theme';

const GREY = { backgroundColor: tints.grey.bg, color: tints.grey.fg };
const AMBER = { backgroundColor: tints.amber.bg, color: tints.amber.fg };
const GREEN = { backgroundColor: colors.successBg, color: colors.success };
const RED = { backgroundColor: colors.errorBg, color: colors.error };
const SAND = { backgroundColor: colors.infoBg, color: colors.info };
const BRAND = { backgroundColor: tints.brand.bg, color: tints.brand.fg };
const ROSE = { backgroundColor: tints.rose.bg, color: tints.rose.fg };

// One table per badge type: database value -> { label, colours }.
const BADGES = {
  role: {
    verified_student: { label: 'Verified Student', ...ROSE },
    public: { label: 'Public User', ...SAND },
    student: { label: 'Student', ...SAND },
    vendor: { label: 'Vendor', ...BRAND },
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
    reserved: { label: 'Reserved', ...SAND },
    completed: { label: 'Completed', ...GREEN },
    cancelled: { label: 'Cancelled', ...RED },
    expired: { label: 'Expired', ...GREY },
  },
  // The same statuses in the vendor's words.
  vendorOrder: {
    reserved: { label: 'Pending', ...AMBER },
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
