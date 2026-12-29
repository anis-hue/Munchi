// Admin section: /admin, /admin/reports, /admin/users(/[id]),
// /admin/verifications, /admin/vendors(/[id]), /admin/activity.
//
// The role check here only keeps non-admins away from screens they cannot
// use. The real protection is on the server: every /admin endpoint in
// backend/routers/admin.py answers 403 to anyone whose role in the database
// is not "admin", whatever the app shows.
import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useAuth } from "@/context/AuthContext";
import { colors } from "@/theme";
import { firstScreenBackOptions } from "@/components/HeaderBackButton";

export default function AdminLayout() {
  // AuthContext is plain JavaScript, so tell TypeScript what we read from it.
  const { profile } = useAuth() as { profile: { role: string } | null };

  if (!profile) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (profile.role !== "admin") {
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
      <Stack.Screen name="index" options={{ title: "Admin dashboard" }} />
      <Stack.Screen name="reports" options={{ title: "Reports & analytics" }} />
      <Stack.Screen name="users/index" options={{ title: "Manage users" }} />
      <Stack.Screen name="users/[id]" options={{ title: "Account" }} />
      <Stack.Screen name="verifications" options={{ title: "Student verification" }} />
      <Stack.Screen name="vendors/index" options={{ title: "Manage vendors" }} />
      <Stack.Screen name="vendors/[id]" options={{ title: "Shop" }} />
      <Stack.Screen name="activity" options={{ title: "Activity log" }} />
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
