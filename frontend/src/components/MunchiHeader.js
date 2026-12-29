// The Munchi logo and name shown at the top of every role's tabs.
// The position matches the Home screen, so it doesn't jump between tabs.
// Pass `stacked` for the large centred version on the login page.
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Outfit_700Bold, useFonts } from '@expo-google-fonts/outfit';
import { colors } from '../theme';

export function MunchiLogo({ size = 42 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect width="64" height="64" rx="18" fill={colors.primary} />
      <Path
        d="M14 32v-3a9 9 0 0 1 18 0v6m0-6a9 9 0 0 1 18 0v3c0 8-8 14-18 14s-18-6-18-14Z"
        fill="none"
        stroke="#FFF6E8"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function MunchiHeader({ stacked = false }) {
  const [fontLoaded] = useFonts({ Outfit_700Bold });
  return (
    <View style={stacked ? styles.stacked : styles.header}>
      <MunchiLogo size={stacked ? 88 : 42} />
      <Text style={[styles.name, stacked && styles.nameLarge, fontLoaded ? styles.font : styles.fallback]}>munchi</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingTop: 32 },
  stacked: { alignItems: 'center', gap: 12, paddingTop: 32 },
  name: { fontSize: 28, color: colors.text },
  nameLarge: { fontSize: 40 },
  font: { fontFamily: 'Outfit_700Bold' },
  fallback: { fontWeight: '700' },
});
