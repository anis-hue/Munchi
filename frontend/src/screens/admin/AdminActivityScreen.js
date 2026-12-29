// Admin > Activity log: every change made by administrators, newest first.
// The log is append-only in the database (sql/014_admin_tools.sql), so
// nobody, admins included, can edit or delete an entry.
// Data: GET /admin/activity (admins only).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import SectionCard from '../../components/profile/SectionCard';
import ActivityList from '../../components/admin/ActivityList';
import { apiRequest } from '../../lib/api';
import { colors, spacing, tints } from '../../theme';

const PAGE_SIZE = 30;
const FILTERS = [
  { value: null, label: 'Everything' },
  { value: 'user', label: 'Accounts' },
  { value: 'verification', label: 'Verification' },
  { value: 'vendor', label: 'Shops' },
];

export default function AdminActivityScreen({ navigation }) {
  const [filter, setFilter] = useState(null);
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const latestRequest = useRef(0); // ignore answers to older filters

  const load = useCallback(
    async (pageNumber) => {
      const requestNumber = ++latestRequest.current;
      const params = `page=${pageNumber}&page_size=${PAGE_SIZE}${filter ? `&target_type=${filter}` : ''}`;
      try {
        const data = await apiRequest(`/admin/activity?${params}`);
        if (requestNumber !== latestRequest.current) return;
        setEntries((current) => (pageNumber === 1 ? data.entries : [...current, ...data.entries]));
        setTotal(data.total);
        setPage(pageNumber);
        setError(null);
      } catch (loadError) {
        if (requestNumber === latestRequest.current) setError(loadError.message);
      }
    },
    [filter]
  );

  useEffect(() => {
    // Loading data from the server is a valid use of an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(1).finally(() => setLoading(false));
  }, [load]);

  function openTarget(link) {
    if (link.screen === 'user') navigation.navigate('AdminUserDetail', { id: link.id });
    if (link.screen === 'vendor') navigation.navigate('AdminVendorDetail', { id: link.id });
  }

  async function handleRefresh() {
    setRefreshing(true);
    await load(1);
    setRefreshing(false);
  }

  async function handleLoadMore() {
    setLoadingMore(true);
    await load(page + 1);
    setLoadingMore(false);
  }

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      <FilterChips
        options={FILTERS}
        value={filter}
        onChange={(value) => {
          if (value === filter) return;
          setLoading(true);
          setFilter(value);
        }}
      />
      <MessageBanner type="error" message={error} />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <SectionCard
          title="What administrators did"
          subtitle={`${total} ${total === 1 ? 'entry' : 'entries'} · entries can't be edited or deleted`}
          icon="history"
          tint={tints.grey}
        >
          <ActivityList entries={entries} onOpen={openTarget} />
          {entries.length < total ? (
            <PrimaryButton title="Load more" variant="secondary" onPress={handleLoadMore} loading={loadingMore} />
          ) : null}
        </SectionCard>
      )}
      {!loading && !error && total === 0 ? (
        <Text style={styles.hint}>Suspending an account, reviewing a verification or changing a shop adds an entry here.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  hint: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm },
});
