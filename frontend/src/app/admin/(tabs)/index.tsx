import AdminDashboardScreen from "@/screens/admin/AdminDashboardScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function AdminDashboardScreenRoute() {
  const navigation = useAppNavigation();
  return <AdminDashboardScreen navigation={navigation} />;
}
