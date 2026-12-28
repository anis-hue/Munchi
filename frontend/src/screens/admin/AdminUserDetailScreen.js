// Admin > Manage users > one account: profile, sign-in, verification history,
// orders (students) or shops (vendors), and what admins changed on it.
// Admins can correct the name and phone and suspend or reactivate the
// account. The backend checks all of it again (routers/admin_tools.py):
// no role, email or password changes, and admin accounts are off limits.
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import StatusBadge from '../../components/StatusBadge';
import ProfileHeader from '../../components/profile/ProfileHeader';
import SectionCard from '../../components/profile/SectionCard';
import MenuRow from '../../components/profile/MenuRow';
import BreakdownBars from '../../components/charts/BreakdownBars';
import ActivityList from '../../components/admin/ActivityList';
import { formatOrderDate } from '../../components/orders/OrderCard';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { useApiData } from '../../lib/useApiData';
import { formatRM } from '../../lib/useImpact';
import { validateProfileUpdate } from '../../lib/validation';
import { ORDER_STATUS_ITEMS, withValues } from '../../lib/reports';
import { colors, spacing, tints } from '../../theme';

function Fact({ label, value }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

function EditDetails({ account, onSaved }) {
  const [fullName, setFullName] = useState(account.full_name || '');
  const [phone, setPhone] = useState(account.phone || '');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSave() {
    const problems = validateProfileUpdate({ fullName, phone });
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setSaving(true);
    setError(null);
    try {
      const data = await apiRequest(`/admin/users/${account.id}`, {
        method: 'PATCH',
        body: { full_name: fullName.trim(), phone: phone.trim() },
      });
      onSaved(data.changed.length ? 'Details saved.' : 'Nothing was changed.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard title="Edit details" subtitle="Correct the name or phone number" icon="account-edit-outline" tint={tints.blue}>
      <MessageBanner type="error" message={error} />
      <FormInput label="Full name" value={fullName} onChangeText={setFullName} error={errors.fullName} />
      <FormInput
        label="Phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="+60 12-345 6789"
        error={errors.phone}
      />
      <Text style={styles.note}>
        {"Email, password and role can't be changed here. The change is recorded in the activity log."}
      </Text>
      <PrimaryButton title="Save details" onPress={handleSave} loading={saving} />
    </SectionCard>
  );
}

function AccountStatus({ account, onChanged }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const suspend = account.account_status === 'active';
  const name = account.full_name || account.email;

  async function handleToggle() {
    const confirmed = await confirmAction({
      title: suspend ? 'Suspend this account?' : 'Reactivate this account?',
      message: suspend
        ? `${name} will be logged out and blocked from using Munchi until reactivated. No data is deleted.`
        : `${name} will be able to use Munchi again.`,
      confirmText: suspend ? 'Suspend' : 'Reactivate',
      destructive: suspend,
    });
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/admin/users/${account.id}/status`, {
        method: 'PATCH',
        body: { account_status: suspend ? 'suspended' : 'active', reason: reason.trim() || null },
      });
      setReason('');
      onChanged(`${name} has been ${suspend ? 'suspended' : 'reactivated'}.`);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard
      title="Account status"
      icon={suspend ? 'account-check-outline' : 'account-cancel-outline'}
      tint={suspend ? tints.green : tints.red}
      right={<StatusBadge type="account" value={account.account_status} />}
    >
      <MessageBanner type="error" message={error} />
      <FormInput
        label={suspend ? 'Reason (optional, kept in the activity log)' : 'Note (optional)'}
        value={reason}
        onChangeText={setReason}
        maxLength={300}
        placeholder={suspend ? 'e.g. Repeated no-shows at the counter' : ''}
      />
      <PrimaryButton
        title={suspend ? 'Suspend account' : 'Reactivate account'}
        variant={suspend ? 'secondary' : 'primary'}
        onPress={handleToggle}
        loading={busy}
      />
    </SectionCard>
  );
}

export default function AdminUserDetailScreen({ navigation, route }) {
  const userId = route.params?.id;
  const { user: me } = useAuth();
  const { data, loading, error, reload } = useApiData(`/admin/users/${userId}`, Boolean(userId));
  const [message, setMessage] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  async function afterChange(text) {
    setMessage(text);
    await reload();
  }

  if (loading && !data) {
    return (
      <Screen>
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <MessageBanner type="error" message={error || 'Account not found.'} />
        <PrimaryButton title="Try again" variant="secondary" onPress={reload} />
      </Screen>
    );
  }

  const account = data.user;
  const isSelf = account.id === me?.id;
  const isDeleted = Boolean(account.deleted_at);
  // Same rules as the backend: only non-admin, non-deleted accounts are managed here.
  const canManage = !isDeleted && account.role !== 'admin';

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      <MessageBanner type="success" message={message} />
      <MessageBanner type="error" message={error} />

      <ProfileHeader profile={account} email={account.email} />

      {isDeleted ? (
        <MessageBanner
          type="info"
          message={`This account was deleted by its owner on ${formatOrderDate(account.deleted_at)}. Personal details were erased; order history is kept for the shops.`}
        />
      ) : null}

      <SectionCard title="Account" icon="card-account-details-outline" tint={tints.grey}>
        <Fact label="Joined" value={formatOrderDate(account.created_at)} />
        <Fact label="Last sign-in" value={account.last_sign_in_at ? formatOrderDate(account.last_sign_in_at) : 'Never or unknown'} />
        <Fact label="Email confirmed" value={account.email_confirmed_at ? formatOrderDate(account.email_confirmed_at) : 'Not yet'} />
        <Fact label="Profile last updated" value={formatOrderDate(account.updated_at)} />
        {isSelf ? <Text style={styles.note}>This is your own account. Edit it from your Profile.</Text> : null}
        {account.role === 'admin' && !isSelf ? (
          <Text style={styles.note}>{"Administrator accounts can't be edited or suspended from the app."}</Text>
        ) : null}
      </SectionCard>

      {data.orders ? (
        <SectionCard
          title="Orders"
          subtitle={
            data.orders.last_order_at
              ? `Last claim ${formatOrderDate(data.orders.last_order_at)} · saved ${formatRM(data.orders.money_saved)}`
              : 'No claims yet'
          }
          icon="receipt-text-outline"
          tint={tints.green}
        >
          <BreakdownBars items={withValues(ORDER_STATUS_ITEMS, data.orders.counts)} />
        </SectionCard>
      ) : null}

      {data.shops ? (
        <SectionCard title="Shops owned" icon="storefront-outline" tint={tints.orange}>
          {data.shops.length === 0 ? (
            <Text style={styles.note}>No shop is linked to this vendor yet. Link one from Manage vendors.</Text>
          ) : (
            data.shops.map((shop, i) => (
              <MenuRow
                key={shop.id}
                icon="storefront-outline"
                label={shop.name}
                subtitle={`${shop.is_active ? 'Visible' : 'Hidden'}${shop.is_halal ? ' · Halal' : ''}`}
                onPress={() => navigation.navigate('AdminVendorDetail', { id: shop.id })}
                last={i === data.shops.length - 1}
              />
            ))
          )}
        </SectionCard>
      ) : null}

      {account.role === 'student' ? (
        <SectionCard
          title="Student verification"
          icon="school-outline"
          tint={tints.purple}
          right={<StatusBadge type="verification" value={account.verification_status} />}
        >
          {data.verifications.length === 0 ? (
            <Text style={styles.note}>No verification requests.</Text>
          ) : (
            data.verifications.map((request, i) => (
              <View key={request.id} style={[styles.request, i > 0 && styles.divider]}>
                <View style={styles.requestTop}>
                  <Text style={styles.requestEmail}>{request.usm_email}</Text>
                  <StatusBadge type="verification" value={request.status} />
                </View>
                <Text style={styles.note}>
                  Sent {formatOrderDate(request.submitted_at)}
                  {request.reviewed_at
                    ? ` · reviewed ${formatOrderDate(request.reviewed_at)}${request.reviewer?.full_name ? ` by ${request.reviewer.full_name}` : ''}`
                    : ''}
                </Text>
                {request.rejection_reason ? <Text style={styles.reason}>Reason: {request.rejection_reason}</Text> : null}
              </View>
            ))
          )}
          {account.verification_status === 'pending' ? (
            <PrimaryButton title="Review requests" variant="secondary" onPress={() => navigation.navigate('AdminVerifications')} />
          ) : null}
        </SectionCard>
      ) : null}

      {canManage ? (
        <>
          <EditDetails key={account.updated_at} account={account} onSaved={afterChange} />
          <AccountStatus account={account} onChanged={afterChange} />
        </>
      ) : null}

      <SectionCard title="Admin activity" subtitle="Changes made to this account" icon="history" tint={tints.grey}>
        {data.activity_available ? (
          <ActivityList entries={data.activity} showTarget={false} emptyText="No admin has changed this account." />
        ) : (
          <Text style={styles.note}>The activity log is not set up yet (migration 014).</Text>
        )}
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  note: { fontSize: 13, color: colors.textMuted, lineHeight: 18, marginBottom: spacing.sm },
  fact: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, gap: spacing.md },
  factLabel: { fontSize: 14, color: colors.textMuted },
  factValue: { fontSize: 14, color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  request: { paddingVertical: spacing.xs },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.xs, paddingTop: spacing.sm },
  requestTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  requestEmail: { fontSize: 14, fontWeight: '700', color: colors.text, flexShrink: 1 },
  reason: { fontSize: 13, color: colors.error, fontWeight: '600' },
});
