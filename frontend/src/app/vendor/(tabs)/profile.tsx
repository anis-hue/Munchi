import ProfileScreen from "@/screens/profile/ProfileScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function ProfileRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  return <ProfileScreen navigation={navigation} route={{ params }} />;
}
