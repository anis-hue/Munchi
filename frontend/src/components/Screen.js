// A standard page wrapper: safe-area padding, scrolling, and keeps the
// keyboard from covering text fields. Reuse it for every form screen.
// Pass `onRefresh` + `refreshing` to enable pull-down-to-refresh.
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, spacing } from "../theme";

export default function Screen({
  children,
  edges = ["bottom"],
  onRefresh,
  refreshing = false,
  wide = false,
}) {
  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={{ flex: 1, minHeight: 0 }}
          contentContainerStyle={[styles.content, wide && styles.contentWide]}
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
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, minHeight: 0, backgroundColor: colors.background },
  flex: { flex: 1, minHeight: 0 },
  content: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: 120,
    width: "100%",
    maxWidth: 480, // keeps forms readable on tablets and web
    alignSelf: "center",
  },
  // Opt-in for pages that show better across the full window (e.g. deal detail).
  contentWide: { maxWidth: 1080 },
});
