import VendorOrdersScreen from "@/screens/vendor/VendorOrdersScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function VendorOrdersRoute() {
  const navigation = useAppNavigation();
  return <VendorOrdersScreen navigation={navigation} />;
}
