// Temporary home screen shown after login.
// Other modules (deals, discovery, recipes) will replace or link from this
// screen. Module 1 adds the "My profile" entry point here.
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import PrimaryButton from '../components/PrimaryButton';
import MessageBanner from '../components/MessageBanner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { colors, spacing } from '../theme';

export default function HomeScreen({ navigation }) {
  const { profile, profileError, refreshProfile, signOut } = useAuth();

  // First sign-in: students who have not saved or skipped food preferences
  // are taken to the picker once. Save and Skip both mark it as done.
  const needsPreferences =
    profile?.role === 'student' && profile?.preferences_onboarded === false;
  useEffect(() => {
    if (needsPreferences) {
      navigation.reset({ index: 0, routes: [{ name: 'FoodPreferences' }] });
    }
  }, [needsPreferences, navigation]);

  return (
    <Screen>
      {!profile && !profileError ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : null}

      {profileError ? (
        <>
          <MessageBanner type="error" message={profileError} />
          <PrimaryButton title="Try again" variant="secondary" onPress={refreshProfile} />
        </>
      ) : null}

      {profile ? (
        <View style={styles.card}>
          <Text style={styles.greeting}>Welcome, {profile.full_name || 'there'}!</Text>
          <StatusBadge type="role" value={profile.role} verificationStatus={profile.verification_status} />
        </View>
      ) : null}

      <PrimaryButton
        title="Discover nearby deals"
        onPress={() => navigation.navigate('DiscoverDeals')}
      />
      {profile?.role === 'student' ? (
        <PrimaryButton
          title="Browse deals"
          variant="secondary"
          onPress={() => navigation.navigate('DealsList')}
        />
      ) : null}
      {profile?.role === 'student' ? (
        <PrimaryButton
          title="My claims"
          variant="secondary"
          onPress={() => navigation.navigate('MyClaims')}
        />
      ) : null}
      {profile?.role === 'vendor' || profile?.role === 'admin' ? (
        <PrimaryButton
          title="Manage deals"
          variant="secondary"
          onPress={() => navigation.navigate('ManageDeals')}
        />
      ) : null}
      {profile?.role === 'vendor' || profile?.role === 'admin' ? (
        <PrimaryButton
          title="Verify claim at counter"
          variant="secondary"
          onPress={() => navigation.navigate('VerifyClaim')}
        />
      ) : null}
      {profile?.role === 'admin' ? (
        <PrimaryButton
          title="Admin dashboard"
          variant="secondary"
          onPress={() => navigation.navigate('AdminDashboard')}
        />
      ) : null}
      <PrimaryButton
        title="My profile"
        variant="secondary"
        onPress={() => navigation.navigate('Profile')}
      />
      <PrimaryButton title="Log out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  greeting: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
});
