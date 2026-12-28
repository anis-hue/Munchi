// Delete account, with two confirmations: type DELETE, then confirm the dialog.
// The backend anonymises the account (see sql/013 anonymise_user) and removes
// the login. Claim history stays, without your name, for vendors' records.
import { useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { useAuth } from '../../context/AuthContext';
import { confirmAction } from '../../lib/confirm';
import { colors, radius, spacing, tints } from '../../theme';

const WHAT_HAPPENS = [
  { icon: 'account-remove-outline', text: 'Your name, email, phone and photo are erased.' },
  { icon: 'food-off-outline', text: 'Your food preferences, settings and reward points stop being yours.' },
  { icon: 'login-variant', text: 'You can no longer log in. This cannot be undone.' },
  { icon: 'receipt-text-outline', text: 'Past orders stay in vendors\' records, but without your name.' },
];

export default function DeleteAccountScreen({ navigation }) {
  const { deleteAccount } = useAuth();
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  async function handleDelete() {
    const ok = await confirmAction({
      title: 'Delete your account?',
      message: 'This cannot be undone.',
      confirmText: 'Delete account',
      destructive: true,
    });
    if (!ok) return;

    setDeleting(true);
    setError(null);
    try {
      await deleteAccount(); // logs out: the app returns to the login screen
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <MaterialCommunityIcons name="alert-octagon-outline" size={40} color={colors.error} />
        <Text style={styles.title}>Delete your Munchi account</Text>
      </View>

      <View style={styles.box}>
        {WHAT_HAPPENS.map((item) => (
          <View key={item.text} style={styles.row}>
            <MaterialCommunityIcons name={item.icon} size={18} color={tints.red.fg} />
            <Text style={styles.rowText}>{item.text}</Text>
          </View>
        ))}
      </View>

      <MessageBanner type="error" message={error} />
      <FormInput label='Type DELETE to confirm' value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} />

      <PrimaryButton title="Delete my account" loading={deleting} disabled={typed.trim() !== 'DELETE'} onPress={handleDelete} />
      <PrimaryButton title="Keep my account" variant="secondary" disabled={deleting} onPress={() => navigation.goBack()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'center' },
  box: { backgroundColor: tints.red.bg, borderRadius: radius.md + 2, padding: spacing.md, gap: spacing.sm + 2, marginBottom: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  rowText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
});
