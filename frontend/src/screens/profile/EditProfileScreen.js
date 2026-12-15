// Edit Profile screen: change full name and phone number.
// Email, account type and statuses are shown elsewhere and can't be edited
// here: the backend rejects them, and the database blocks them as well.
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { useAuth } from '../../context/AuthContext';
import { validateProfileUpdate } from '../../lib/validation';
import { colors, spacing } from '../../theme';

export default function EditProfileScreen({ navigation }) {
  const { user, profile, updateProfile } = useAuth();
  // Start the form with the current values.
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSubmitError(null);
    const validationErrors = validateProfileUpdate({ fullName, phone });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      await updateProfile({ full_name: fullName.trim(), phone: phone.trim() });
      // Go back to the Profile screen and show a success message there.
      navigation.popTo('Profile', { message: 'Your profile has been updated.' });
    } catch (error) {
      setSubmitError(error.message);
      setSaving(false);
    }
  }

  return (
    <Screen>
      <MessageBanner type="error" message={submitError} />

      <FormInput
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        error={errors.fullName}
        autoComplete="name"
        textContentType="name"
        maxLength={100}
      />
      <FormInput
        label="Phone number (optional)"
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
        placeholder="+60 12-345 6789"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={20}
      />

      <Text style={styles.note}>
        Email: {user?.email}
        {'\n'}
        {"Your email and account type can't be changed here."}
      </Text>

      <PrimaryButton title="Save changes" onPress={handleSave} loading={saving} />
      <PrimaryButton title="Cancel" variant="secondary" onPress={() => navigation.goBack()} disabled={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.md, lineHeight: 19 },
});
