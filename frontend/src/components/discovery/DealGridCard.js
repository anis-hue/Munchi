// Grid-style deal card for the Discover list: square photo, badges on the photo,
// bold title, vendor line, price with crossed-out original, and a Claim button.
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { formatDistance, formatPrice } from "../../services/discoveryApi";
import { openGoogleMapsDirections } from "./VendorPreviewCard";
import ExpiryBadge from "../ExpiryBadge";
import DealImage from "../DealImage";
import { TagPills } from "../DietTags";
import { isHalalDeal } from "../../lib/preferences";
import { colors, spacing } from "../../theme";

const STOCK_GREEN = "#345D3D";

export default function DealGridCard({ deal, onPressDeal, imageAspectRatio = 1, forYouMatchCount = 0 }) {
  const vendor = deal.vendor;
  const discount = Math.round(Number(deal.discount_pct || 0));
  const distanceLabel =
    deal.distance_km === 0 ? "Right here" : formatDistance(deal.distance_km);
  const vendorLine = [vendor?.name?.trim(), vendor?.category ? vendor.category.replace(/_/g, " ") : null, distanceLabel]
    .filter(Boolean)
    .join(" • ");
  const openDeal = () => onPressDeal?.(deal);

  // Halal comes from the deal's setting or the shop, not from deal.tags.
  const dealTags = [
    ...(deal.tags || []).filter((tag) => tag !== "halal"),
    ...(isHalalDeal(deal) ? ["halal"] : []),
  ];

  // The whole card is one tap target. Inner buttons (Claim, Directions) still
  // handle their own taps, because the innermost pressable wins.
  // Browsers do not allow a button inside a button, so on web the card is only
  // a clickable area; keyboard and screen reader users open it with Claim Deal.
  const cardRole =
    Platform.OS === "web"
      ? { tabIndex: -1 }
      : {
          accessibilityRole: "button",
          accessibilityLabel: `${deal.title}, ${formatPrice(deal.current_price)}`,
          accessibilityHint: "Opens this deal to claim it",
        };

  return (
    <Pressable
      onPress={openDeal}
      disabled={!onPressDeal}
      {...cardRole}
      style={({ pressed, hovered }) => [
        styles.card,
        Platform.OS === "web" && styles.cardClickable,
        hovered && onPressDeal && styles.cardHovered,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.imageBox, { aspectRatio: imageAspectRatio }]}>
        <View style={StyleSheet.absoluteFill}>
          <DealImage uri={deal.image_url} category={deal.category} height="100%" />
        </View>

        {deal.student_only ? (
          <View style={styles.studentBadge}>
            <Text style={styles.studentBadgeText}>Student</Text>
          </View>
        ) : null}

        {deal.stock_quantity != null ? (
          <View style={styles.stockBadge}>
            <Text style={styles.stockBadgeText}>{deal.stock_quantity} left</Text>
          </View>
        ) : null}

        {discount > 0 ? (
          <View style={styles.discountBadge}>
            <Text style={styles.discountBadgeText}>{discount}% OFF</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {deal.title}
        </Text>

        {vendorLine ? (
          <Text style={styles.vendorLine} numberOfLines={1}>
            {vendorLine}
          </Text>
        ) : null}

        <View style={styles.tagRow}>
          <TagPills tags={dealTags} />
          {forYouMatchCount > 0 ? (
            <View style={styles.forYouPill}>
              <Text style={styles.forYouText}>For you</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.priceRow}>
          <Text style={styles.currentPrice}>{formatPrice(deal.current_price)}</Text>
          {deal.original_price > deal.current_price ? (
            <Text style={styles.originalPrice}>{formatPrice(deal.original_price)}</Text>
          ) : null}
        </View>

        {deal.expiry_date ? <ExpiryBadge expiryDate={deal.expiry_date} /> : null}

        {vendor?.latitude && vendor?.longitude ? (
          <Pressable
            onPress={() => openGoogleMapsDirections(vendor)}
            accessibilityRole="button"
            style={styles.directionsLink}
          >
            <Text style={styles.directionsText}>Directions</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={openDeal}
          disabled={!onPressDeal}
          accessibilityRole="button"
          accessibilityLabel={`Claim deal: ${deal.title}`}
          style={({ pressed }) => [styles.claimButton, pressed && styles.claimButtonPressed]}
        >
          <Text style={styles.claimButtonText}>Claim Deal</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardClickable: { cursor: "pointer" },
  cardHovered: {
    borderColor: colors.primary,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  cardPressed: { transform: [{ scale: 0.98 }] },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  imageBox: {
    width: "100%",
    aspectRatio: 1,
    overflow: "hidden",
    backgroundColor: colors.border,
  },
  stockBadge: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: STOCK_GREEN,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stockBadgeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  discountBadge: {
    position: "absolute",
    bottom: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  discountBadgeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  studentBadge: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.infoBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  studentBadgeText: { color: colors.info, fontSize: 11, fontWeight: "700" },
  body: { padding: spacing.md, gap: 4 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  forYouPill: {
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  forYouText: { fontSize: 11, fontWeight: "700", color: colors.primaryDark },
  title: { fontSize: 16, fontWeight: "800", color: colors.text },
  vendorLine: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: spacing.xs,
    marginTop: 4,
  },
  currentPrice: { fontSize: 18, fontWeight: "800", color: colors.text },
  originalPrice: {
    fontSize: 13,
    color: colors.textMuted,
    textDecorationLine: "line-through",
  },
  directionsLink: { alignSelf: "flex-start", paddingVertical: 2 },
  directionsText: { fontSize: 12, fontWeight: "700", color: colors.info },
  claimButton: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  claimButtonPressed: { backgroundColor: colors.primaryDark },
  claimButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
});
