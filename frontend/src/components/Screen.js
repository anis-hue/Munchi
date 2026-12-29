// A standard page wrapper: safe-area padding, scrolling, and keeps the
// keyboard from covering text fields. Reuse it for every form screen.
// Pass `wide` to use the full width on tablets and laptops (phones look the same).
// Pass `top` for something above the content that spans the full width.
// Pass `onRefresh` + `refreshing` to enable pull-down-to-refresh.
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useWide } from "./layout/Responsive";
import { colors, spacing } from "../theme";

export default function Screen({
  children,
  edges = ["bottom"],
  onRefresh,
  refreshing = false,
  wide = false,
  top = null,
}) {
  const isWide = useWide();
  const contentStyle = [styles.content, wide && isWide && styles.wide];
  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={{ flex: 1, minHeight: 0 }}
          contentContainerStyle={top ? styles.grow : contentStyle}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
              />
            ) : undefined
          }
        >
          {top}
          {top ? <View style={contentStyle}>{children}</View> : children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, minHeight: 0, backgroundColor: colors.background },
  flex: { flex: 1, minHeight: 0 },
  grow: { flexGrow: 1 },
  content: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: 120,
    width: "100%",
    maxWidth: 480, // keeps forms readable on tablets and web
    alignSelf: "center",
  },
  wide: { maxWidth: 1160 },
});
