import { useRouter } from "expo-router";
import EditProfileScreen from "../screens/profile/EditProfileScreen";

export default function EditProfileRoute() {
  const router = useRouter();

  const navigation = {
    popTo: (_screen: string, params?: Record<string, string>) => {
      router.dismissTo({
        pathname: "/(tabs)/profile",
        params,
      });
    },
    goBack: () => {
      router.back();
    },
  };

  return <EditProfileScreen navigation={navigation} />;
}
