import { useLocalSearchParams, useRouter } from "expo-router";
import LoginScreen from "../screens/auth/LoginScreen";

export default function LoginRoute() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const navigation = {
    navigate: (screen: string, routeParams?: Record<string, string>) => {
      if (screen === "Register") {
        router.push("/register");
      } else if (screen === "Login") {
        router.push({
          pathname: "/login",
          params: routeParams,
        });
      }
    },
  };

  return <LoginScreen navigation={navigation} route={{ params }} />;
}
