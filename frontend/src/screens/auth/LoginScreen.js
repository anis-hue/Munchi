// Login screen: email + password, validated before calling Supabase.
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { useAuth } from '../../context/AuthContext';
import { validateLogin } from '../../lib/validation';
import { colors, spacing } from '../../theme';

export default function LoginScreen({ navigation, route }) {
  const { signIn, authNotice, clearAuthNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Message passed from the Register screen after a successful sign-up.
  const successMessage = route.params?.message;

  async function handleLogin() {
    setSubmitError(null);
    clearAuthNotice();
    const validationErrors = validateLogin({ email, password });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    try {
      await signIn({ email, password });
      // Success: the navigator switches to the app automatically.
    } catch (error) {
      setSubmitError(error.message);
      setLoading(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <Text style={styles.logo}>Munchi</Text>
      <Text style={styles.subtitle}>Discounted campus food, near you.</Text>

      <MessageBanner type="success" message={!submitError ? successMessage : null} />
      <MessageBanner type="error" message={submitError || authNotice} />

      <FormInput
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@student.usm.my"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <FormInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="Your password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={handleLogin}
      />

      <PrimaryButton title="Log in" onPress={handleLogin} loading={loading} />

      <Pressable
        onPress={() => navigation.navigate('Register')}
        style={styles.linkContainer}
        accessibilityRole="link"
      >
        <Text style={styles.linkText}>
          New to Munchi? <Text style={styles.link}>Create an account</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.primary,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  linkContainer: { marginTop: spacing.lg, alignItems: 'center', padding: spacing.sm },
  linkText: { color: colors.textMuted, fontSize: 15 },
  link: { color: colors.primary, fontWeight: '700' },
});
