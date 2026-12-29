import AdminActivityScreen from "@/screens/admin/AdminActivityScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function AdminActivityRoute() {
  const navigation = useAppNavigation();
  return <AdminActivityScreen navigation={navigation} />;
}
