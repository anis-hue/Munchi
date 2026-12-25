// Decides which screens exist based on login state.
// Logged out -> only Login and Register exist, so protected screens
// cannot be opened at all. Logged in -> the app screens.
// Admin screens are only registered when profile.role === 'admin'.
// This is for convenience only: the backend refuses non-admins anyway.
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import HomeScreen from '../screens/HomeScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import StudentVerificationScreen from '../screens/verification/StudentVerificationScreen';
import DealsListScreen from '../screens/deals/DealsListScreen';
import DealDetailScreen from '../screens/deals/DealDetailScreen';
import ManageDealsScreen from '../screens/deals/ManageDealsScreen';
import DealFormScreen from '../screens/deals/DealFormScreen';
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import AdminUsersScreen from '../screens/admin/AdminUsersScreen';
import AdminVerificationsScreen from '../screens/admin/AdminVerificationsScreen';
import AdminVendorsScreen from '../screens/admin/AdminVendorsScreen';
import DiscoverDealsScreen from '../screens/discovery/DiscoverDealsScreen';
import VendorDealsScreen from '../screens/discovery/VendorDealsScreen';
import FoodPreferencesScreen from '../screens/preferences/FoodPreferencesScreen';
import ClaimQRScreen from '../screens/redemptions/ClaimQRScreen';
import MyClaimsScreen from '../screens/redemptions/MyClaimsScreen';
import VerifyClaimScreen from '../screens/redemptions/VerifyClaimScreen';
import { colors } from '../theme';

const Stack = createNativeStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.primary,
  headerTitleStyle: { color: colors.text, fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function AppNavigator() {
  const { session, profile, initializing } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const canManageDeals = profile?.role === 'vendor' || isAdmin;

  // While the saved session is being restored, show a spinner instead of
  // flashing the login screen.
  if (initializing) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      {session ? (
        <>
          <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Munchi' }} />
          <Stack.Screen
            name="DiscoverDeals"
            component={DiscoverDealsScreen}
            options={{ title: 'Nearby deals' }}
          />
          <Stack.Screen
            name="VendorDeals"
            component={VendorDealsScreen}
            options={({ route }) => ({ title: route.params?.vendorName || 'Store deals' })}
          />
          <Stack.Screen name="DealsList" component={DealsListScreen} options={{ title: 'Browse deals' }} />
          <Stack.Screen name="DealDetail" component={DealDetailScreen} options={{ title: 'Deal details' }} />
          <Stack.Screen
            name="FoodPreferences"
            component={FoodPreferencesScreen}
            options={{ title: 'Food preferences' }}
          />
          <Stack.Screen name="ClaimQR" component={ClaimQRScreen} options={{ title: 'Your claim' }} />
          <Stack.Screen name="MyClaims" component={MyClaimsScreen} options={{ title: 'My claims' }} />
          <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'My profile' }} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Edit profile' }} />
          <Stack.Screen
            name="StudentVerification"
            component={StudentVerificationScreen}
            options={{ title: 'Student verification' }}
          />
          {canManageDeals ? (
            <>
              <Stack.Screen name="ManageDeals" component={ManageDealsScreen} options={{ title: 'Manage deals' }} />
              <Stack.Screen name="DealForm" component={DealFormScreen} options={{ title: 'Deal' }} />
              <Stack.Screen name="VerifyClaim" component={VerifyClaimScreen} options={{ title: 'Verify at counter' }} />
            </>
          ) : null}
          {isAdmin ? (
            <>
              <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: 'Admin dashboard' }} />
              <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: 'Manage users' }} />
              <Stack.Screen
                name="AdminVerifications"
                component={AdminVerificationsScreen}
                options={{ title: 'Review verifications' }}
              />
              <Stack.Screen name="AdminVendors" component={AdminVendorsScreen} options={{ title: 'Vendor halal status' }} />
            </>
          ) : null}
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
