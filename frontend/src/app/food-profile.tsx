import FoodProfileScreen from "@/screens/preferences/FoodProfileScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function FoodProfileScreenRoute() {
  const navigation = useAppNavigation();
  return <FoodProfileScreen navigation={navigation} />;
}
