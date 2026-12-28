import AdminUsersScreen from "@/screens/admin/AdminUsersScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function AdminUsersScreenRoute() {
  const navigation = useAppNavigation();
  return <AdminUsersScreen navigation={navigation} />;
}
