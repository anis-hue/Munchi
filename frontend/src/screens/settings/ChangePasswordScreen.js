// Change password through Supabase Auth. The current password is checked
// first, so someone holding an unlocked phone cannot take over the account.
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { useAuth } from '../../context/AuthContext';
import { validatePasswordChange } from '../../lib/validation';
import { colors, spacing } from '../../theme';

export default function ChangePasswordScreen({ navigation }) {
  const { changePassword } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const set = (key) => (value) => setForm({ ...form, [key]: value });

  async function handleSave() {
    const found = validatePasswordChange(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setError(null);
    try {
      await changePassword(form);
      setDone(true);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Text style={styles.intro}>Use at least 8 characters with both letters and numbers.</Text>
      <MessageBanner type="error" message={error} />
      <MessageBanner type="success" message={done ? 'Your password has been changed.' : null} />

      <FormInput label="Current password" value={form.currentPassword} onChangeText={set('currentPassword')} error={errors.currentPassword} secureTextEntry autoComplete="current-password" />
      <FormInput label="New password" value={form.newPassword} onChangeText={set('newPassword')} error={errors.newPassword} secureTextEntry autoComplete="new-password" />
      <FormInput label="Confirm new password" value={form.confirmPassword} onChangeText={set('confirmPassword')} error={errors.confirmPassword} secureTextEntry autoComplete="new-password" />

      <PrimaryButton title="Change password" loading={saving} onPress={handleSave} />
      <PrimaryButton title={done ? 'Done' : 'Cancel'} variant="secondary" disabled={saving} onPress={() => navigation.goBack()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, color: colors.textMuted, marginBottom: spacing.md, lineHeight: 20 },
});
