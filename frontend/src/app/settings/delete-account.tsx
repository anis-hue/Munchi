import DeleteAccountScreen from "@/screens/settings/DeleteAccountScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function DeleteAccountScreenRoute() {
  const navigation = useAppNavigation();
  return <DeleteAccountScreen navigation={navigation} />;
}
