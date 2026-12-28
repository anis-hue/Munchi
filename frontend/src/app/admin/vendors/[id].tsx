import AdminVendorDetailScreen from "@/screens/admin/AdminVendorDetailScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function AdminVendorDetailRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  return <AdminVendorDetailScreen navigation={navigation} route={{ params }} />;
}
