// Food preferences picker. Shown once on first sign-in (students only), and
// any time from Profile -> Food preferences. Both Save and Skip mark the
// first-sign-in prompt as done, so it never appears again.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { PREFERENCE_GROUPS } from '../../lib/preferences';
import { colors, spacing } from '../../theme';

export default function FoodPreferencesScreen({ navigation, route }) {
  const { profile, refreshProfile } = useAuth();
  // Opened from Profile -> the user came to edit, so Back returns to Profile.
  const editing = Boolean(route.params?.editing);
  const [selected, setSelected] = useState(profile?.preferences || []);
  const [busy, setBusy] = useState(null); // 'save' | 'skip' | null
  const [error, setError] = useState(null);

  function toggle(key) {
    setSelected((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key]
    );
  }

  function finish() {
    if (editing) {
      navigation.goBack();
    } else {
      navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    }
  }

  async function handleSave() {
    setBusy('save');
    setError(null);
    try {
      await apiRequest('/users/me/preferences', { method: 'PUT', body: { tags: selected } });
      await refreshProfile();
      finish();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(null);
    }
  }

  async function handleSkip() {
    setBusy('skip');
    setError(null);
    try {
      await apiRequest('/users/me/preferences/skip', { method: 'POST' });
      await refreshProfile();
      finish();
    } catch (skipError) {
      setError(skipError.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <Text style={styles.title}>What do you like to eat?</Text>
      <Text style={styles.intro}>
        Pick as many as you like. Deals that match will show first in Browse Deals. Nothing is hidden.
      </Text>

      <MessageBanner type="error" message={error} />

      {PREFERENCE_GROUPS.map((group) => (
        <View key={group.title} style={styles.card}>
          <Text style={styles.groupTitle}>{group.title}</Text>
          <View style={styles.chipRow}>
            {group.options.map((option) => {
              const on = selected.includes(option.key);
              return (
                <Pressable
                  key={option.key}
                  onPress={() => toggle(option.key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>
                    {on ? '✓ ' : ''}
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      <PrimaryButton title="Save" loading={busy === 'save'} disabled={busy !== null} onPress={handleSave} />
      <PrimaryButton
        title="Skip for now"
        variant="secondary"
        loading={busy === 'skip'}
        disabled={busy !== null}
        onPress={handleSkip}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  intro: { fontSize: 14, color: colors.textMuted, lineHeight: 20, marginTop: 4, marginBottom: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  groupTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  chipTextOn: { color: colors.primaryDark },
});
