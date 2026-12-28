import AccountSettingsScreen from "@/screens/settings/AccountSettingsScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function AccountSettingsScreenRoute() {
  const navigation = useAppNavigation();
  return <AccountSettingsScreen navigation={navigation} />;
}
