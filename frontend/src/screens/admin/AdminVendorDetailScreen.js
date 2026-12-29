// Admin > Manage vendors > one shop: approve or reject it, show or hide it,
// set halal, correct its name/category and link its owner. Every change is
// checked by the backend (routers/admin_tools.py) and written to the
// activity log. A shop that is not approved is always hidden from students
// (the database enforces this too, see sql/014_admin_tools.sql).
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import StatusBadge from '../../components/StatusBadge';
import SectionCard from '../../components/profile/SectionCard';
import MenuRow from '../../components/profile/MenuRow';
import ChoiceChips from '../../components/profile/ChoiceChips';
import StatCard, { StatGrid } from '../../components/profile/StatCard';
import ActivityList from '../../components/admin/ActivityList';
import { formatOrderDate } from '../../components/orders/OrderCard';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { useApiData } from '../../lib/useApiData';
import { SHOP_CATEGORIES, categoryLabel } from '../../lib/shopCategory';
import { formatRM } from '../../lib/useImpact';
import { colors, spacing, tints } from '../../theme';

// Which review buttons to offer for each status.
const REVIEW_ACTIONS = {
  pending: [
    { decision: 'approved', title: 'Approve shop', variant: 'primary' },
    { decision: 'rejected', title: 'Reject shop', variant: 'secondary' },
  ],
  approved: [
    { decision: 'rejected', title: 'Reject shop', variant: 'secondary' },
    { decision: 'pending', title: 'Put back to pending', variant: 'secondary' },
  ],
  rejected: [
    { decision: 'approved', title: 'Approve shop', variant: 'primary' },
    { decision: 'pending', title: 'Put back to pending', variant: 'secondary' },
  ],
};
const REVIEW_CONFIRM = {
  approved: ['Approve this shop?', 'It becomes visible to students straight away.', 'Approve'],
  rejected: ['Reject this shop?', 'It is hidden from students. Its deals and orders are kept.', 'Reject'],
  pending: ['Put this shop back to pending?', 'It is hidden from students until approved again.', 'Confirm'],
};

