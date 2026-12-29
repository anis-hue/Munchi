// Polished food deal card with store link, distance pill, discount tag, and Google Maps directions.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatDistance, formatPrice } from "../../services/discoveryApi";
import {
  formatCategoryLabel,
  openGoogleMapsDirections,
} from "./VendorPreviewCard";
import ExpiryBadge from "../ExpiryBadge";
import { colors, spacing } from "../../theme";
import DealImage from "../DealImage";

export default function DealCard({ deal, onPressDeal, onPressVendor }) {
  const vendor = deal.vendor;
  const distanceLabel =
    deal.distance_km === 0 ? "Right here" : formatDistance(deal.distance_km);
  const discount = Math.round(Number(deal.discount_pct || 0));

  return (
    <View style={styles.card}>
      <DealImage uri={deal.image_url} category={deal.category} height={160} />

      <View style={styles.topRow}>
        <View style={styles.badgesLeft}>
          <View style={styles.categoryPill}>
            <Text style={styles.categoryText}>
              {formatCategoryLabel(deal.category)}
            </Text>
          </View>
          {deal.student_only ? (
            <View style={styles.studentPill}>
              <Text style={styles.studentText}>Student</Text>
            </View>
          ) : null}
        </View>
        {discount > 0 ? (
          <View style={styles.discountPill}>
            <Text style={styles.discountText}>{discount}% OFF</Text>
          </View>
        ) : null}
      </View>

      <Pressable
        onPress={() => onPressDeal?.(deal)}
        disabled={!onPressDeal}
        accessibilityRole={onPressDeal ? "button" : "text"}
      >
        <Text style={styles.title}>{deal.title}</Text>
      </Pressable>

      {vendor ? (
        <View style={styles.vendorRow}>
          <Pressable
            onPress={() => onPressVendor?.(vendor)}
            disabled={!onPressVendor}
            accessibilityRole={onPressVendor ? "button" : "text"}
            style={styles.vendorBtn}
          >
            <Text style={styles.vendorName}>
              {vendor.name?.trim()}
              {vendor.category
                ? ` • ${formatCategoryLabel(vendor.category)}`
                : ""}
            </Text>
          </Pressable>
          {distanceLabel ? (
            <View style={styles.distancePill}>
              <Text style={styles.distanceText}>{distanceLabel}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {deal.full_discount_pct ? (
        <Text style={styles.verifyNudge}>
          Verify your @student.usm.my email to get {Math.round(deal.full_discount_pct)}% off
        </Text>
      ) : null}

      <View style={styles.divider} />

      <View style={styles.bottomRow}>
        <View style={styles.prices}>
          <Text style={styles.currentPrice}>
            {formatPrice(deal.current_price)}
          </Text>
          {deal.original_price > deal.current_price ? (
            <Text style={styles.originalPrice}>
              {formatPrice(deal.original_price)}
            </Text>
          ) : null}
        </View>

        <View style={styles.rightMeta}>
          <Text style={styles.stockText}>{deal.stock_quantity} left</Text>
          {deal.expiry_date ? (
            <ExpiryBadge expiryDate={deal.expiry_date} />
          ) : null}
        </View>

        {vendor?.latitude && vendor?.longitude ? (
          <Pressable
            onPress={() => openGoogleMapsDirections(vendor)}
            style={styles.directionsChip}
            accessibilityRole="button"
          >
            <Text style={styles.directionsText}>Directions</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  badgesLeft: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  categoryPill: {
    backgroundColor: colors.infoBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  categoryText: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  studentPill: {
    backgroundColor: colors.infoBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  studentText: { fontSize: 11, fontWeight: "700", color: colors.info },
  discountPill: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  discountText: { fontSize: 11, fontWeight: "800", color: "#FFFFFF" },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
    marginBottom: spacing.xs,
  },
  vendorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  vendorBtn: { flex: 1 },
  vendorName: { fontSize: 14, fontWeight: "600", color: colors.primaryDark },
  distancePill: {
    backgroundColor: colors.infoBg,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  distanceText: { fontSize: 12, fontWeight: "700", color: colors.info },
  verifyNudge: { fontSize: 12, color: colors.info, marginBottom: spacing.sm },
  divider: {
    height: 1,
    backgroundColor: colors.infoBg,
    marginBottom: spacing.sm,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  prices: { flexDirection: "row", alignItems: "baseline", gap: spacing.xs },
  currentPrice: { fontSize: 20, fontWeight: "800", color: colors.text },
  originalPrice: {
    fontSize: 13,
    color: colors.textMuted,
    textDecorationLine: "line-through",
  },
  rightMeta: { alignItems: "flex-end", flex: 1 },
  stockText: { fontSize: 13, fontWeight: "700", color: colors.success },
  expiryText: { fontSize: 11, color: colors.textMuted },
  directionsChip: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.background,
  },
  directionsText: { fontSize: 12, fontWeight: "700", color: colors.text },
});
