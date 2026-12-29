import AdminVendorsDealsScreen from "@/screens/admin/AdminVendorsDealsScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function AdminVendorsDealsRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  return <AdminVendorsDealsScreen navigation={navigation} route={{ params }} />;
}
