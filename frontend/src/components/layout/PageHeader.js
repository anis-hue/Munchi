// Title of a vendor or admin tab, below the Munchi logo (MunchiHeader).
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../../theme';

export default function PageHeader({ title, subtitle }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  title: { fontSize: 25, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4, lineHeight: 20 },
});
