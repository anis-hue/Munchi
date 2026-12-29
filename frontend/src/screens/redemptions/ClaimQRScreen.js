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
import { colors, radius, shadow, spacing } from '../../theme';

const CLAIM_LIFETIME_MS = 10 * 60 * 1000;

function formatCountdown(ms) {
  const totalSeconds = Math.max(Math.floor(ms / 1000), 0);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export default function ClaimQRScreen({ navigation, route }) {
  const claim = route.params?.claim;
  const dealTitle = route.params?.dealTitle || claim?.deals?.title || 'Deal';
  const vendorName = route.params?.vendorName || null;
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
  const progress = remainingMs === null ? 1 : Math.min(Math.max(remainingMs / CLAIM_LIFETIME_MS, 0), 1);
  const priceText = `RM ${Number(claim.locked_price).toFixed(2)}`;
  const code = String(claim.backup_code ?? '');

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

      {/* Orange header: where to go and what to pay */}
      <View style={styles.hero}>
        <View style={styles.shopRow}>
          <Text style={styles.shopIcon}>🏪</Text>
          <Text style={styles.shopName} numberOfLines={1}>
            {vendorName || 'Pick up at the counter'}
          </Text>
        </View>
        <Text style={styles.heroTitle}>{dealTitle}</Text>
        <View style={styles.pricePill}>
          <Text style={styles.pricePillText}>Pay {priceText} at the counter</Text>
        </View>
      </View>

      {/* Ticket: QR code, backup code and countdown */}
      <View style={styles.ticket}>
        {expired ? (
          <View style={styles.expiredBox}>
            <Text style={styles.expiredText}>This claim has expired. Claim again if the deal is still available.</Text>
          </View>
        ) : (
          <>
            <Text style={styles.ticketLabel}>Show this at the counter</Text>
            <View style={styles.qrBox}>
              <QRCode value={claim.qr_token} size={200} />
            </View>

            <Text style={styles.codeLabel}>Or tell the staff this code</Text>
            <View style={styles.codeRow}>
              {code.split('').map((digit, index) => (
                <View key={index} style={styles.codeTile}>
                  <Text style={styles.codeDigit}>{digit}</Text>
                </View>
              ))}
            </View>

            <View style={styles.timerRow}>
              <Text style={styles.timerText}>
                Valid for {remainingMs === null ? '--:--' : formatCountdown(remainingMs)}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
            </View>
          </>
        )}
      </View>

      {/* Steps */}
      {!expired ? (
        <View style={styles.steps}>
          <Step number="1" text="Show the QR code or the 4-digit code at the counter." />
          <Step number="2" text={`Pay ${priceText} to the vendor directly.`} />
          <Step number="3" text="Staff verify your code. Only then is the item taken off the stock." />
        </View>
      ) : null}

      {!expired ? (
        <PrimaryButton title="Cancel claim" variant="secondary" loading={busy} onPress={handleCancel} />
      ) : null}
    </Screen>
  );
}

function Step({ number, text }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{number}</Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.raised,
  },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  shopIcon: { fontSize: 18 },
  shopName: { fontSize: 15, fontWeight: '700', color: '#F8E1DE', flexShrink: 1 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: spacing.sm },
  pricePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: spacing.md,
  },
  pricePillText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  ticket: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadow.card,
  },
  ticketLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  qrBox: {
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.md,
    ...shadow.card,
  },
  codeLabel: { fontSize: 14, color: colors.textMuted, marginTop: spacing.lg },
  codeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  codeTile: {
    width: 56,
    height: 68,
    borderRadius: radius.md,
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeDigit: { fontSize: 34, fontWeight: '800', color: colors.primaryDark },
  timerRow: { marginTop: spacing.lg },
  timerText: { fontSize: 15, fontWeight: '700', color: colors.text },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: '#F8E1DE',
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  progressFill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  expiredBox: {
    backgroundColor: colors.errorBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  expiredText: { color: colors.error, fontWeight: '600', textAlign: 'center' },
  steps: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F8E1DE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  stepText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.text, paddingTop: 2 },
});
