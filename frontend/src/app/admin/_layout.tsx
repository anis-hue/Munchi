// Admin section. The four tabs live in (tabs); the screens below open on top
// of them. RoleGate in the root layout keeps other roles out. The real
// protection is on the server: every /admin endpoint answers 403 to anyone
// whose role in the database is not "admin", whatever the app shows.
import { Stack } from "expo-router";

import { firstScreenBackOptions } from "@/components/HeaderBackButton";
import { colors } from "@/theme";

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={(props) => ({
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: "700" },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
        // A screen opened by its URL gets a back arrow to the dashboard.
        ...firstScreenBackOptions(props),
      })}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="reports" options={{ title: "Reports & analytics" }} />
      <Stack.Screen name="activity" options={{ title: "Activity log" }} />
      <Stack.Screen name="users/[id]" options={{ title: "Account" }} />
      <Stack.Screen name="vendors/[id]" options={{ title: "Shop" }} />
      <Stack.Screen name="deal-form" options={{ title: "Deal" }} />
      <Stack.Screen name="verify-claim" options={{ title: "Verify a claim" }} />
    </Stack>
  );
}
