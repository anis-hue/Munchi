import VendorOrderDetailScreen from "@/screens/vendor/VendorOrderDetailScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function VendorOrderDetailRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  return <VendorOrderDetailScreen navigation={navigation} route={{ params }} />;
}
