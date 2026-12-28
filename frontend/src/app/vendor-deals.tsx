import { useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import VendorDealsScreen from "../screens/discovery/VendorDealsScreen";

export default function VendorDealsRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    vendorId?: string;
    userLat?: string;
    userLng?: string;
  }>();

  const userLocation = useMemo(() => {
    if (!params.userLat || !params.userLng) return null;
    const lat = Number(params.userLat);
    const lng = Number(params.userLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  }, [params.userLat, params.userLng]);

  const navigation = useMemo(
    () => ({
      navigate: (screen: string, screenParams?: { dealId?: string | number }) => {
        if (screen === "DealDetail" && screenParams?.dealId) {
          router.push({
            pathname: "/deal-detail",
            params: { dealId: String(screenParams.dealId) },
          });
        }
      },
      goBack: () =>
        router.replace({
          pathname: "/discover",
          params: {
            view: "map",
            ...(params.vendorId ? { vendorId: String(params.vendorId) } : {}),
          },
        }),
    }),
    [router, params.vendorId],
  );

  const route = useMemo(
    () => ({
      params: {
        vendorId: params.vendorId ? String(params.vendorId) : undefined,
        userLocation,
      },
    }),
    [params.vendorId, userLocation],
  );

  return <VendorDealsScreen navigation={navigation} route={route} />;
}