function ToggleRow({ label, hint, value, onChange, disabled }) {
  return (
    <View style={styles.toggle}>
      <View style={styles.toggleText}>
        <Text style={[styles.toggleLabel, disabled && styles.disabled]}>{label}</Text>
        {hint ? <Text style={styles.note}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor="#FFFFFF"
        accessibilityLabel={label}
      />
    </View>
  );
}

function OwnerPicker({ currentOwnerId, onPick, onCancel, busy }) {
  const { data, loading, error } = useApiData('/admin/users?role=vendor&account_status=active&page_size=100');
  if (loading) return <ActivityIndicator color={colors.primary} style={styles.smallLoader} />;
  if (error) return <MessageBanner type="error" message={error} />;
  const vendors = data.users.filter((u) => u.id !== currentOwnerId);
  return (
    <View>
      <Text style={styles.subheading}>Choose a vendor account</Text>
      {vendors.length === 0 ? (
        <Text style={styles.note}>No other active vendor accounts. Ask the person to register as a vendor first.</Text>
      ) : (
        vendors.map((vendor, i) => (
          <MenuRow
            key={vendor.id}
            icon="account-outline"
            label={vendor.full_name}
            subtitle={vendor.email}
            onPress={busy ? undefined : () => onPick(vendor)}
            last={i === vendors.length - 1}
          />
        ))
      )}
      <PrimaryButton title="Cancel" variant="secondary" onPress={onCancel} />
    </View>
  );
}

export default function AdminVendorDetailScreen({ navigation, route }) {
  const vendorId = route.params?.id;
  const { data, loading, error, reload } = useApiData(`/admin/vendors/${vendorId}`, Boolean(vendorId));
  const [message, setMessage] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [note, setNote] = useState('');
  const [name, setName] = useState(null);
  const [category, setCategory] = useState(null);
  const [pickingOwner, setPickingOwner] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function run(key, request, successText) {
    setBusy(key);
    setActionError(null);
    setMessage(null);
    try {
      await request();
      setMessage(successText);
      await reload();
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    } finally {
      setBusy(null);
    }
  }

  const edit = (key, body, successText) =>
    run(key, () => apiRequest(`/admin/vendors/${vendorId}`, { method: 'PATCH', body }), successText);

  async function handleReview(decision) {
    if (decision === 'rejected' && note.trim().length < 3) {
      setActionError('Please write a reason (at least 3 characters) before rejecting.');
      return;
    }
    const [title, text, confirmText] = REVIEW_CONFIRM[decision];
    const confirmed = await confirmAction({ title, message: text, confirmText, destructive: decision !== 'approved' });
    if (!confirmed) return;
    const done = await run(
      decision,
      () =>
        apiRequest(`/admin/vendors/${vendorId}/review`, {
          method: 'POST',
          body: { decision, note: note.trim() || null },
        }),
      decision === 'approved' ? 'Shop approved and visible.' : decision === 'rejected' ? 'Shop rejected.' : 'Shop is pending again.'
    );
    if (done) setNote('');
  }

  async function handleRemoveOwner(shop) {
    const confirmed = await confirmAction({
      title: 'Remove the owner?',
      message: `${shop.owner.full_name} will no longer manage ${shop.name}'s deals or see its sales.`,
      confirmText: 'Remove',
      destructive: true,
    });
    if (confirmed) await edit('owner', { owner_id: null }, 'Owner removed.');
  }

  async function handleRefresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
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
        <MessageBanner type="error" message={error || 'Shop not found.'} />
        <PrimaryButton title="Try again" variant="secondary" onPress={reload} />
      </Screen>
    );
  }

  const shop = data.vendor;
  const approved = shop.approval_status === 'approved';
  const nameValue = name ?? shop.name;
  const categoryValue = category ?? shop.category;
  const detailsChanged = nameValue.trim() !== shop.name || categoryValue !== shop.category;

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      <MessageBanner type="success" message={message} />
      <MessageBanner type="error" message={actionError || error} />

      <SectionCard
        title={shop.name}
        subtitle={`${categoryLabel(shop.category)} · on Munchi since ${formatOrderDate(shop.created_at)}`}
        icon="storefront-outline"
        tint={tints.orange}
        right={<StatusBadge type="vendorApproval" value={shop.approval_status} />}
      >
        <StatGrid>
          <StatCard icon="tag-outline" value={data.deals.counts.active} label="Active deals" hint={`${data.deals.total} in total`} tint={tints.blue} />
          <StatCard icon="food-variant" value={data.orders.completed} label="Completed orders" tint={tints.green} />
          <StatCard icon="cash-multiple" value={formatRM(data.orders.revenue)} label="Paid at counter" tint={tints.amber} />
        </StatGrid>
      </SectionCard>

      <SectionCard title="Approval" subtitle="Only approved shops are shown to students" icon="storefront-check-outline" tint={tints.green}>
        <FormInput
          label="Note (required to reject; saved in the activity log)"
          value={note}
          onChangeText={setNote}
          maxLength={300}
          placeholder="e.g. Shop details confirmed with the cafe manager"
        />
        {REVIEW_ACTIONS[shop.approval_status].map((action) => (
          <PrimaryButton
            key={action.decision}
            title={action.title}
            variant={action.variant}
            loading={busy === action.decision}
            disabled={Boolean(busy)}
            onPress={() => handleReview(action.decision)}
          />
        ))}
      </SectionCard>

      <SectionCard title="Shop settings" icon="cog-outline" tint={tints.grey}>
        <ToggleRow
          label="Visible to students"
          hint={approved ? 'Hide it for a while without rejecting it.' : 'Approve the shop first.'}
          value={shop.is_active}
          disabled={!approved || Boolean(busy)}
          onChange={(value) => edit('visible', { is_active: value }, value ? 'Shop is visible.' : 'Shop is hidden.')}
        />
        <ToggleRow
          label="Halal shop"
          hint="Its deals follow this unless a deal says otherwise."
          value={shop.is_halal}
          disabled={Boolean(busy)}
          onChange={(value) => edit('halal', { is_halal: value }, value ? 'Marked halal.' : 'Marked not halal.')}
        />
        <Text style={styles.subheading}>Details</Text>
        <FormInput label="Shop name" value={nameValue} onChangeText={setName} maxLength={80} />
        <Text style={styles.fieldLabel}>Category</Text>
        <ChoiceChips single options={SHOP_CATEGORIES} value={categoryValue} onChange={setCategory} />
        <PrimaryButton
          title="Save details"
          variant="secondary"
          disabled={!detailsChanged || Boolean(busy)}
          loading={busy === 'details'}
          onPress={async () => {
            const done = await edit('details', { name: nameValue.trim(), category: categoryValue }, 'Details saved.');
            if (done) {
              setName(null);
              setCategory(null);
            }
          }}
        />
      </SectionCard>

      <SectionCard title="Owner" subtitle="The vendor account that manages this shop" icon="account-tie-outline" tint={tints.purple}>
        {shop.owner ? (
          <MenuRow
            icon="account-outline"
            label={shop.owner.full_name}
            subtitle={`${shop.owner.email}${shop.owner.account_status === 'suspended' ? ' · suspended' : ''}`}
            onPress={() => navigation.navigate('AdminUserDetail', { id: shop.owner.id })}
            last
          />
        ) : (
          <Text style={styles.note}>{"No owner yet: nobody can manage this shop's deals except administrators."}</Text>
        )}
        {pickingOwner ? (
          <OwnerPicker
            currentOwnerId={shop.owner?.id}
            busy={busy === 'owner'}
            onCancel={() => setPickingOwner(false)}
            onPick={async (vendor) => {
              const done = await edit('owner', { owner_id: vendor.id }, `${vendor.full_name} now owns this shop.`);
              if (done) setPickingOwner(false);
            }}
          />
        ) : (
          <>
            <PrimaryButton
              title={shop.owner ? 'Change owner' : 'Link an owner'}
              variant="secondary"
              disabled={Boolean(busy)}
              onPress={() => setPickingOwner(true)}
            />
            {shop.owner ? (
              <PrimaryButton
                title="Remove owner"
                variant="secondary"
                disabled={Boolean(busy)}
                loading={busy === 'owner'}
                onPress={() => handleRemoveOwner(shop)}
              />
            ) : null}
          </>
        )}
      </SectionCard>

      <SectionCard title="Admin activity" subtitle="Changes made to this shop" icon="history" tint={tints.grey}>
        {data.activity_available ? (
          <ActivityList entries={data.activity} showTarget={false} emptyText="No admin has changed this shop." />
        ) : (
          <Text style={styles.note}>The activity log is not set up yet (migration 014).</Text>
        )}
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  smallLoader: { marginVertical: spacing.md },
  note: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  subheading: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  toggleText: { flex: 1 },
  toggleLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  disabled: { color: colors.textMuted },
});
