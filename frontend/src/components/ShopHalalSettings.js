// "Halal shop" switches. A vendor sees one switch per shop they own (on the
// Profile). An admin sees every shop (scope="all"). Deals that follow the
// shop (the default) change with it, so no product needs tagging.
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MessageBanner from './MessageBanner';
import { apiRequest } from '../lib/api';
import { colors, spacing } from '../theme';

const COPY = {
  mine: {
    path: '/deals/vendors?mine=true',
    title: 'Halal shop',
    intro:
      'Turn this on if your shop is halal. Its deals show as halal automatically. You can still mark a single deal as not halal when you create or edit it.',
    empty: 'You do not have a shop yet, so there is nothing to set here.',
  },
  all: {
    path: '/deals/vendors',
    title: 'Halal status of every vendor',
    intro:
      'Changing a shop here changes every deal that follows it. Deals set to Halal or Not halal keep their own choice.',
    empty: 'No active vendors yet.',
  },
};

export default function ShopHalalSettings({ scope = 'mine' }) {
  const copy = COPY[scope];
  const [shops, setShops] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState(null);

  const loadShops = useCallback(async () => {
    try {
      const data = await apiRequest(copy.path);
      setShops(data.vendors || []);
      setError(null);
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [copy.path]);

  // Reload each time the screen is shown.
  useFocusEffect(
    useCallback(() => {
      loadShops();
    }, [loadShops])
  );

  async function handleToggle(shop, isHalal) {
    setSavingId(shop.id);
    setError(null);
    try {
      await apiRequest(`/deals/vendors/${shop.id}`, { method: 'PATCH', body: { is_halal: isHalal } });
      setShops((current) =>
        current.map((row) => (row.id === shop.id ? { ...row, is_halal: isHalal } : row))
      );
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.help}>{copy.intro}</Text>
      <MessageBanner type="error" message={error} />

      {shops === null ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : shops.length === 0 ? (
        <Text style={styles.help}>{copy.empty}</Text>
      ) : (
        shops.map((shop) => (
          <View key={shop.id} style={styles.row}>
            <Text style={styles.shopName}>{shop.name}</Text>
            <Switch
              value={Boolean(shop.is_halal)}
              onValueChange={(value) => handleToggle(shop, value)}
              disabled={savingId === shop.id}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessibilityLabel={`Halal shop: ${shop.name}`}
            />
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  help: { fontSize: 14, color: colors.textMuted, lineHeight: 20, marginBottom: spacing.sm },
  loader: { marginVertical: spacing.md },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  shopName: { fontSize: 15, fontWeight: '600', color: colors.text, flexShrink: 1 },
});
