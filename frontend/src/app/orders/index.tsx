import MyOrdersScreen from "@/screens/orders/MyOrdersScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function MyOrdersScreenRoute() {
  const navigation = useAppNavigation();
  return <MyOrdersScreen navigation={navigation} />;
}
