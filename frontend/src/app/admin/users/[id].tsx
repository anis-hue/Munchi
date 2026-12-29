import AdminUserDetailScreen from "@/screens/admin/AdminUserDetailScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function AdminUserDetailRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  return <AdminUserDetailScreen navigation={navigation} route={{ params }} />;
}
