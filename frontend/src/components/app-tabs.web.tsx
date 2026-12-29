// Bottom tab bar in the browser, for every role. The phone version is
// app-tabs.tsx. The tabs themselves are listed once, in lib/roles.js.
import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from "expo-router/ui";
import { ComponentProps } from "react";
import { Pressable, View, StyleSheet, Text } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useWide } from "@/components/layout/Responsive";
import { Spacing } from "@/constants/theme";
import { ROLE_TABS } from "@/lib/roles";
import { colors } from "@/theme";

export default function AppTabs({ role }: { role: keyof typeof ROLE_TABS }) {
  const wide = useWide();
  return (
    <Tabs>
      {/* @ts-expect-error "auto" is a web-only overflow value; it lets the page scroll in the browser. */}
      <TabSlot style={{ flex: 1, minHeight: 0, overflow: "auto" }} />

      <TabList asChild>
        <CustomTabList>
          {ROLE_TABS[role].map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href as "/"} asChild>
              <TabButton icon={tab.icon} fullLabel={tab.label}>
                {(!wide && "shortLabel" in tab && tab.shortLabel) || tab.label}
              </TabButton>
            </TabTrigger>
          ))}
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & {
  icon: string;
  fullLabel: string;
};

function TabButton({
  children,
  isFocused,
  icon,
  fullLabel,
  ref: _ref,
  ...props
}: TabButtonProps) {
  const color = isFocused ? colors.primary : colors.textMuted;
  return (
    <Pressable
      {...props}
      accessibilityLabel={fullLabel}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        name={icon as ComponentProps<typeof MaterialCommunityIcons>["name"]}
        size={22}
        color={color}
      />
      <Text style={[styles.tabLabel, { color }]}>{children}</Text>
    </Pressable>
  );
}

function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.tabListContainer}>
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
    backgroundColor: colors.background,
  },
  innerContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    width: "100%",
    maxWidth: 960,
    backgroundColor: colors.surface,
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
    textAlign: "center",
  },
  pressed: {
    opacity: 0.6,
  },
});
