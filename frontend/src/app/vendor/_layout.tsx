// Vendor section: /vendor/deals, /vendor/deal-form, /vendor/verify-claim.
//
// Admins may open it too, because the deals and claims endpoints let admins
// manage any shop (MANAGER_ROLES in backend/routers/deals.py and
// redemptions.py). The role check here only keeps students away from screens
// they cannot use. The real protection is on the server: those endpoints
// answer 403 to anyone whose role in the database is not vendor or admin,
// and a vendor can only change deals of shops they own.
import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useAuth } from "@/context/AuthContext";
import { colors } from "@/theme";
import { firstScreenBackOptions } from "@/components/HeaderBackButton";

const ALLOWED_ROLES = ["vendor", "admin"];

export default function VendorLayout() {
  // AuthContext is plain JavaScript, so tell TypeScript what we read from it.
  const { profile } = useAuth() as { profile: { role: string } | null };

  if (!profile) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!ALLOWED_ROLES.includes(profile.role)) {
    return <Redirect href="/(tabs)/profile" />;
  }

  return (
    <Stack
      screenOptions={(props) => ({
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: "700" },
        contentStyle: { backgroundColor: colors.background },
        // The section's first screen gets a back arrow to where you came from.
        ...firstScreenBackOptions(props),
      })}
    >
      <Stack.Screen name="deals" options={{ title: "Manage deals" }} />
      <Stack.Screen name="deal-form" options={{ title: "Deal" }} />
      <Stack.Screen name="verify-claim" options={{ title: "Verify a claim" }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});
