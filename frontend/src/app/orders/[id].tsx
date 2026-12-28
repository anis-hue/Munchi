import { useLocalSearchParams } from "expo-router";
import OrderDetailScreen from "@/screens/orders/OrderDetailScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function OrderDetailRoute() {
  const navigation = useAppNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  // key: a different order id gives a fresh screen
  return <OrderDetailScreen key={id} navigation={navigation} orderId={id} />;
}
