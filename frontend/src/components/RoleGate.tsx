// Decides whether the logged-in user may see a route (see lib/roles.js).
// The root layout wraps every screen in it, so tabs, links and typed URLs all
// go through the same check. While the profile loads nothing of the page is
// shown, so a vendor never sees a flash of the student tabs.
import { ReactNode } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import MessageBanner from "@/components/MessageBanner";
import PrimaryButton from "@/components/PrimaryButton";
import { useAuth } from "@/context/AuthContext";
import { homeFor, roleForRoute } from "@/lib/roles";
import { colors, spacing } from "@/theme";

type Auth = {
  profile: { role: string } | null;
  profileError: string | null;
  refreshProfile: () => void;
  signOut: () => void;
};

export default function RoleGate({ routeName, children }: { routeName: string; children: ReactNode }) {
  // AuthContext is plain JavaScript, so tell TypeScript what we read from it.
  const { profile, profileError, refreshProfile, signOut } = useAuth() as Auth;
  const neededRole = roleForRoute(routeName);

  if (!neededRole) return <>{children}</>;

  if (!profile) {
    return (
      <View style={styles.center}>
        {profileError ? (
          <View style={styles.error}>
            <MessageBanner type="error" message={profileError} />
            <PrimaryButton title="Try again" onPress={refreshProfile} />
            <PrimaryButton title="Log out" variant="secondary" onPress={signOut} />
          </View>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </View>
    );
  }

  if (profile.role !== neededRole) return <Redirect href={homeFor(profile.role)} />;
  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  error: { width: "100%", maxWidth: 420 },
});
