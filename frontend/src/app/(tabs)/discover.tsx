import { useRouter } from "expo-router";
import DiscoverDealsScreen from "../../screens/discovery/DiscoverDealsScreen";

export default function DiscoverRoute() {
  const router = useRouter();

  const navigation = {
    navigate: (screen: string, params?: any) => {
      if (screen === "VendorDeals") {
        router.push({
          pathname: "/vendor-deals",
          params: {
            vendorId: String(params?.vendorId ?? ""),
            userLat: String(params?.userLocation?.lat ?? ""),
            userLng: String(params?.userLocation?.lng ?? ""),
          },
        });
      }
    },
  };

  return <DiscoverDealsScreen navigation={navigation} />;
}
