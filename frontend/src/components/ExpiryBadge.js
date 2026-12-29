// Small coloured pill showing how soon a deal ends, e.g. "Ends today".
import { StyleSheet, Text, View } from 'react-native';
import { expiryLabel } from '../lib/expiry';
import { colors } from '../theme';

const TONES = {
  urgent: { bg: colors.errorBg, text: colors.error },
  soon: { bg: colors.primarySoft, text: colors.primaryDark },
  calm: { bg: colors.successBg, text: colors.success },
  expired: { bg: colors.border, text: colors.textMuted },
};

export default function ExpiryBadge({ expiryDate }) {
  const label = expiryLabel(expiryDate);
  if (!label) return null;
  const tone = TONES[label.tone];

  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.text, { color: tone.text }]}>{label.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  text: { fontSize: 12, fontWeight: '700' },
});
