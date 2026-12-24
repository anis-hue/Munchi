import { useRouter } from "expo-router";
import RegisterScreen from "../screens/auth/RegisterScreen";

export default function RegisterRoute() {
  const router = useRouter();

  const navigation = {
    navigate: (screen: string, params?: Record<string, string>) => {
      if (screen === "Login") {
        router.push({
          pathname: "/login",
          params,
        });
      }
    },
  };

  return <RegisterScreen navigation={navigation} />;
}
