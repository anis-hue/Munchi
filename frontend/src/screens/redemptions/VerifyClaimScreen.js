// Verify claim (vendor and admin): used at the counter.
// Main method: type the student's 4-digit code (works in the browser too).
// Extra method on phones (Expo Go): scan the student's QR code.
// A successful verification takes 1 off the deal's stock.
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Screen from '../../components/Screen';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import { apiRequest } from '../../lib/api';
import { colors, spacing } from '../../theme';

const CAMERA_SUPPORTED = Platform.OS !== 'web';

export default function VerifyClaimScreen() {
  const [vendors, setVendors] = useState([]);
  const [vendorId, setVendorId] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => {
    apiRequest('/deals/vendors?mine=true')
      .then((data) => {
        const list = data.vendors || [];
        setVendors(list);
        if (list.length > 0) setVendorId(list[0].id);
      })
      .catch((loadError) => setError(loadError.message));
  }, []);

  async function verify(payload) {
    if (!vendorId) {
      setError('Your account has no shop to verify claims for.');
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const data = await apiRequest('/redemptions/verify', {
        method: 'POST',
        body: { vendor_id: vendorId, ...payload },
      });
      setResult(data);
      setCode('');
    } catch (verifyError) {
      const shopName = vendors.find((vendor) => vendor.id === vendorId)?.name;
      setError(
        verifyError.status === 404 && shopName
          ? `${verifyError.message}. Check that the right shop is selected above (now: ${shopName}).`
          : verifyError.message
      );
    } finally {
      setBusy(false);
    }
  }

  function handleSubmitCode() {
    if (!/^\d{4}$/.test(code)) {
      setError('Enter the 4-digit code exactly as the student shows it.');
      return;
    }
    verify({ backup_code: code });
  }

  function handleBarcode({ data }) {
    // Ignore repeat reads while a verification is already running.
    if (busy || !scanning) return;
    setScanning(false);
    verify({ qr_token: data });
  }

  async function startScanning() {
    setError(null);
    setResult(null);
    if (!permission?.granted) {
      const response = await requestPermission();
      if (!response.granted) {
        setError('Camera permission is needed to scan QR codes. You can still type the 4-digit code.');
        return;
      }
    }
    setScanning(true);
  }

  return (
    <Screen>
      <MessageBanner type="error" message={error} />

      {result ? (
        <View style={styles.successCard}>
          <Text style={styles.successTitle}>Verified</Text>
          <Text style={styles.successText}>{result.deal_title}</Text>
          <Text style={styles.successText}>Stock left: {result.stock_left}</Text>
        </View>
      ) : null}

      {vendors.length > 1 ? (
        <FilterChips
          options={vendors.map((vendor) => ({ value: vendor.id, label: vendor.name }))}
          value={vendorId}
          onChange={setVendorId}
        />
      ) : null}

      <View style={styles.card}>
        <Text style={styles.heading}>Enter the 4-digit code</Text>
        <TextInput
          style={styles.codeInput}
          value={code}
          onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="0000"
          placeholderTextColor={colors.border}
          editable={!busy}
          accessibilityLabel="4-digit claim code"
        />
        <PrimaryButton
          title="Verify code"
          loading={busy}
          disabled={code.length !== 4}
          onPress={handleSubmitCode}
        />
      </View>

      {CAMERA_SUPPORTED ? (
        <View style={styles.card}>
          <Text style={styles.heading}>Or scan the QR code</Text>
          {scanning ? (
            <View style={styles.cameraBox}>
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={handleBarcode}
              />
            </View>
          ) : null}
          {scanning ? (
            <PrimaryButton title="Stop scanning" variant="secondary" onPress={() => setScanning(false)} />
          ) : (
            <PrimaryButton title="Scan QR" variant="secondary" disabled={busy} onPress={startScanning} />
          )}
        </View>
      ) : (
        <Text style={styles.note}>
          QR scanning works in Expo Go on a phone. In the browser, use the 4-digit code.
        </Text>
      )}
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
    marginBottom: spacing.md,
  },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  codeInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: spacing.md,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 12,
    textAlign: 'center',
    color: colors.text,
    backgroundColor: colors.surface,
  },
  successCard: {
    backgroundColor: colors.successBg,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  successTitle: { fontSize: 18, fontWeight: '800', color: colors.success },
  successText: { fontSize: 15, color: colors.text, marginTop: 4 },
  cameraBox: {
    height: 260,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  camera: { flex: 1 },
  note: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
});
