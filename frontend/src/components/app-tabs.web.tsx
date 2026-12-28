import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from "expo-router/ui";
import {
  Pressable,
  useColorScheme,
  View,
  StyleSheet,
  Text,
} from "react-native";
import { SymbolView } from "expo-symbols";

import { Colors, MaxContentWidth, Spacing } from "@/constants/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export default function AppTabs() {
  return (
    <Tabs>
      {/* @ts-expect-error "auto" is a web-only overflow value; it lets the page scroll in the browser. */}
      <TabSlot style={{ flex: 1, minHeight: 0, overflow: "auto" }} />

      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="house">Home</TabButton>
          </TabTrigger>

          <TabTrigger name="discover" href="/discover" asChild>
            <TabButton icon="safari">Explore</TabButton>
          </TabTrigger>

          <TabTrigger name="explore" href="/explore" asChild>
            <TabButton icon="sparkles">AI Recipe</TabButton>
          </TabTrigger>

          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton icon="person.crop.circle">Profile</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & {
  icon: string;
};

function TabButton({
  children,
  isFocused,
  icon,
  ref: _ref,
  ...props
}: TabButtonProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === "dark" ? "dark" : "light"];

  const webIcon =
    icon === "house"
      ? "house"
      : icon === "safari"
        ? "compass"
        : icon === "sparkles"
          ? "sparkles"
          : "person.crop.circle";

  return (
    <Pressable
      {...props}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        name={
          icon === "house"
            ? "home-outline"
            : icon === "safari"
              ? "compass-outline"
              : icon === "sparkles"
                ? "creation"
                : "account-circle-outline"
        }
        size={22}
        color={isFocused ? "#B9362B" : colors.textSecondary}
      />

      <Text
        style={[
          styles.tabLabel,
          {
            color: isFocused ? "#B9362B" : colors.textSecondary,
          },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}

function CustomTabList(props: TabListProps) {
  return (
    <View
      {...props}
      style={[styles.tabListContainer, { backgroundColor: "#FCFAF6" }]}
    >
      <View style={styles.innerContainer}>{props.children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    padding: Spacing.three,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  innerContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    width: "100%",
    maxWidth: MaxContentWidth,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingVertical: 12,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.6,
  },
});
