import ChangeEmailScreen from "@/screens/settings/ChangeEmailScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function ChangeEmailScreenRoute() {
  const navigation = useAppNavigation();
  return <ChangeEmailScreen navigation={navigation} />;
}
