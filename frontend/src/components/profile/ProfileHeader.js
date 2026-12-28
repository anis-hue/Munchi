// The top of the profile: avatar, name, email, account type, account status
// and the Edit Profile button (left out when no onEditProfile is given).
//
// Avatar: shows the user's photo when profile.avatar_url is set (photo upload
// arrives with Account settings in Phase 4), otherwise their initials.
import { useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { getAccountType } from '../../lib/accountType';
import { colors, radius, shadow, spacing, tints } from '../../theme';

// "Nur Aisyah binti Ahmad" -> "NA"; falls back to the email's first letter.
function initialsOf(name, email) {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (email || '?')[0].toUpperCase();
}

function formatMonthYear(isoDate) {
  if (!isoDate) return null;
  return new Date(isoDate).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' });
}

function Pill({ icon, label, tint }) {
  return (
    <View style={[styles.pill, { backgroundColor: tint.bg }]}>
      <MaterialCommunityIcons name={icon} size={14} color={tint.fg} />
      <Text style={[styles.pillText, { color: tint.fg }]}>{label}</Text>
    </View>
  );
}

export default function ProfileHeader({ profile, email, onEditProfile }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const accountType = getAccountType(profile);
  const isActive = profile.account_status === 'active';
  const memberSince = formatMonthYear(profile.created_at);
  const showPhoto = Boolean(profile.avatar_url) && !photoFailed;

  return (
    <View style={styles.card}>
      {/* Orange band behind the avatar */}
      <View style={styles.banner} />

      <View style={styles.avatarRing}>
        {showPhoto ? (
          <Image
            source={{ uri: profile.avatar_url }}
            style={styles.avatar}
            onError={() => setPhotoFailed(true)}
            accessibilityLabel="Profile picture"
          />
        ) : (
          <View style={[styles.avatar, styles.initialsAvatar]} accessibilityLabel="Default avatar">
            <Text style={styles.initials}>{initialsOf(profile.full_name, email)}</Text>
          </View>
        )}
      </View>

      <Text style={styles.name} accessibilityRole="header">
        {profile.full_name || 'No name yet'}
      </Text>
      <Text style={styles.email}>{email}</Text>

      <View style={styles.pills}>
        <Pill icon={accountType.icon} label={accountType.label} tint={accountType.tint} />
        <Pill
          icon={isActive ? 'check-circle-outline' : 'alert-circle-outline'}
          label={isActive ? 'Active' : 'Suspended'}
          tint={isActive ? tints.green : tints.red}
        />
      </View>

      <View style={styles.details}>
        <View style={styles.detail}>
          <MaterialCommunityIcons name="phone-outline" size={16} color={colors.textMuted} />
          <Text style={styles.detailText}>{profile.phone || 'No phone added'}</Text>
        </View>
        {memberSince ? (
          <View style={styles.detail}>
            <MaterialCommunityIcons name="calendar-outline" size={16} color={colors.textMuted} />
            <Text style={styles.detailText}>Member since {memberSince}</Text>
          </View>
        ) : null}
      </View>

      {/* Hidden when there is nothing to edit here (e.g. an admin viewing an account). */}
      {onEditProfile ? (
        <Pressable
          onPress={onEditProfile}
          accessibilityRole="button"
          style={({ pressed }) => [styles.editButton, pressed && { opacity: 0.85 }]}
        >
          <MaterialCommunityIcons name="pencil-outline" size={18} color="#FFFFFF" />
          <Text style={styles.editText}>Edit profile</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const AVATAR = 92;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    alignItems: 'center',
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadow.card,
  },
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 72,
    backgroundColor: colors.primary,
  },
  avatarRing: {
    marginTop: 26,
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  initialsAvatar: {
    backgroundColor: tints.orange.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 32, fontWeight: '800', color: colors.primaryDark },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  email: { fontSize: 14, color: colors.textMuted, marginTop: 2, textAlign: 'center' },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillText: { fontSize: 13, fontWeight: '700' },
  details: { marginTop: spacing.md, gap: 6, alignItems: 'center' },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailText: { fontSize: 14, color: colors.textMuted },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
    marginTop: spacing.md + 4,
    minHeight: 44,
    ...shadow.raised,
  },
  editText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
