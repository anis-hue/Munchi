// Student verification on the profile.
//   Not verified / Rejected -> explains the benefits + "Verify student status"
//   Pending                 -> "waiting for review"
//   Verified                -> Verified Student badge, university, date verified,
//                              number of student-only deals unlocked
//
// Everything comes from GET /verification/me, i.e. the student_verifications
// records an administrator reviewed. A user cannot set any of it themselves.
import { useCallback, useEffect, useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import SectionCard from './SectionCard';
import PrimaryButton from '../PrimaryButton';
import StatusBadge from '../StatusBadge';
import { apiRequest } from '../../lib/api';
import { colors, radius, spacing, tints } from '../../theme';

const BENEFITS = [
  { icon: 'tag-multiple-outline', text: 'Unlock student-only deals at the full student discount' },
  { icon: 'school-outline', text: 'A Verified Student badge on your profile' },
  { icon: 'shield-check-outline', text: 'Checked by a Munchi administrator, so vendors can trust it' },
];

const TINT = { unverified: tints.grey, pending: tints.amber, approved: tints.rose, rejected: tints.red };

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleDateString('en-MY', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';
}

function InfoRow({ icon, label, value }) {
  return (
    <View style={styles.infoRow}>
      <MaterialCommunityIcons name={icon} size={18} color={tints.rose.fg} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export default function VerificationCard({ status, onOpen, refreshKey }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setInfo(await apiRequest('/verification/me'));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load, status, refreshKey]);

  const dealsUnlocked = info?.student_deals_available ?? 0;

  return (
    <SectionCard
      title="Student verification"
      icon="school-outline"
      tint={TINT[status] ?? tints.grey}
      right={<StatusBadge type="verification" value={status} />}
    >
      {status === 'approved' ? (
        <>
          <View style={styles.verifiedBanner}>
            <MaterialCommunityIcons name="check-decagram" size={26} color="#FFFFFF" />
            <View style={styles.flex}>
              <Text style={styles.verifiedTitle}>Verified Student</Text>
              <Text style={styles.verifiedSub}>Approved by a Munchi administrator</Text>
            </View>
          </View>
          {info ? (
            <View style={styles.infoBox}>
              <InfoRow icon="bank-outline" label="University" value={info.university || '-'} />
              <InfoRow icon="calendar-check-outline" label="Verified on" value={formatDate(info.verified_at)} />
              <InfoRow icon="tag-heart-outline" label="Student deals unlocked" value={`${dealsUnlocked} active now`} />
            </View>
          ) : error ? (
            <Text style={styles.error}>{error}</Text>
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          )}
          <PrimaryButton title="View verification" variant="secondary" onPress={onOpen} />
        </>
      ) : status === 'pending' ? (
        <>
          <View style={[styles.notice, { backgroundColor: tints.amber.bg }]}>
            <MaterialCommunityIcons name="timer-sand" size={20} color={tints.amber.fg} />
            <Text style={[styles.noticeText, { color: tints.amber.fg }]}>
              Your request is waiting for an administrator to review it.
            </Text>
          </View>
          <PrimaryButton title="View request" variant="secondary" onPress={onOpen} />
        </>
      ) : (
        <>
          {status === 'rejected' ? (
            <View style={[styles.notice, { backgroundColor: tints.red.bg }]}>
              <MaterialCommunityIcons name="alert-circle-outline" size={20} color={tints.red.fg} />
              <Text style={[styles.noticeText, { color: tints.red.fg }]}>
                Your last request was rejected. See the reason, then you can try again.
              </Text>
            </View>
          ) : null}
          <Text style={styles.benefitsTitle}>Why verify?</Text>
          {BENEFITS.map((benefit) => (
            <View key={benefit.text} style={styles.benefit}>
              <MaterialCommunityIcons name={benefit.icon} size={18} color={colors.primary} />
              <Text style={styles.benefitText}>{benefit.text}</Text>
            </View>
          ))}
          {info && dealsUnlocked > 0 ? (
            <Text style={styles.dealsHint}>{dealsUnlocked} student-only deals are active right now.</Text>
          ) : null}
          <PrimaryButton title="Verify student status" onPress={onOpen} />
        </>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loader: { marginVertical: spacing.md },
  error: { color: colors.error, fontSize: 13, marginVertical: spacing.sm },
  verifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    backgroundColor: tints.rose.fg,
    borderRadius: radius.md + 2,
    padding: spacing.md,
  },
  verifiedTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  verifiedSub: { fontSize: 13, color: colors.primarySoft },
  infoBox: { backgroundColor: tints.rose.bg, borderRadius: radius.md, padding: spacing.sm + 4, marginTop: spacing.sm + 4, gap: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  infoLabel: { fontSize: 13, color: colors.textMuted, flex: 1 },
  infoValue: { fontSize: 13, fontWeight: '700', color: colors.text, flexShrink: 1, textAlign: 'right' },
  notice: { flexDirection: 'row', gap: spacing.sm, borderRadius: radius.md, padding: spacing.sm + 4, marginBottom: spacing.sm },
  noticeText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 19 },
  benefitsTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
  benefit: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm, alignItems: 'flex-start' },
  benefitText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  dealsHint: { fontSize: 13, color: colors.primaryDark, fontWeight: '700', marginBottom: spacing.xs },
});
