import AdminVendorsScreen from "@/screens/admin/AdminVendorsScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function AdminVendorsScreenRoute() {
  const navigation = useAppNavigation();
  return <AdminVendorsScreen navigation={navigation} />;
}
