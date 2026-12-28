import { useLocalSearchParams } from "expo-router";
import ProfileScreen from "@/screens/profile/ProfileScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function ProfileRoute() {
  const navigation = useAppNavigation();
  const params = useLocalSearchParams();
  return <ProfileScreen navigation={navigation} route={{ params }} />;
}
