import ShopPerformanceScreen from "@/screens/vendor/ShopPerformanceScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function ShopPerformanceRoute() {
  const navigation = useAppNavigation();
  return <ShopPerformanceScreen navigation={navigation} />;
}
