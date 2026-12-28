import EditProfileScreen from "@/screens/profile/EditProfileScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function EditProfileRoute() {
  const navigation = useAppNavigation();
  return <EditProfileScreen navigation={navigation} />;
}
