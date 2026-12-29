// Profile screen: a personal dashboard for the logged-in user.
//
// Sections (each one only shows for the roles it applies to):
//   Header               - everyone: avatar, name, email, account type, status
//   My Munchi Impact     - students: meals rescued, money saved, orders, points
//   Rewards              - students: level, next achievement, badges
//   My Munchi            - students: my orders, food preferences
//   Student verification - students: status, benefits, university, deals unlocked
//   Shop dashboard       - vendors: shop info, performance, sales, listings,
//                          orders received (see VendorDashboard)
//   Shop settings        - vendors: halal switch for their shop
//   Your access          - vendors and admins: what the role may do
//   Administration       - admins: links to the admin tools
//   Account              - everyone: settings, edit profile, log out
//
// Hiding a section here is only for a tidy screen: every action behind it is
// checked again by the backend using the role stored in the database.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import ShopHalalSettings from '../../components/ShopHalalSettings';
import ProfileHeader from '../../components/profile/ProfileHeader';
import SectionCard from '../../components/profile/SectionCard';
import MenuRow from '../../components/profile/MenuRow';
import ImpactSection from '../../components/profile/ImpactSection';
import VerificationCard from '../../components/profile/VerificationCard';
import RewardsSummary from '../../components/profile/RewardsSummary';
import VendorDashboard from '../../components/profile/VendorDashboard';
import PermissionsCard from '../../components/profile/PermissionsCard';
import { useAuth } from '../../context/AuthContext';
import { confirmAction } from '../../lib/confirm';
import { useImpact } from '../../lib/useImpact';
import { useApiData } from '../../lib/useApiData';
import { colors, spacing, tints } from '../../theme';

// A tab screen has no header, so keep content below the phone's status bar.
const SAFE_EDGES = ['top', 'bottom'];

