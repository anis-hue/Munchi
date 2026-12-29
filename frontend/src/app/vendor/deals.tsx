import ManageDealsScreen from "@/screens/deals/ManageDealsScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function ManageDealsRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  return <ManageDealsScreen navigation={navigation} route={{ params }} />;
}
