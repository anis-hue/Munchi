// Food preferences (full version, opened from the Profile).
//
// Saved in two places:
//   users.preferences      favourite categories, taste, diet, deal style
//                          (the tags Browse Deals already uses to sort deals)
//   user_food_profile      allergies, price range, preferred pickup shops
//                          (sql/013; ready for future recommendations)
//
// The short first-sign-in picker (FoodPreferencesScreen) still exists and
// saves the same tags.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import SectionCard from '../../components/profile/SectionCard';
import ChoiceChips from '../../components/profile/ChoiceChips';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { PREFERENCE_GROUPS } from '../../lib/preferences';
import { colors, spacing, tints } from '../../theme';

// Same keys as the CHECK constraint in sql/013_profile_settings.sql.
const ALLERGIES = [
  { key: 'peanuts', label: 'Peanuts' },
  { key: 'tree_nuts', label: 'Tree nuts' },
  { key: 'dairy', label: 'Dairy / milk' },
  { key: 'eggs', label: 'Eggs' },
  { key: 'gluten', label: 'Gluten / wheat' },
  { key: 'soy', label: 'Soy' },
  { key: 'seafood', label: 'Fish & seafood' },
  { key: 'shellfish', label: 'Shellfish' },
  { key: 'sesame', label: 'Sesame' },
];

// Price range presets -> [min, max] in RM (null = no limit).
const PRICE_RANGES = [
  { key: 'any', label: 'Any price', range: [null, null] },
  { key: 'under5', label: 'Under RM5', range: [null, 5] },
  { key: '5to10', label: 'RM5 - RM10', range: [5, 10] },
  { key: '10to20', label: 'RM10 - RM20', range: [10, 20] },
  { key: 'over20', label: 'Over RM20', range: [20, null] },
];

function priceKey(min, max) {
  const toNum = (v) => (v === null || v === undefined ? null : Number(v));
  const found = PRICE_RANGES.find(({ range }) => range[0] === toNum(min) && range[1] === toNum(max));
  return found ? found.key : 'any';
}

const group = (title) => PREFERENCE_GROUPS.find((g) => g.title === title)?.options.map((o) => ({ key: o.key, label: o.label })) ?? [];

export default function FoodProfileScreen({ navigation }) {
  const { refreshProfile } = useAuth();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [shops, setShops] = useState([]);
  const [tags, setTags] = useState([]);
  const [allergies, setAllergies] = useState([]);
  const [price, setPrice] = useState('any');
  const [pickup, setPickup] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest('/users/me/food-profile');
      const fp = data.food_profile;
      setTags(data.preferences);
      setAllergies(fp.allergies);
      setPrice(priceKey(fp.price_min, fp.price_max));
      setPickup(fp.pickup_vendor_ids);
      setShops(data.shops);
      setLoadError(null);
      setLoaded(true);
    } catch (err) {
      setLoadError(err.message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSuccess(null);
    const [priceMin, priceMax] = PRICE_RANGES.find((p) => p.key === price).range;
    try {
      await apiRequest('/users/me/preferences', { method: 'PUT', body: { tags } });
      await apiRequest('/users/me/food-profile', {
        method: 'PUT',
        body: { allergies, price_min: priceMin, price_max: priceMax, pickup_vendor_ids: pickup },
      });
      await refreshProfile();
      setSuccess('Your food preferences have been saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <Screen>
        {loadError ? (
          <>
            <MessageBanner type="error" message={loadError} />
            <PrimaryButton title="Try again" variant="secondary" onPress={load} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
        )}
      </Screen>
    );
  }

  // Tag groups share one array (users.preferences); each section edits its part.
  const tagSection = (title) => {
    const options = group(title);
    const keys = options.map((o) => o.key);
    return (
      <ChoiceChips
        options={options}
        value={tags.filter((t) => keys.includes(t))}
        onChange={(picked) => setTags([...tags.filter((t) => !keys.includes(t)), ...picked])}
      />
    );
  };

  return (
    <Screen>
      <Text style={styles.intro}>
        Tell us what you like. Matching deals are shown first; nothing is ever hidden.
      </Text>

      <SectionCard title="Favourite food categories" icon="silverware-fork-knife" tint={tints.orange}>
        {tagSection('Meal type')}
        <Text style={styles.subhead}>Taste</Text>
        {tagSection('Taste')}
      </SectionCard>

      <SectionCard title="Dietary preferences" icon="leaf" tint={tints.green}>
        {tagSection('Dietary')}
      </SectionCard>

      <SectionCard
        title="Food allergies"
        subtitle="Always check with the vendor before you eat"
        icon="alert-circle-outline"
        tint={tints.red}
      >
        <ChoiceChips options={ALLERGIES} value={allergies} onChange={setAllergies} />
      </SectionCard>

      <SectionCard title="Preferred price range" icon="cash" tint={tints.amber}>
        <ChoiceChips options={PRICE_RANGES} value={price} onChange={setPrice} single />
        <Text style={styles.subhead}>Deal style</Text>
        {tagSection('Budget & time')}
      </SectionCard>

      <SectionCard title="Preferred pickup locations" icon="map-marker-outline" tint={tints.blue}>
        {shops.length ? (
          <ChoiceChips
            options={shops.map((s) => ({ key: s.id, label: s.name, icon: 'storefront-outline' }))}
            value={pickup}
            onChange={setPickup}
          />
        ) : (
          <Text style={styles.muted}>No shops are open on Munchi yet.</Text>
        )}
      </SectionCard>

      <MessageBanner type="error" message={error} />
      <MessageBanner type="success" message={success} />
      <PrimaryButton title="Save preferences" loading={saving} onPress={handleSave} />
      <PrimaryButton title="Back to profile" variant="secondary" disabled={saving} onPress={() => navigation.goBack()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl * 2 },
  intro: { fontSize: 14, color: colors.textMuted, lineHeight: 20, marginBottom: spacing.md },
  subhead: { fontSize: 13, fontWeight: '800', color: colors.textMuted, marginTop: spacing.md, marginBottom: spacing.sm },
  muted: { fontSize: 14, color: colors.textMuted },
});
