// Student Verification screen.
// Shows the student's status (Not verified / Pending / Approved / Rejected),
// their latest request, and lets them submit a request when allowed.
// The backend decides whether a request is allowed (GET /verification/me),
// so the screen and the server always agree.
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Screen from "../../components/Screen";
import PrimaryButton from "../../components/PrimaryButton";
import MessageBanner from "../../components/MessageBanner";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import { USM_STUDENT_DOMAIN } from "../../lib/validation";
import { colors, spacing } from "../../theme";

const STATUS_TEXT = {
  unverified:
    "You have not been verified yet. Verified USM students can see student-only deals.",
  pending: "Your request has been sent. An administrator will review it soon.",
  approved: "You are a verified USM student. Student-only deals are unlocked!",
  rejected:
    "Your last request was rejected. Check the reason below, then you can try again.",
};

function formatDateTime(isoDate) {
  if (!isoDate) return null;
  return new Date(isoDate).toLocaleString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function StudentVerificationScreen() {
  const { refreshProfile } = useAuth();
  const [verification, setVerification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const loadVerification = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await apiRequest("/verification/me");
      setVerification(data);
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload whenever the screen is opened, to pick up an admin's decision.
  useEffect(() => {
    const timer = setTimeout(() => {
      loadVerification();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadVerification]);

  async function handleSubmit() {
    setSubmitError(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      await apiRequest("/verification/request", { method: "POST" });
      setSuccessMessage("Request submitted! Your status is now Pending.");
      // Update this screen and the shared profile (Profile screen badge).
      await Promise.all([loadVerification(), refreshProfile()]);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loader}
        />
      </Screen>
    );
  }

  if (!verification) {
    return (
      <Screen>
        <MessageBanner type="error" message={loadError} />
        <PrimaryButton
          title="Try again"
          variant="secondary"
          onPress={loadVerification}
        />
      </Screen>
    );
  }

  const {
    verification_status: status,
    email,
    can_request,
    reason,
    latest_request: latest,
  } = verification;

  return (
    <Screen>
      <MessageBanner type="success" message={successMessage} />
      <MessageBanner type="error" message={submitError || loadError} />

      <View style={styles.card}>
        <Text style={styles.title}>Verification status</Text>
        <StatusBadge type="verification" value={status} />
        <Text style={styles.body}>{STATUS_TEXT[status]}</Text>
      </View>

      {latest ? (
        <View style={styles.card}>
          <Text style={styles.title}>Latest request</Text>
          <Text style={styles.detail}>USM email: {latest.usm_email}</Text>
          <Text style={styles.detail}>
            Submitted: {formatDateTime(latest.submitted_at)}
          </Text>
          {latest.reviewed_at ? (
            <Text style={styles.detail}>
              Reviewed: {formatDateTime(latest.reviewed_at)}
            </Text>
          ) : null}
          {latest.status === "rejected" && latest.rejection_reason ? (
            <Text style={styles.reason}>Reason: {latest.rejection_reason}</Text>
          ) : null}
        </View>
      ) : null}

      {status !== "approved" && status !== "pending" ? (
        <View style={styles.card}>
          <Text style={styles.title}>How verification works</Text>
          <Text style={styles.body}>
            1. Your Munchi account must use your {USM_STUDENT_DOMAIN} email, and
            you must have confirmed it.{"\n"}
            2. Submit a request below.{"\n"}
            3. A Munchi administrator checks it and approves or rejects it.
          </Text>
          <Text style={styles.detail}>Your account email: {email}</Text>
        </View>
      ) : null}

      {can_request ? (
        <PrimaryButton
          title={
            status === "rejected"
              ? "Submit a new request"
              : "Submit verification request"
          }
          onPress={handleSubmit}
          loading={submitting}
        />
      ) : status !== "approved" && status !== "pending" ? (
        // Explain why the button is missing (e.g. not a USM email).
        <MessageBanner type="info" message={reason} />
      ) : null}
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
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.sm,
  },
  body: {
    fontSize: 14,
    color: colors.text,
    marginTop: spacing.sm,
    lineHeight: 21,
  },
  detail: { fontSize: 14, color: colors.textMuted, marginTop: spacing.xs },
  reason: {
    fontSize: 14,
    color: colors.error,
    marginTop: spacing.sm,
    fontWeight: "600",
  },
});
