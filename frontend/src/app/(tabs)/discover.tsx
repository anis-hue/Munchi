// Expo Router navigation and URL parameters.
import { useLocalSearchParams, useRouter } from "expo-router";

// Existing Discover screen.
import DiscoverDealsScreen from "../../screens/discovery/DiscoverDealsScreen";

export default function DiscoverRoute() {
  const router = useRouter();

  // Receive the requested view from Homepage (list or map).
  const params = useLocalSearchParams<{
    view?: string;
    vendorId?: string;
  }>();

  const navigation = {
    navigate: (screen: string, screenParams?: any) => {
      // Navigate to the selected vendor's deals.
      if (screen === "VendorDeals") {
        router.push({
          pathname: "/vendor-deals",
          params: {
            vendorId: String(screenParams?.vendorId ?? ""),
            userLat: String(screenParams?.userLocation?.lat ?? ""),
            userLng: String(screenParams?.userLocation?.lng ?? ""),
          },
        });
      }

      // Navigate to the selected deal's detail page.
      if (screen === "DealDetail") {
        router.push({
          pathname: "/deal-detail",
          params: {
            dealId: String(screenParams?.dealId ?? ""),
          },
        });
      }
    },
  };

  // Pass the requested view to the Discover screen.
  return (
    <DiscoverDealsScreen
      navigation={navigation}
      initialView={params.view}
      initialVendorId={params.vendorId}
    />
  );
}
