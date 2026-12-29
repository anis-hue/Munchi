// Layout helpers for tablets and laptops. On phones they add nothing, so the
// phone design stays exactly as it was.
import { Children } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { spacing } from '../../theme';

const TABLET = 768;
const DESKTOP = 1100;

// Tablet and up: side-by-side layouts.
export function useWide() {
  return useWindowDimensions().width >= TABLET;
}

// Laptop and up: room for a third column.
export function useDesktop() {
  return useWindowDimensions().width >= DESKTOP;
}

// Columns next to each other on wide screens. On phones each column's content
// is simply stacked. `flex` sets the proportions, e.g. flex={[1, 2]}.
export function Columns({ children, flex = [], when }) {
  const wide = useWide();
  const columns = Children.toArray(children);
  if (!(when ?? wide)) return columns;
  return (
    <View style={styles.row}>
      {columns.map((column, i) => (
        <View key={column.key ?? i} style={{ flex: flex[i] ?? 1, minWidth: 0 }}>
          {column}
        </View>
      ))}
    </View>
  );
}

// A list of cards: one per row on phones, two per row on wide screens.
export function CardGrid({ children }) {
  const wide = useWide();
  if (!wide) return children;
  return (
    <View style={styles.grid}>
      {Children.toArray(children).map((card, i) => (
        <View key={card.key ?? i} style={styles.gridItem}>
          {card}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md },
  gridItem: { flexBasis: '48%', flexGrow: 1, maxWidth: '50%' },
});
