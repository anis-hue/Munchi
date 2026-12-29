import { useEffect } from "react";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { AuthProvider, useAuth } from "@/context/AuthContext";
import { AnimatedSplashOverlay } from "@/components/animated-icon";
import RoleGate from "@/components/RoleGate";
import { colors } from "@/theme";

// Screens outside the tabs that show a header (title + back arrow).
// Their content relies on it: the shared Screen component only adds
// safe-area space at the bottom. Every other route keeps no header,
// exactly as with the previous <Slot />.
const HEADER_TITLES: Record<string, string> = {
  "deal-detail": "Deal",
  "claim-qr": "Your claim",
  "edit-profile": "Edit profile",
  rewards: "Rewards & achievements",
  "orders/index": "My orders",
  "orders/[id]": "Order details",
  "food-profile": "Food preferences",
  "food-preferences": "Food preferences",
  "student-verification": "Student verification",
  "settings/index": "Account settings",
  "settings/password": "Change password",
  "settings/email": "Change email",
  "settings/delete-account": "Delete account",
};

SplashScreen.preventAutoHideAsync();

function AuthGuard() {
  const { session, initializing } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (initializing) return;

    const currentRoute = segments[0];
    const isAuthRoute = currentRoute === "login" || currentRoute === "register";

    if (!session && !isAuthRoute) {
      // Forget the previous user's screens, so "back" cannot return to them.
      if (router.canDismiss()) router.dismissAll();
      router.replace("/login");
    } else if (session && isAuthRoute) {
      // RoleGate sends vendors and admins on to their own dashboard.
      router.replace("/(tabs)");
    }
  }, [session, initializing, segments, router]);

  if (initializing) return null;

  // The native back arrow only appears when there is history to go back to,
  // so a page opened directly (reload or typed URL) had no way out. This
  // arrow goes back when it can, and otherwise opens the home tab.
  const headerBackButton = () => (
    <Pressable
      accessibilityLabel="Go back"
      hitSlop={8}
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace("/(tabs)");
        }
      }}
      style={{ paddingRight: 12 }}
    >
      <Ionicons name="arrow-back" size={24} color={colors.primary} />
    </Pressable>
  );

  // A Stack (not a Slot) so screens slide in, iOS swipe-back works and the
  // screens listed above get a header with a back arrow.
  // RoleGate checks every route, so typed URLs respect the role too.
  return (
    <Stack
      screenLayout={({ children, route }) => <RoleGate routeName={route.name}>{children}</RoleGate>}
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: "700" },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {Object.entries(HEADER_TITLES).map(([name, title]) => (
        <Stack.Screen
          key={name}
          name={name}
          options={{ headerShown: true, title, headerLeft: headerBackButton }}
        />
      ))}
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay />
        <AuthGuard />
      </ThemeProvider>
    </AuthProvider>
  );
}
