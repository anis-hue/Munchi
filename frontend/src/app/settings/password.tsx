import ChangePasswordScreen from "@/screens/settings/ChangePasswordScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function ChangePasswordScreenRoute() {
  const navigation = useAppNavigation();
  return <ChangePasswordScreen navigation={navigation} />;
}
