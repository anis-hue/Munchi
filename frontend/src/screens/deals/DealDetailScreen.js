// Deal Detail screen: displays a single deal fetched from GET /deals/{dealId}.
// Vendors who own the deal's shop (and admins) see an "Edit deal" button.
// On wide windows (web/tablet) the photo sits beside the details; on phones
// everything stacks in one column.
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Screen from "../../components/Screen";
import PrimaryButton from "../../components/PrimaryButton";
import MessageBanner from "../../components/MessageBanner";
import SlideToConfirm from "../../components/SlideToConfirm";
import DealImage from "../../components/DealImage";
import { describeDeal } from "../../lib/dealDescription";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import { expiryLabel } from "../../lib/expiry";
import { colors, spacing } from "../../theme";

const WIDE_BREAKPOINT = 900;

function formatMoney(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `RM ${num.toFixed(2)}` : "RM -";
}

function DetailRow({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function DealDetailScreen({ navigation, route }) {
  const { dealId } = route.params;
  const { profile } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= WIDE_BREAKPOINT;
  const role = profile?.role;
  const isUnverifiedStudent =
    role === "student" && profile?.verification_status !== "approved";
  const [deal, setDeal] = useState(null);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState(null);

  async function handleClaim() {
    setClaiming(true);
    setClaimError(null);
    try {
      const data = await apiRequest("/redemptions/claims", {
        method: "POST",
        body: { deal_id: dealId },
      });
      navigation.navigate("ClaimQR", {
        claim: data.claim,
        dealTitle: data.deal_title,
        vendorName: deal?.vendor_name,
      });
    } catch (claimFailure) {
      setClaimError(claimFailure.message);
    } finally {
      setClaiming(false);
    }
  }

  const loadDeal = useCallback(async () => {
    try {
      const requests = [apiRequest(`/deals/${dealId}`)];
      if (role === "vendor") {
        requests.push(apiRequest("/deals/vendors?mine=true"));
      }
      const [dealData, vendorData] = await Promise.all(requests);
      const loadedDeal = dealData.deal;
      setDeal(loadedDeal);

      if (role === "admin") {
        setCanEdit(true);
      } else if (role === "vendor" && vendorData?.vendors) {
        setCanEdit(
          vendorData.vendors.some((v) => v.id === loadedDeal.vendor_id),
        );
      } else {
        setCanEdit(false);
      }
      setError(null);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [dealId, role]);

  // Load deal details when the screen is opened.
  useEffect(() => {
    loadDeal();
  }, [loadDeal]);

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loader}
        />
      </Screen>
    );
  }

  return (
    <Screen wide={isWide}>
      <MessageBanner type="error" message={error} />

      {deal ? (
        <View style={isWide ? styles.wideRow : null}>
          <View style={isWide ? styles.wideMedia : null}>
            <View style={[styles.photoCard, isWide && styles.photoCardWide]}>
              <DealImage
                uri={deal.image_url}
                category={deal.category}
                height={isWide ? 480 : 220}
              />
            </View>
          </View>

          <View style={isWide ? styles.wideDetails : null}>
            <View style={styles.card}>
              <Text style={styles.title}>{deal.title}</Text>
              <Text style={styles.vendor}>
                {deal.vendor_name || "Campus Vendor"}
              </Text>
              <Text style={styles.aboutText}>{describeDeal(deal)}</Text>

              <View style={styles.priceBox}>
                <Text style={styles.currentPrice}>
                  {formatMoney(deal.current_price)}
                </Text>
                {deal.original_price > deal.current_price ? (
                  <Text style={styles.originalPrice}>
                    {formatMoney(deal.original_price)}
                  </Text>
                ) : null}
                {deal.discount_pct > 0 ? (
                  <Text style={styles.discount}>
                    Save {Math.round(deal.discount_pct)}%
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.card}>
              <DetailRow label="Category" value={deal.category || "-"} />
              <DetailRow
                label="Stock available"
                value={String(deal.stock_quantity)}
              />
              <DetailRow
                label="Availability"
                value={expiryLabel(deal.expiry_date)?.text || "No end date set"}
              />
              {deal.student_only && isUnverifiedStudent ? (
                <Text style={styles.verifyNudge}>
                  You are getting half the student discount. Verify your
                  @student.usm.my email for the full{" "}
                  {Math.round(deal.full_discount_pct ?? deal.discount_pct * 2)}%
                  off.
                </Text>
              ) : null}
            </View>

            {role === "student" &&
            deal.status === "active" &&
            deal.stock_quantity > 0 ? (
              <View style={styles.card}>
                <MessageBanner type="error" message={claimError} />
                <Text style={styles.claimTitle}>Claim in store</Text>
                <Text style={styles.claimText}>
                  Slide to get a QR code and a 4-digit code, valid for 10
                  minutes. Pay the vendor directly at the counter. You can make
                  up to 3 claims a day, across all deals.
                </Text>
                <SlideToConfirm
                  label="Slide to claim in store"
                  loading={claiming}
                  onConfirm={handleClaim}
                />
              </View>
            ) : null}

            {canEdit ? (
              <PrimaryButton
                title="Edit deal"
                onPress={() => navigation.navigate("DealForm", { deal })}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  wideRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.xl,
  },
  wideMedia: { flex: 1.1, minWidth: 0 },
  wideDetails: { flex: 1, minWidth: 0 },
  photoCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  photoCardWide: { marginBottom: 0 },
  loader: { marginVertical: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  verifyNudge: { fontSize: 13, color: colors.info, marginTop: spacing.sm },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  vendor: { fontSize: 15, color: colors.textMuted, marginTop: 4 },
  aboutText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text,
    marginTop: spacing.sm,
  },
  priceBox: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  currentPrice: { fontSize: 26, fontWeight: "800", color: colors.primary },
  originalPrice: {
    fontSize: 16,
    color: colors.textMuted,
    textDecorationLine: "line-through",
  },
  discount: { fontSize: 14, fontWeight: "700", color: colors.success },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  claimTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  claimText: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
    marginTop: 4,
  },
  rowLabel: { fontSize: 14, color: colors.textMuted },
  rowValue: { fontSize: 14, fontWeight: "600", color: colors.text },
});
