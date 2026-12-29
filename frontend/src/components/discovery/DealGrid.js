// Lays out Discover-style deal cards in a responsive grid: 3 columns on wide
// screens, 2 on medium, 1 on phones. Used by the map view's store deal list.
import { StyleSheet, useWindowDimensions, View } from "react-native";
import DealGridCard from "./DealGridCard";
import { spacing } from "../../theme";

export default function DealGrid({ deals, onPressDeal }) {
  const { width } = useWindowDimensions();
  const columns = width >= 960 ? 3 : width >= 600 ? 2 : 1;

  return (
    <View style={styles.grid}>
      {deals.map((deal) => (
        <View key={deal.id} style={[styles.cell, { width: `${100 / columns}%` }]}>
          <DealGridCard deal={deal} onPressDeal={onPressDeal} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -spacing.xs },
  cell: { padding: spacing.xs },
});