export default function ProfileScreen({ navigation, route }) {
  const { user, profile, profileError, refreshProfile, signOut } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  // Only students claim deals, so only they have impact and rewards.
  const isStudent = profile?.role === 'student';
  const impact = useImpact(isStudent);
  const reloadImpact = impact.reload;
  // The server answers these only for the right role; asking for the wrong
  // one would just get a 403, so we don't.
  const isVendor = profile?.role === 'vendor';
  const shop = useApiData('/users/me/shop-summary', isVendor);
  const reloadShop = shop.reload;
  const showsPermissions = isVendor || profile?.role === 'admin';
  const permissions = useApiData('/users/me/permissions', showsPermissions);
  const reloadPermissions = permissions.reload;

  // Reload the profile each time this screen is opened, so changes made by
  // an administrator (e.g. verification approved) show up straight away.
  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshCount((n) => n + 1);
    await Promise.all([refreshProfile(), reloadImpact(), reloadShop(), reloadPermissions()]);
    setRefreshing(false);
  }, [refreshProfile, reloadImpact, reloadShop, reloadPermissions]);

  async function handleLogOut() {
    const confirmed = await confirmAction({
      title: 'Log out?',
      message: 'You will need to log in again to use Munchi.',
      confirmText: 'Log out',
      destructive: true,
    });
    if (confirmed) await signOut();
  }

  if (!profile) {
    return (
      <Screen edges={SAFE_EDGES}>
        {profileError ? (
          <>
            <MessageBanner type="error" message={profileError} />
            <PrimaryButton title="Try again" variant="secondary" onPress={refreshProfile} />
          </>
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading your profile…</Text>
          </View>
        )}
      </Screen>
    );
  }

  const role = profile.role;
  const verificationStatus = profile.verification_status;

  return (
    <Screen edges={SAFE_EDGES} onRefresh={onRefresh} refreshing={refreshing}>
      {/* Success message passed back from the Edit Profile screen. */}
      <MessageBanner type="success" message={route?.params?.message} />
      <MessageBanner type="error" message={profileError} />

      <ProfileHeader
        profile={profile}
        email={user?.email ?? profile.email}
        onEditProfile={() => navigation.navigate('EditProfile')}
      />

      {isStudent ? (
        <>
          <ImpactSection
            data={impact.data}
            loading={impact.loading}
            error={impact.error}
            onRetry={impact.reload}
          />
          <RewardsSummary data={impact.data} onSeeAll={() => navigation.navigate('Rewards')} />
        </>
      ) : null}

      {isStudent ? (
        <>
          <SectionCard title="My Munchi" icon="silverware-fork-knife">
            <MenuRow
              icon="receipt-text-outline"
              tint={tints.blue}
              label="My orders"
              subtitle={
                impact.data
                  ? `${impact.data.impact.completed_orders} completed · saved RM ${impact.data.impact.money_saved.toFixed(2)}`
                  : 'Your claims and purchases'
              }
              onPress={() => navigation.navigate('MyOrders')}
            />
            <MenuRow
              icon="food-apple-outline"
              tint={tints.green}
              label="Food preferences"
              subtitle={
                profile.preferences?.length
                  ? `${profile.preferences.length} selected · allergies, price, pickup`
                  : 'Favourites, diet, allergies, price, pickup'
              }
              onPress={() => navigation.navigate('FoodProfile')}
              last
            />
          </SectionCard>

          <VerificationCard
            status={verificationStatus}
            refreshKey={refreshCount}
            onOpen={() => navigation.navigate('StudentVerification')}
          />
        </>
      ) : null}

      {isVendor ? (
        <>
          <VendorDashboard
            data={shop.data}
            loading={shop.loading}
            error={shop.error}
            onRetry={shop.reload}
            onManageDeals={() => navigation.navigate('ManageDeals')}
            onVerifyClaim={() => navigation.navigate('VerifyClaim')}
          />
          <ShopHalalSettings />
        </>
      ) : null}

      {showsPermissions ? (
        <PermissionsCard
          title={role === 'admin' ? 'Administrator account' : 'Your vendor access'}
          data={permissions.data}
          loading={permissions.loading}
          error={permissions.error}
          accountStatus={profile.account_status}
          lastSignIn={user?.last_sign_in_at}
        />
      ) : null}

      {role === 'admin' ? (
        <SectionCard title="Administration" icon="shield-account-outline" tint={tints.grey}>
          <MenuRow
            icon="view-dashboard-outline"
            label="Admin dashboard"
            subtitle="Platform numbers at a glance"
            onPress={() => navigation.navigate('AdminDashboard')}
          />
          <MenuRow
            icon="account-check-outline"
            tint={tints.purple}
            label="Review verifications"
            subtitle="Approve or reject student requests"
            onPress={() => navigation.navigate('AdminVerifications')}
          />
          <MenuRow
            icon="account-group-outline"
            tint={tints.blue}
            label="Manage users"
            subtitle="Search, suspend or reactivate accounts"
            onPress={() => navigation.navigate('AdminUsers')}
          />
          <MenuRow
            icon="storefront-outline"
            tint={tints.green}
            label="Manage vendors"
            subtitle="Approve shops, owners, halal, visibility"
            onPress={() => navigation.navigate('AdminVendors')}
          />
          <MenuRow
            icon="tag-edit-outline"
            tint={tints.orange}
            label="All deals"
            subtitle="Edit any shop's deals, verify any claim"
            onPress={() => navigation.navigate('ManageDeals')}
            last
          />
        </SectionCard>
      ) : null}

      <SectionCard title="Account" icon="cog-outline" tint={tints.grey}>
        <MenuRow
          icon="cog-outline"
          label="Account settings"
          subtitle="Photo, email, password, notifications, privacy"
          onPress={() => navigation.navigate('AccountSettings')}
        />
        <MenuRow
          icon="account-edit-outline"
          label="Edit profile"
          subtitle="Name and phone number"
          onPress={() => navigation.navigate('EditProfile')}
        />
        <MenuRow icon="logout" label="Log out" onPress={handleLogOut} danger last />
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', marginTop: spacing.xl * 2, gap: spacing.md },
  loadingText: { fontSize: 14, color: colors.textMuted },
});
