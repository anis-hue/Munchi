// Shows a deal's real food photo. If the vendor gave no photo, or the link
// fails to load, it shows a coloured placeholder with the food category.
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

const PLACEHOLDER_COLORS = ['#FED7AA', '#FDE68A', '#BBF7D0', '#BFDBFE', '#FBCFE8'];

function formatCategory(value) {
  if (!value) return 'Food deal';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function placeholderColor(category) {
  const text = category || '';
  let sum = 0;
  for (let i = 0; i < text.length; i += 1) sum += text.charCodeAt(i);
  return PLACEHOLDER_COLORS[sum % PLACEHOLDER_COLORS.length];
}

export default function DealImage({ uri, category, height = 160 }) {
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(uri) && !failed;

  if (showPhoto) {
    return (
      <Image
        source={{ uri }}
        style={[styles.image, { height }]}
        resizeMode="cover"
        accessibilityLabel={formatCategory(category)}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View style={[styles.placeholder, { height, backgroundColor: placeholderColor(category) }]}>
      <Text style={styles.placeholderText}>{formatCategory(category)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', backgroundColor: colors.border },
  placeholder: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  placeholderText: { fontSize: 16, fontWeight: '700', color: colors.text },
});
