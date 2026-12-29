// Works out which kind of account a user has, from real data only:
// - role comes from the users table (set at sign-up, changed only by the backend)
// - "Verified Student" needs verification_status = 'approved', which only an
//   administrator can set (review_student_verification in sql/003).
// Users cannot pick their own badge: they cannot edit these columns.
import { tints } from '../theme';

const ACCOUNT_TYPES = {
  admin: { label: 'Administrator', icon: 'shield-account', tint: tints.grey },
  vendor: { label: 'Vendor', icon: 'storefront-outline', tint: tints.orange },
  verified_student: { label: 'Verified Student', icon: 'school', tint: tints.purple },
  public: { label: 'Public User', icon: 'account-outline', tint: tints.blue },
};

// Returns 'admin' | 'vendor' | 'verified_student' | 'public'.
export function accountTypeKey(role, verificationStatus) {
  if (role === 'admin' || role === 'vendor') return role;
  return verificationStatus === 'approved' ? 'verified_student' : 'public';
}

// { key, label, icon, tint } for a profile or an admin's user list row.
export function getAccountType(account) {
  const key = accountTypeKey(account?.role, account?.verification_status);
  return { key, ...ACCOUNT_TYPES[key] };
}
