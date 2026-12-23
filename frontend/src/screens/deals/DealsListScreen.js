// Browse Deals screen: lists active, unexpired surplus food deals.
// Verified students and admins see student-only deals automatically;
// the backend enforces this rule in GET /deals.
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import DealImage from '../../components/DealImage';
import { TagPills, TagPicker, matchesTagFilter } from '../../components/DietTags';
import ExpiryBadge from '../../components/ExpiryBadge';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { matchedPreferences, sortByPreferences } from '../../lib/preferences';
import { colors, spacing } from '../../theme';

function formatMoney(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `RM ${num.toFixed(2)}` : 'RM -';
}

function formatCategory(value) {
  if (!value) return 'Other';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function DealCard({ deal, matchCount = 0, onPress, width }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.cardPressed]}
      accessibilityRole="button"
    >
      <View style={styles.imageWrap}>
        <DealImage uri={deal.image_url} category={deal.category} />
        {deal.discount_pct > 0 ? (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>-{Math.round(deal.discount_pct)}%</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.title} numberOfLines={2}>{deal.title}</Text>
        <View style={styles.tagRow}>
          <TagPills tags={deal.tags} />
          {matchCount > 0 ? (
            <View style={styles.matchPill}>
              <Text style={styles.matchText}>Matches your taste</Text>
            </View>
          ) : null}
        </View>

      <Text style={styles.vendor}>
        {deal.vendor_name || 'Campus Vendor'} · {formatCategory(deal.category)}
      </Text>

      <View style={styles.priceRow}>
        <Text style={styles.currentPrice}>{formatMoney(deal.current_price)}</Text>
        {deal.original_price > deal.current_price ? (
          <Text style={styles.originalPrice}>{formatMoney(deal.original_price)}</Text>
        ) : null}
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>{deal.stock_quantity} left</Text>
        {deal.expiry_date ? <ExpiryBadge expiryDate={deal.expiry_date} /> : null}
        {deal.student_only ? (
          <View style={styles.studentPill}>
            <Text style={styles.studentPillText}>Student only</Text>
          </View>
        ) : null}
      </View>
      </View>
    </Pressable>
  );
}

export default function DealsListScreen({ navigation }) {
  const { profile } = useAuth();
  const [deals, setDeals] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(null);
  const [tagFilter, setTagFilter] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const { width: windowWidth } = useWindowDimensions();
  // Two cards side by side on wide screens (web/tablet), one on phones.
  const cardWidth = windowWidth >= 720 ? '48.5%' : '100%';
  const canManage = profile?.role === 'vendor' || profile?.role === 'admin';
  const isUnverifiedStudent =
    profile?.role === 'student' && profile?.verification_status !== 'approved';

  const loadDeals = useCallback(async () => {
    try {
      const data = await apiRequest('/deals?page=1&page_size=50');
      setDeals(data.deals || []);
      setTotal(data.total ?? 0);
      setError(null);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDeals();
    }, [loadDeals])
  );

  const categoryOptions = useMemo(() => {
    const unique = Array.from(new Set(deals.map((d) => d.category).filter(Boolean))).sort();
    return [
      { value: null, label: 'All' },
      ...unique.map((c) => ({ value: c, label: formatCategory(c) })),
    ];
  }, [deals]);

  const filteredDeals = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const matching = deals.filter((deal) => {
      if (categoryFilter && deal.category !== categoryFilter) return false;
      if (!matchesTagFilter(deal, tagFilter)) return false;
      if (!needle) return true;
      return (
        (deal.title || '').toLowerCase().includes(needle) ||
        (deal.category || '').toLowerCase().includes(needle) ||
        (deal.vendor_name || '').toLowerCase().includes(needle)
      );
    });
    // Boost deals that match the student's food preferences; hide nothing.
    return sortByPreferences(matching, profile?.preferences);
  }, [deals, categoryFilter, tagFilter, search, profile?.preferences]);

  function handleRefresh() {
    setRefreshing(true);
    loadDeals();
  }

  return (
    <Screen onRefresh={handleRefresh} refreshing={refreshing}>
      {canManage ? (
        <View style={styles.topAction}>
          <PrimaryButton
            title="Manage deals"
            onPress={() => navigation.navigate('ManageDeals')}
          />
        </View>
      ) : null}

      {isUnverifiedStudent ? (
        <View style={styles.verifyBox}>
          <MessageBanner
            type="info"
            message="Verify your @student.usm.my account to unlock student-only surplus deals."
          />
          <PrimaryButton
            title="Go to student verification"
            variant="secondary"
            onPress={() => navigation.navigate('StudentVerification')}
          />
        </View>
      ) : null}

      <MessageBanner type="error" message={error} />

      <FormInput
        label="Search deals"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by food, shop, or category"
        autoCapitalize="none"
      />

      <TagPicker
        selected={tagFilter}
        onChange={setTagFilter}
        label="Show deals that are"
      />

      {categoryOptions.length > 1 ? (
        <FilterChips
          options={categoryOptions}
          value={categoryFilter}
          onChange={setCategoryFilter}
        />
      ) : null}

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : null}

      {!loading && !error ? (
        <Text style={styles.count}>
          Showing {filteredDeals.length} of {total} active {total === 1 ? 'deal' : 'deals'}
        </Text>
      ) : null}

      {!loading && !error && filteredDeals.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No active deals right now</Text>
          <Text style={styles.emptyText}>
            {search || categoryFilter
              ? 'Try clearing your search or category filter.'
              : 'Check back soon for new surplus food deals near campus.'}
          </Text>
        </View>
      ) : null}

      <View style={styles.grid}>
        {filteredDeals.map((deal) => (
          <DealCard
            key={deal.id}
            deal={deal}
            matchCount={matchedPreferences(deal, profile?.preferences).length}
            width={cardWidth}
            onPress={() => navigation.navigate('DealDetail', { dealId: deal.id })}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topAction: { marginBottom: spacing.md },
  verifyBox: { marginBottom: spacing.md },
  loader: { marginVertical: spacing.xl },
  count: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.sm },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  imageWrap: { position: 'relative' },
  cardBody: { padding: spacing.md },
  tagRow: { marginTop: spacing.xs },
  cardPressed: { opacity: 0.9 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  title: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
  discountBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: '#FFEDD5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  discountText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  vendor: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginTop: spacing.sm },
  currentPrice: { fontSize: 18, fontWeight: '800', color: colors.primary },
  originalPrice: {
    fontSize: 14,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  metaText: { fontSize: 13, color: colors.textMuted },
  studentPill: {
    backgroundColor: colors.infoBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  studentPillText: { fontSize: 12, fontWeight: '600', color: colors.info },
  matchPill: {
    backgroundColor: '#FFEDD5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  matchText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
});
