// Profile screen: shows the logged-in user's details, account type,
// account status and (for students) verification status.
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Screen from "../../components/Screen";
import PrimaryButton from "../../components/PrimaryButton";
import MessageBanner from "../../components/MessageBanner";
import StatusBadge from "../../components/StatusBadge";
import ShopHalalSettings from "../../components/ShopHalalSettings";
import { useAuth } from "../../context/AuthContext";
import { colors, spacing } from "../../theme";

// Explains each verification status in plain words.
const VERIFICATION_HELP = {
  unverified: "Verify your USM student status to unlock student-only deals.",
  pending:
    "Your verification request is waiting for an administrator to review it.",
  approved: "You are a verified USM student. Student-only deals are unlocked.",
  rejected:
    "Your verification request was rejected. You can submit a new request.",
};

function formatDate(isoDate) {
  if (!isoDate) return "-";
  return new Date(isoDate).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// One "Label: value" row inside the card.
function DetailRow({ label, children }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {typeof children === "string" ? (
        <Text style={styles.rowValue}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

export default function ProfileScreen({ navigation, route }) {
  const { user, profile, profileError, refreshProfile, signOut } = useAuth();

  // Reload the profile each time this screen is opened, so changes made by
  // an administrator (e.g. verification approved) show up straight away.
  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  if (!profile) {
    return (
      <Screen>
        {profileError ? (
          <>
            <MessageBanner type="error" message={profileError} />
            <PrimaryButton
              title="Try again"
              variant="secondary"
              onPress={refreshProfile}
            />
          </>
        ) : (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loader}
          />
        )}
      </Screen>
    );
  }

  const isStudent = profile.role === "student";

  return (
    <Screen>
      {/* Success message passed back from the Edit Profile screen. */}
      <MessageBanner type="success" message={route.params?.message} />
      <MessageBanner type="error" message={profileError} />

      <View style={styles.card}>
        <Text style={styles.name}>{profile.full_name || "No name yet"}</Text>
        <StatusBadge type="role" value={profile.role} email={user?.email ?? profile.email} />

        <View style={styles.divider} />

        <DetailRow label="Email">{user?.email ?? profile.email}</DetailRow>
        <DetailRow label="Phone">{profile.phone || "Not added"}</DetailRow>
        <DetailRow label="Account status">
          <StatusBadge type="account" value={profile.account_status} />
        </DetailRow>
        <DetailRow label="Member since">
          {formatDate(profile.created_at)}
        </DetailRow>
      </View>

      {isStudent ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Student verification</Text>
          <StatusBadge
            type="verification"
            value={profile.verification_status}
          />
          <Text style={styles.help}>
            {VERIFICATION_HELP[profile.verification_status]}
          </Text>
          <PrimaryButton
            title={
              profile.verification_status === "approved"
                ? "View verification"
                : "Verify student status"
            }
            variant="secondary"
            onPress={() => navigation.navigate("StudentVerification")}
          />
        </View>
      ) : null}

      {profile.role === "vendor" ? <ShopHalalSettings /> : null}

      {isStudent ? (
        <PrimaryButton
          title="Food preferences"
          variant="secondary"
          onPress={() =>
            navigation.navigate("FoodPreferences", { editing: true })
          }
        />
      ) : null}
      <PrimaryButton
        title="Edit profile"
        onPress={() => navigation.navigate("EditProfile")}
      />
      <PrimaryButton title="Log out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
    marginBottom: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  rowLabel: { fontSize: 14, color: colors.textMuted },
  rowValue: {
    fontSize: 15,
    color: colors.text,
    fontWeight: "500",
    flexShrink: 1,
    textAlign: "right",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.sm,
  },
  help: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: spacing.sm,
    lineHeight: 20,
  },
});
