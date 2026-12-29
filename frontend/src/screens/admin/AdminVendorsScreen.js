// Admin > Manage vendors: every shop with its approval status, visibility,
// owner and activity. Tap a shop to approve it, change its details, halal
// status, visibility or owner (AdminVendorDetailScreen).
// Data: GET /admin/vendors (admins only).
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router'; // Expo Router's own copy: the @react-navigation one finds no navigator here
import Screen from '../../components/Screen';
import MunchiHeader from '../../components/MunchiHeader';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import StatusBadge from '../../components/StatusBadge';
import { CardGrid } from '../../components/layout/Responsive';
import { useApiData } from '../../lib/useApiData';
import { categoryLabel } from '../../lib/shopCategory';
import { colors, radius, shadow, spacing, tints } from '../../theme';

const FILTERS = [
  { value: null, label: 'All shops' },
  { value: 'approval=pending', label: 'Pending' },
  { value: 'approval=approved', label: 'Approved' },
  { value: 'approval=rejected', label: 'Rejected' },
  { value: 'visible=false', label: 'Hidden' },
];

function Tag({ label, tint, icon }) {
  return (
    <View style={[styles.tag, { backgroundColor: tint.bg }]}>
      <MaterialCommunityIcons name={icon} size={13} color={tint.fg} />
      <Text style={[styles.tagText, { color: tint.fg }]}>{label}</Text>
    </View>
  );
}

function ShopCard({ shop, onOpen }) {
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Open ${shop.name}`}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardText}>
          <Text style={styles.name}>{shop.name}</Text>
          <Text style={styles.muted}>
            {categoryLabel(shop.category)} · {shop.owner ? `Owner: ${shop.owner.full_name}` : 'No owner linked'}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
      </View>
      <View style={styles.tags}>
        <StatusBadge type="vendorApproval" value={shop.approval_status} />
        <Tag
          label={shop.is_active ? 'Visible' : 'Hidden'}
          icon={shop.is_active ? 'eye-outline' : 'eye-off-outline'}
          tint={shop.is_active ? tints.green : tints.grey}
        />
        {shop.is_halal ? <Tag label="Halal" icon="food-halal" tint={tints.green} /> : null}
      </View>
      <Text style={styles.muted}>
        {shop.deals_active} active of {shop.deals_total} deals · {shop.orders_completed} completed orders
      </Text>
    </Pressable>
  );
}

export default function AdminVendorsScreen({ navigation, header, initialFilter = null }) {
  const [filter, setFilter] = useState(initialFilter);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const query = [filter, search && `search=${encodeURIComponent(search)}`].filter(Boolean).join('&');
  const { data, loading, error, reload } = useApiData(`/admin/vendors${query ? `?${query}` : ''}`);
  const [refreshing, setRefreshing] = useState(false);
  const firstFocus = useRef(true);

  // Coming back from a shop's page: show its changes.
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload])
  );

  async function handleRefresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  return (
    <Screen edges={header ? ['top', 'bottom'] : ['bottom']} top={header ? <MunchiHeader /> : null} wide onRefresh={handleRefresh} refreshing={refreshing}>
      {header}
      <FormInput
        label="Search shops"
        value={searchText}
        onChangeText={setSearchText}
        placeholder="e.g. FamilyMart"
        returnKeyType="search"
        onSubmitEditing={() => setSearch(searchText.trim())}
      />
      <View style={styles.search}>
        <PrimaryButton title="Search" variant="secondary" onPress={() => setSearch(searchText.trim())} />
      </View>
      <View style={styles.spacer} />
      <FilterChips options={FILTERS} value={filter} onChange={setFilter} />

      <MessageBanner type="error" message={error} />
      {error && !data ? <PrimaryButton title="Try again" variant="secondary" onPress={reload} /> : null}

      {loading && !data ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : data ? (
        <>
          <Text style={styles.count}>
            {data.total} {data.total === 1 ? 'shop' : 'shops'}
            {data.counts.pending ? ` · ${data.counts.pending} waiting for approval` : ''}
          </Text>
          {data.vendors.length === 0 ? <Text style={styles.empty}>No shops match.</Text> : null}
          <CardGrid>
          {data.vendors.map((shop) => (
            <ShopCard
              key={shop.id}
              shop={shop}
              onOpen={() => navigation.navigate('AdminVendorDetail', { id: shop.id })}
            />
          ))}
          </CardGrid>
        </>
      ) : null}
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
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
    ...shadow.card,
  },
  pressed: { opacity: 0.7 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardText: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  tagText: { fontSize: 12, fontWeight: '700' },
});
