// Claim QR screen: shows the QR code and 4-digit backup code for one live claim.
// The student shows this at the counter and pays the vendor directly.
// The claim lasts 10 minutes, or until the student cancels it.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { colors, spacing } from '../../theme';

function formatCountdown(ms) {
  const totalSeconds = Math.max(Math.floor(ms / 1000), 0);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export default function ClaimQRScreen({ navigation, route }) {
  const claim = route.params?.claim;
  const dealTitle = route.params?.dealTitle || claim?.deals?.title || 'Deal';
  // `now` is set in an effect (never during render), then refreshed every second.
  const [now, setNow] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!claim) {
    return (
      <Screen>
        <MessageBanner type="error" message="This claim could not be loaded. Open it again from My claims." />
      </Screen>
    );
  }

  const expiresAt = new Date(claim.expires_at).getTime();
  const remainingMs = now === null ? null : expiresAt - now;
  const expired = remainingMs !== null && remainingMs <= 0;

  async function handleCancel() {
    const confirmed = await confirmAction({
      title: 'Cancel this claim?',
      message: 'The 4-digit code and QR code will stop working.',
      confirmText: 'Cancel claim',
      destructive: true,
    });
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/redemptions/claims/${claim.id}/cancel`, { method: 'POST' });
      navigation.goBack();
    } catch (cancelError) {
      setError(cancelError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <MessageBanner type="error" message={error} />

      <View style={styles.card}>
        <Text style={styles.dealTitle}>{dealTitle}</Text>
        <Text style={styles.price}>Pay RM {Number(claim.locked_price).toFixed(2)} at the counter</Text>

        {expired ? (
          <View style={styles.expiredBox}>
            <Text style={styles.expiredText}>This claim has expired. Claim again if the deal is still available.</Text>
          </View>
        ) : (
          <>
            <View style={styles.qrBox}>
              <QRCode value={claim.qr_token} size={220} />
            </View>

            <Text style={styles.codeLabel}>Or tell the staff this 4-digit code</Text>
            <Text style={styles.code}>{claim.backup_code}</Text>

            <Text style={styles.timer}>
              Valid for {remainingMs === null ? '--:--' : formatCountdown(remainingMs)}
            </Text>
          </>
        )}
      </View>

      <Text style={styles.note}>
        Show this screen at the vendor counter. Pay the vendor directly there. The item is taken off the
        stock of this deal only when the staff verify your code.
      </Text>

      {!expired ? (
        <PrimaryButton title="Cancel claim" variant="secondary" loading={busy} onPress={handleCancel} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  dealTitle: { fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'center' },
  price: { fontSize: 15, color: colors.textMuted, marginTop: 4, marginBottom: spacing.md },
  qrBox: {
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  codeLabel: { fontSize: 14, color: colors.textMuted, marginTop: spacing.lg },
  code: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: 10,
    color: colors.primary,
    marginTop: spacing.xs,
  },
  timer: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: spacing.md },
  expiredBox: {
    backgroundColor: colors.errorBg,
    borderRadius: 10,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  expiredText: { color: colors.error, fontWeight: '600', textAlign: 'center' },
  note: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginBottom: spacing.sm },
});
