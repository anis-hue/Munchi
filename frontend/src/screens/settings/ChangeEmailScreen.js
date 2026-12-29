// Change email through Supabase Auth. Supabase sends a confirmation link;
// the email only changes once the link is opened (then a database trigger
// copies it to the profile, see sql/013).
import { useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { useAuth } from '../../context/AuthContext';
import { isUsmStudentEmail, validateEmailChange } from '../../lib/validation';
import { colors, radius, spacing, tints } from '../../theme';

export default function ChangeEmailScreen({ navigation }) {
  const { user, profile, changeEmail } = useAuth();
  const currentEmail = user?.email ?? profile?.email ?? '';
  const [newEmail, setNewEmail] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [sentTo, setSentTo] = useState(null);

  const isVerifiedStudent = profile?.role === 'student' && profile?.verification_status === 'approved';
  const losesVerification = isVerifiedStudent && newEmail.trim() && !isUsmStudentEmail(newEmail);

  async function handleSave() {
    const found = validateEmailChange({ newEmail, currentEmail });
    setFieldError(found.newEmail ?? null);
    if (found.newEmail) return;

    setSaving(true);
    setError(null);
    try {
      await changeEmail(newEmail);
      setSentTo(newEmail.trim().toLowerCase());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Text style={styles.label}>Current email</Text>
      <Text style={styles.current}>{currentEmail}</Text>

      <MessageBanner type="error" message={error} />
      {sentTo ? (
        <MessageBanner
          type="success"
          message={`We sent a confirmation link to ${sentTo}. Your email changes after you open it. (Supabase may also ask you to confirm from your current email.)`}
        />
      ) : null}

      <FormInput
        label="New email"
        value={newEmail}
        onChangeText={setNewEmail}
        error={fieldError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />

      {losesVerification ? (
        <View style={styles.warning}>
          <MaterialCommunityIcons name="alert-outline" size={20} color={tints.amber.fg} />
          <Text style={styles.warningText}>
            Your student verification belongs to your @student.usm.my address. Moving to another email will remove your
            Verified Student status.
          </Text>
        </View>
      ) : null}

      <PrimaryButton title="Send confirmation link" loading={saving} disabled={Boolean(sentTo)} onPress={handleSave} />
      <PrimaryButton title={sentTo ? 'Done' : 'Cancel'} variant="secondary" disabled={saving} onPress={() => navigation.goBack()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  current: { fontSize: 16, color: colors.text, fontWeight: '700', marginBottom: spacing.lg },
  warning: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: tints.amber.bg,
    borderRadius: radius.md,
    padding: spacing.sm + 4,
    marginBottom: spacing.sm,
  },
  warningText: { flex: 1, fontSize: 13, color: tints.amber.fg, lineHeight: 19 },
});
