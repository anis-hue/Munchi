// Admin > Review verifications: approve or reject student verification
// requests. Rejecting requires a reason, which the student will see.
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router'; // Expo Router's own copy: the @react-navigation one finds no navigator here
import Screen from '../../components/Screen';
import MunchiHeader from '../../components/MunchiHeader';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import StatusBadge from '../../components/StatusBadge';
import FilterChips from '../../components/FilterChips';
import { CardGrid } from '../../components/layout/Responsive';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { colors, spacing } from '../../theme';

const STATUS_TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

function formatDateTime(isoDate) {
  if (!isoDate) return '-';
  return new Date(isoDate).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function AdminVerificationsScreen({ header }) {
  const [statusTab, setStatusTab] = useState('pending');
  const [requests, setRequests] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);
  // Which request is showing the "reason for rejection" box.
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reasonError, setReasonError] = useState(null);
  // Counts requests so a slow answer for an old tab can't overwrite the
  // list of the tab you switched to.
  const latestRequest = useRef(0);

  const loadRequests = useCallback(async () => {
    const requestNumber = ++latestRequest.current;
    try {
      const data = await apiRequest(`/admin/verifications?status=${statusTab}&page_size=50`);
      if (requestNumber !== latestRequest.current) return; // outdated answer
      setRequests(data.requests);
      setTotal(data.total);
      setError(null);
    } catch (loadError) {
      if (requestNumber === latestRequest.current) setError(loadError.message);
    } finally {
      if (requestNumber === latestRequest.current) setLoading(false);
    }
  }, [statusTab]);

  // Reload when the screen opens and whenever the tab changes.
  useFocusEffect(
    useCallback(() => {
      loadRequests();
    }, [loadRequests])
  );

  function changeTab(newTab) {
    if (newTab === statusTab) return;
    setLoading(true);
    setSuccessMessage(null);
    setRejectingId(null);
    setStatusTab(newTab);
  }

  // After a decision, remove the request from the Pending list.
  function removeFromList(requestId) {
    setRequests((current) => current.filter((item) => item.id !== requestId));
    setTotal((current) => Math.max(0, current - 1));
  }

  async function handleApprove(request) {
    const name = request.student?.full_name || request.usm_email;
    const confirmed = await confirmAction({
      title: 'Approve this student?',
      message: `${name} (${request.usm_email}) will be verified and can see student-only deals.`,
      confirmText: 'Approve',
    });
    if (!confirmed) return;

    setBusyId(request.id);
    setError(null);
    setSuccessMessage(null);
    try {
      await apiRequest(`/admin/verifications/${request.id}/approve`, { method: 'POST' });
      removeFromList(request.id);
      setSuccessMessage(`${name} is now a verified student.`);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusyId(null);
    }
  }

  function startReject(request) {
    setRejectingId(request.id);
    setRejectReason('');
    setReasonError(null);
  }

  async function handleReject(request) {
    if (rejectReason.trim().length < 3) {
      setReasonError('Please give a reason (at least 3 characters). The student will see it.');
      return;
    }
    const name = request.student?.full_name || request.usm_email;

    setBusyId(request.id);
    setError(null);
    setSuccessMessage(null);
    try {
      await apiRequest(`/admin/verifications/${request.id}/reject`, {
        method: 'POST',
        body: { reason: rejectReason.trim() },
      });
      removeFromList(request.id);
      setRejectingId(null);
      setSuccessMessage(`Request from ${name} was rejected.`);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen edges={header ? ['top', 'bottom'] : ['bottom']} top={header ? <MunchiHeader /> : null} wide>
      {header}
      <FilterChips options={STATUS_TABS} value={statusTab} onChange={changeTab} />

      <MessageBanner type="success" message={successMessage} />
      <MessageBanner type="error" message={error} />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <>
          <Text style={styles.count}>
            {total} {statusTab} request{total === 1 ? '' : 's'}
          </Text>
          {requests.length === 0 ? (
            <Text style={styles.empty}>
              {statusTab === 'pending' ? 'No requests waiting for review. 🎉' : 'Nothing here yet.'}
            </Text>
          ) : null}

          <CardGrid>
          {requests.map((request) => {
            const isBusy = busyId === request.id;
            const isRejecting = rejectingId === request.id;
            return (
              <View key={request.id} style={styles.card}>
                <Text style={styles.name}>{request.student?.full_name || 'No name'}</Text>
                <Text style={styles.detail}>{request.usm_email}</Text>
                <Text style={styles.detail}>Submitted: {formatDateTime(request.submitted_at)}</Text>
                <View style={styles.badges}>
                  <StatusBadge type="verification" value={request.status} />
                  {request.student?.account_status === 'suspended' ? (
                    <StatusBadge type="account" value="suspended" />
                  ) : null}
                </View>

                {request.status !== 'pending' ? (
                  <>
                    <Text style={styles.detail}>
                      Reviewed: {formatDateTime(request.reviewed_at)}
                      {request.reviewer?.full_name ? ` by ${request.reviewer.full_name}` : ''}
                    </Text>
                    {request.rejection_reason ? (
                      <Text style={styles.reason}>Reason: {request.rejection_reason}</Text>
                    ) : null}
                  </>
                ) : isRejecting ? (
                  <View style={styles.rejectBox}>
                    <FormInput
                      label="Reason for rejection"
                      value={rejectReason}
                      onChangeText={setRejectReason}
                      error={reasonError}
                      placeholder="e.g. This email is not a USM student email"
                      maxLength={500}
                      multiline
                    />
                    <PrimaryButton title="Confirm rejection" onPress={() => handleReject(request)} loading={isBusy} />
                    <PrimaryButton
                      title="Cancel"
                      variant="secondary"
                      onPress={() => setRejectingId(null)}
                      disabled={isBusy}
                    />
                  </View>
                ) : (
                  <View style={styles.actions}>
                    <View style={styles.actionButton}>
                      <PrimaryButton title="Approve" onPress={() => handleApprove(request)} loading={isBusy} />
                    </View>
                    <View style={styles.actionButton}>
                      <PrimaryButton
                        title="Reject"
                        variant="secondary"
                        onPress={() => startReject(request)}
                        disabled={isBusy}
                      />
                    </View>
                  </View>
                )}
              </View>
            );
          })}
          </CardGrid>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  count: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.sm },
  empty: { fontSize: 15, color: colors.textMuted, textAlign: 'center', marginVertical: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  detail: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  reason: { fontSize: 14, color: colors.error, marginTop: spacing.xs, fontWeight: '600' },
  rejectBox: { marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  actionButton: { flex: 1 },
});
