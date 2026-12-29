// Admin > Manage users: search and filter accounts, and suspend or
// reactivate student/vendor accounts. Nothing is ever deleted here.
// Tap an account to open its detail page (AdminUserDetailScreen).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Screen from '../../components/Screen';
import MunchiHeader from '../../components/MunchiHeader';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import StatusBadge from '../../components/StatusBadge';
import FilterChips from '../../components/FilterChips';
import { CardGrid } from '../../components/layout/Responsive';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { colors, spacing } from '../../theme';

const PAGE_SIZE = 20;

const ROLE_FILTERS = [
  { value: null, label: 'All' },
  { value: 'student', label: 'Students' },
  { value: 'vendor', label: 'Vendors' },
  { value: 'admin', label: 'Admins' },
];
const STATUS_FILTERS = [
  { value: null, label: 'Any status' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

// Build "?role=student&page=1..." while skipping empty filters.
function buildQuery(params) {
  return Object.entries(params)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
}

function UserCard({ account, isSelf, busy, onToggleStatus, onOpen }) {
  const isSuspended = account.account_status === 'suspended';
  // Admin accounts (including your own) can't be suspended from the app.
  const canChangeStatus = !isSelf && account.role !== 'admin';

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => onOpen(account)}
        style={({ pressed }) => [styles.cardTop, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Open ${account.full_name || account.email}`}
      >
        <View style={styles.cardText}>
          <Text style={styles.name}>
            {account.full_name || 'No name'}
            {isSelf ? ' (you)' : ''}
          </Text>
          <Text style={styles.email}>{account.email}</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
      </Pressable>
      <View style={styles.badges}>
        <StatusBadge type="role" value={account.role} verificationStatus={account.verification_status} />
        <StatusBadge type="account" value={account.account_status} />
        {account.role === 'student' ? (
          <StatusBadge type="verification" value={account.verification_status} />
        ) : null}
      </View>
      {canChangeStatus ? (
        <PrimaryButton
          title={isSuspended ? 'Reactivate account' : 'Suspend account'}
          variant={isSuspended ? 'primary' : 'secondary'}
          loading={busy}
          onPress={() => onToggleStatus(account)}
        />
      ) : null}
    </View>
  );
}

export default function AdminUsersScreen({ navigation, header }) {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState(null);
  const [statusFilter, setStatusFilter] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [busyUserId, setBusyUserId] = useState(null);
  // Counts requests so that, if filters change quickly, an older (slower)
  // response can't overwrite the newer one.
  const latestRequest = useRef(0);

  // Load one page. Page 1 replaces the list; later pages are appended.
  const loadUsers = useCallback(
    async (pageNumber) => {
      const requestNumber = ++latestRequest.current;
      const query = buildQuery({
        role: roleFilter,
        account_status: statusFilter,
        search: appliedSearch,
        page: pageNumber,
        page_size: PAGE_SIZE,
      });
      try {
        const data = await apiRequest(`/admin/users?${query}`);
        if (requestNumber !== latestRequest.current) return; // outdated answer
        setUsers((current) => (pageNumber === 1 ? data.users : [...current, ...data.users]));
        setTotal(data.total);
        setPage(pageNumber);
        setError(null);
      } catch (loadError) {
        if (requestNumber === latestRequest.current) setError(loadError.message);
      }
    },
    [roleFilter, statusFilter, appliedSearch]
  );

  // Reload from page 1 whenever a filter or the search changes.
  useEffect(() => {
    // Loading data from the server is a valid use of an effect; state is only
    // updated after the request finishes, which this lint rule can't detect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadUsers(1).finally(() => setLoading(false));
  }, [loadUsers]);

  // Filter handlers show the spinner, then the effect above reloads.
  function changeFilter(setter, value) {
    setLoading(true);
    setSuccessMessage(null);
    setter(value);
  }
  function applySearch() {
    if (searchText.trim() !== appliedSearch) changeFilter(setAppliedSearch, searchText.trim());
  }

  async function handleLoadMore() {
    setLoadingMore(true);
    await loadUsers(page + 1);
    setLoadingMore(false);
  }

  async function handleToggleStatus(account) {
    const suspend = account.account_status === 'active';
    const name = account.full_name || account.email;
    const confirmed = await confirmAction({
      title: suspend ? 'Suspend this account?' : 'Reactivate this account?',
      message: suspend
        ? `${name} will be logged out and blocked from using Munchi until reactivated. No data is deleted.`
        : `${name} will be able to use Munchi again.`,
      confirmText: suspend ? 'Suspend' : 'Reactivate',
      destructive: suspend,
    });
    if (!confirmed) return;

    setBusyUserId(account.id);
    setError(null);
    setSuccessMessage(null);
    try {
      const data = await apiRequest(`/admin/users/${account.id}/status`, {
        method: 'PATCH',
        body: { account_status: suspend ? 'suspended' : 'active' },
      });
      // Update just this user in the list, without reloading everything.
      setUsers((current) => current.map((item) => (item.id === account.id ? data.user : item)));
      setSuccessMessage(`${name} has been ${suspend ? 'suspended' : 'reactivated'}.`);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <Screen edges={header ? ['top', 'bottom'] : ['bottom']} top={header ? <MunchiHeader /> : null} wide>
      {header}
      <FormInput
        label="Search by name or email"
        value={searchText}
        onChangeText={setSearchText}
        placeholder="e.g. aisyah or @student.usm.my"
        autoCapitalize="none"
        returnKeyType="search"
        onSubmitEditing={applySearch}
      />
      <View style={styles.search}>
        <PrimaryButton title="Search" variant="secondary" onPress={applySearch} />
      </View>
      <View style={styles.spacer} />

      <FilterChips
        options={ROLE_FILTERS}
        value={roleFilter}
        onChange={(value) => value !== roleFilter && changeFilter(setRoleFilter, value)}
      />
      <FilterChips
        options={STATUS_FILTERS}
        value={statusFilter}
        onChange={(value) => value !== statusFilter && changeFilter(setStatusFilter, value)}
      />

      <MessageBanner type="success" message={successMessage} />
      <MessageBanner type="error" message={error} />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <>
          <Text style={styles.count}>
            Showing {users.length} of {total} account{total === 1 ? '' : 's'}
          </Text>
          {users.length === 0 ? <Text style={styles.empty}>No accounts match these filters.</Text> : null}
          <CardGrid>
          {users.map((account) => (
            <UserCard
              key={account.id}
              account={account}
              isSelf={account.id === user?.id}
              busy={busyUserId === account.id}
              onToggleStatus={handleToggleStatus}
              onOpen={(item) => navigation.navigate('AdminUserDetail', { id: item.id })}
            />
          ))}
          </CardGrid>
          {users.length < total ? (
            <PrimaryButton title="Load more" variant="secondary" onPress={handleLoadMore} loading={loadingMore} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { width: '100%', maxWidth: 420 },
  spacer: { height: spacing.md },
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
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardText: { flex: 1 },
  pressed: { opacity: 0.6 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  email: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
});
