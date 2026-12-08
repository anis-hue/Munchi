// A coloured box for success, error and info messages at the top of a form.
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme';

const STYLES_BY_TYPE = {
  error: { backgroundColor: colors.errorBg, color: colors.error },
  success: { backgroundColor: colors.successBg, color: colors.success },
  info: { backgroundColor: colors.infoBg, color: colors.info },
};

export default function MessageBanner({ type = 'info', message }) {
  if (!message) return null;
  const { backgroundColor, color } = STYLES_BY_TYPE[type] ?? STYLES_BY_TYPE.info;

  return (
    <View
      style={[styles.banner, { backgroundColor }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.text, { color }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 10, padding: spacing.md, marginBottom: spacing.md },
  text: { fontSize: 14, fontWeight: '500', lineHeight: 20 },
});
