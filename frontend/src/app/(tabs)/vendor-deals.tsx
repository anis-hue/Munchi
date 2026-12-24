import { useLocalSearchParams } from "expo-router";
import VendorDealsScreen from "../../screens/discovery/VendorDealsScreen";

export default function VendorDealsRoute() {
  const params = useLocalSearchParams<{
    vendorId?: string;
    userLat?: string;
    userLng?: string;
  }>();

  const userLocation =
    params.userLat && params.userLng
      ? {
          lat: Number(params.userLat),
          lng: Number(params.userLng),
        }
      : null;

  const route = {
    params: {
      vendorId: params.vendorId,
      userLocation,
    },
  };

  return <VendorDealsScreen route={route} />;
}
