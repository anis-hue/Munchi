import AdminReviewUsersScreen from "@/screens/admin/AdminReviewUsersScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function AdminReviewUsersRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  return <AdminReviewUsersScreen navigation={navigation} route={{ params }} />;
}
