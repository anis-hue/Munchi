// Scans a customer's Munchi QR code with the camera (phone or laptop webcam).
//
// Consent: the camera never starts by itself. The vendor taps the button, the
// phone or browser asks for permission, and the camera is on only while the
// scanner is open. Nothing is recorded. Saying no is fine: the 4-digit code
// does the same job.
import { useCallback, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, Vibration, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import PrimaryButton from './PrimaryButton';
import MessageBanner from './MessageBanner';
import { colors, radius, spacing } from '../theme';

const IS_WEB = Platform.OS === 'web';

// What the backend creates for a claim: letters, digits, "-" and "_".
const MUNCHI_QR = /^[A-Za-z0-9_-]{20,100}$/;
const QR_ONLY = { barcodeTypes: ['qr'] };

// Browsers only allow the camera on https pages and on localhost.
function browserBlocksCamera() {
  return IS_WEB && !globalThis.navigator?.mediaDevices?.getUserMedia;
}

export default function QrScanner({ onScan, onStart, disabled = false }) {
  const [, requestPermission, getPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState(null);
  const [needsSettings, setNeedsSettings] = useState(false);
  const [hint, setHint] = useState(null);
  // The camera reads the same code many times a second; only the first counts.
  const handled = useRef(false);

  // Turn the camera off when the vendor leaves this screen.
  useFocusEffect(useCallback(() => () => setOpen(false), []));

  async function start() {
    onStart?.();
    setProblem(null);
    setNeedsSettings(false);
    setHint(null);

    if (browserBlocksCamera()) {
      setProblem('This browser page cannot use the camera. Open Munchi in Expo Go on your phone, or use the 4-digit code.');
      return;
    }

    setStarting(true);
    try {
      // Look first: it may have been allowed in Settings since the last try.
      // Some browsers cannot tell, so then we simply ask.
      let permission = await getPermission().catch(() => null);
      if (!permission?.granted && permission?.canAskAgain !== false) {
        permission = await requestPermission();
      }
      if (permission?.granted) {
        handled.current = false;
        setOpen(true);
        return;
      }
      if (IS_WEB) {
        setProblem('The camera is not available or not allowed. Allow it with the icon next to the web address, then try again. You can also use the 4-digit code.');
      } else if (permission?.canAskAgain === false) {
        setNeedsSettings(true);
        setProblem('Camera access is turned off. Allow it in your phone settings, or use the 4-digit code.');
      } else {
        setProblem('Scanning needs your permission to use the camera. You can also use the 4-digit code.');
      }
    } catch {
      setProblem('The camera could not be started. Please use the 4-digit code.');
    } finally {
      setStarting(false);
    }
  }

  function handleBarcode({ data }) {
    if (handled.current) return;
    const token = String(data ?? '').trim();
    if (!MUNCHI_QR.test(token)) {
      setHint('That is not a Munchi QR code. Ask the customer to open their claim.');
      return;
    }
    handled.current = true;
    if (!IS_WEB) Vibration.vibrate(80);
    setOpen(false);
    onScan(token);
  }

  function handleCameraError() {
    setOpen(false);
    setProblem('The camera could not be started. Close other apps that use it and try again, or use the 4-digit code.');
  }

  if (open) {
    return (
      <View>
        <View style={styles.cameraBox}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={QR_ONLY}
            onBarcodeScanned={handleBarcode}
            onMountError={handleCameraError}
          />
          <View style={styles.overlay}>
            <View style={styles.frame} />
          </View>
        </View>
        <Text style={styles.hint} accessibilityLiveRegion="polite">
          {hint ?? "Point the camera at the customer's QR code"}
        </Text>
        <PrimaryButton title="Stop scanning" variant="secondary" onPress={() => setOpen(false)} />
      </View>
    );
  }

  return (
    <View>
      <MessageBanner type="error" message={problem} />
      <View style={styles.consent}>
        <MaterialCommunityIcons name="camera-outline" size={22} color={colors.primary} />
        <Text style={styles.consentText}>
          Munchi uses your camera only while the scanner is open, to read the QR code. Nothing is recorded or saved.
        </Text>
      </View>
      <PrimaryButton title="Scan QR code" onPress={start} loading={starting} disabled={disabled} />
      {needsSettings ? (
        <PrimaryButton title="Open phone settings" variant="secondary" onPress={() => Linking.openSettings()} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cameraBox: {
    height: 320,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  // On top of the camera, because CameraView does not take children.
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  frame: {
    width: 210,
    height: 210,
    borderWidth: 4,
    borderColor: colors.primary, // white would vanish on a bright phone screen
    borderRadius: radius.lg,
  },
  hint: { fontSize: 14, color: colors.text, textAlign: 'center', marginTop: spacing.md, lineHeight: 20 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.xs },
  consentText: { flex: 1, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
});
