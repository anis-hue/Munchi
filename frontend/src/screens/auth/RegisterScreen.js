// Registration screen: name, email, password, and account type.
// Only Student or Vendor can be chosen here. Admin accounts are created
// manually in Supabase, and the database enforces this too.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { useAuth } from '../../context/AuthContext';
import {
  isUsmStudentEmail,
  MIN_PASSWORD_LENGTH,
  USM_STUDENT_DOMAIN,
  validateRegistration,
} from '../../lib/validation';
import { colors, spacing } from '../../theme';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student', hint: 'Find discounted food' },
  { value: 'vendor', label: 'Vendor', hint: 'Sell surplus food' },
];

export default function RegisterScreen({ navigation }) {
  const { signUp } = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Update one field of the form, e.g. updateField('email', 'a@b.com').
  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  async function handleRegister() {
    setSubmitError(null);
    const validationErrors = validateRegistration(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    try {
      const { needsConfirmation } = await signUp(form);
      if (needsConfirmation) {
        // Send the user to Login with a success message to show there.
        navigation.navigate('Login', {
          message: `Account created! We sent a confirmation link to ${form.email.trim()}. Confirm your email, then log in.`,
        });
      }
      // If confirmation were off, the user is logged in and the navigator
      // switches to the app automatically.
    } catch (error) {
      setSubmitError(error.message);
      setLoading(false);
    }
  }

  // Gentle reminder: student verification later needs a USM email.
  const showUsmHint =
    form.role === 'student' && form.email.includes('@') && !isUsmStudentEmail(form.email);

  return (
    <Screen>
      <MessageBanner type="error" message={submitError} />

      <Text style={styles.sectionLabel}>I am a...</Text>
      <View style={styles.roleRow} accessibilityRole="radiogroup">
        {ROLE_OPTIONS.map((option) => {
          const selected = form.role === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => updateField('role', option.value)}
              style={[styles.roleOption, selected && styles.roleOptionSelected]}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
            >
              <Text style={[styles.roleLabel, selected && styles.roleLabelSelected]}>
                {option.label}
              </Text>
              <Text style={styles.roleHint}>{option.hint}</Text>
            </Pressable>
          );
        })}
      </View>
      {form.role === 'student' ? (
        <Text style={styles.roleNote}>
          Not a USM student? Sign up as Student anyway. You can still browse and claim student deals
          at half the student discount. A {USM_STUDENT_DOMAIN} email unlocks the full discount.
        </Text>
      ) : null}
      {errors.role ? <Text style={styles.error}>{errors.role}</Text> : null}

      <FormInput
        label="Full name"
        value={form.fullName}
        onChangeText={(value) => updateField('fullName', value)}
        error={errors.fullName}
        placeholder="e.g. Nur Aisyah binti Ahmad"
        autoComplete="name"
        textContentType="name"
      />
      <FormInput
        label="Email"
        value={form.email}
        onChangeText={(value) => updateField('email', value)}
        error={errors.email}
        placeholder={form.role === 'student' ? `you@example.com or you${USM_STUDENT_DOMAIN}` : 'you@example.com'}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      {showUsmHint ? (
        <MessageBanner
          type="info"
          message={`Tip: use your ${USM_STUDENT_DOMAIN} email to get the full student discount after verification. Other emails get half.`}
        />
      ) : null}
      <FormInput
        label="Password"
        value={form.password}
        onChangeText={(value) => updateField('password', value)}
        error={errors.password}
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters, letters and numbers`}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <FormInput
        label="Confirm password"
        value={form.confirmPassword}
        onChangeText={(value) => updateField('confirmPassword', value)}
        error={errors.confirmPassword}
        placeholder="Type your password again"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />

      <PrimaryButton title="Create account" onPress={handleRegister} loading={loading} />
      <PrimaryButton
        title="I already have an account"
        variant="secondary"
        onPress={() => navigation.navigate('Login')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  roleRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  roleOption: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.md,
  },
  roleOptionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  roleLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  roleLabelSelected: { color: colors.primaryDark },
  roleHint: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  roleNote: { fontSize: 13, color: colors.textMuted, marginTop: -spacing.xs, marginBottom: spacing.md },
  error: { color: colors.error, fontSize: 13, marginTop: -spacing.sm, marginBottom: spacing.md },
});
