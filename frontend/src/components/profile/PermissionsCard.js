// "Your access": what this account's role may do, from GET /users/me/permissions.
// The list is read from the server, which decides the role from the database,
// so it always matches what the endpoints actually allow. It only explains
// access; it does not grant any.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import SectionCard from './SectionCard';
import StatusBadge from '../StatusBadge';
import { formatOrderDate } from '../orders/OrderCard';
import { colors, spacing, tints } from '../../theme';

export default function PermissionsCard({ data, loading, error, title, accountStatus, lastSignIn }) {
  return (
    <SectionCard
      title={title}
      subtitle={lastSignIn ? `Last sign-in ${formatOrderDate(lastSignIn)}` : undefined}
      icon="shield-key-outline"
      tint={tints.grey}
      right={accountStatus ? <StatusBadge type="account" value={accountStatus} /> : null}
    >
      {loading && !data ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : error && !data ? (
        <Text style={styles.error}>{error}</Text>
      ) : data ? (
        <>
          <Text style={styles.heading}>You can</Text>
          {data.allowed.map((p) => (
            <View key={p.key} style={styles.row} accessible accessibilityLabel={`Allowed: ${p.label}`}>
              <MaterialCommunityIcons name={p.icon} size={18} color={tints.green.fg} />
              <Text style={styles.text}>{p.label}</Text>
            </View>
          ))}
          {data.not_allowed.length ? (
            <>
              <Text style={[styles.heading, styles.spaced]}>Not through the app</Text>
              {data.not_allowed.map((label) => (
                <View key={label} style={styles.row} accessible accessibilityLabel={`Not allowed: ${label}`}>
                  <MaterialCommunityIcons name="close-circle-outline" size={18} color={colors.textMuted} />
                  <Text style={[styles.text, styles.muted]}>{label}</Text>
                </View>
              ))}
            </>
          ) : null}
        </>
      ) : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.md },
  error: { fontSize: 14, color: colors.error },
  heading: { fontSize: 13, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', marginBottom: spacing.xs },
  spaced: { marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 5 },
  text: { flex: 1, fontSize: 14, color: colors.text },
  muted: { color: colors.textMuted },
});
