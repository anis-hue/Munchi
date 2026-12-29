// Back arrow for the FIRST screen of a nested section (admin, vendor).
// React Navigation only shows its own back arrow when the section's stack
// has an earlier screen, so the first screen would otherwise have none.
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { Pressable } from "react-native";

import { useAuth } from "@/context/AuthContext";
import { homeFor } from "@/lib/roles";
import { colors } from "@/theme";

export default function HeaderBackButton() {
  const router = useRouter();
  const { profile } = useAuth() as { profile: { role: string } | null };
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace(homeFor(profile?.role)))}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={{ marginRight: 8 }}
    >
      <MaterialCommunityIcons name="arrow-left" size={24} color={colors.primary} />
    </Pressable>
  );
}

// Use as Stack screenOptions: shows the arrow only on a section's first screen.
export function firstScreenBackOptions({ navigation }: { navigation: { getState: () => { index: number } } }) {
  return navigation.getState().index === 0 ? { headerLeft: () => <HeaderBackButton /> } : {};
}
