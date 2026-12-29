// Vendor section. The four tabs live in (tabs); the screens below open on
// top of them. RoleGate in the root layout keeps other roles out, and the
// server answers 403 to anyone who is not a vendor (or, for deals, an admin).
import { Stack } from "expo-router";

import { firstScreenBackOptions } from "@/components/HeaderBackButton";
import { colors } from "@/theme";

export default function VendorLayout() {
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
      <Stack.Screen name="deal-form" options={{ title: "Deal" }} />
      <Stack.Screen name="verify-claim" options={{ title: "Verify a claim" }} />
      <Stack.Screen name="orders/[id]" options={{ title: "Order details" }} />
    </Stack>
  );
}
