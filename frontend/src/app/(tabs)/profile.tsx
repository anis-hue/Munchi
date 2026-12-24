import { useLocalSearchParams, useRouter } from "expo-router";
import ProfileScreen from "../../screens/profile/ProfileScreen";

export default function ProfileRoute() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const navigation = {
    navigate: (screen: string) => {
      if (screen === "EditProfile") {
        router.push("/edit-profile");
      } else if (screen === "StudentVerification") {
        router.push("/student-verification");
      }
    },
  };

  return <ProfileScreen navigation={navigation} route={{ params }} />;
}
