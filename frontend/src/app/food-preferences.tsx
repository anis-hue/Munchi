import { useLocalSearchParams } from "expo-router";
import FoodPreferencesScreen from "@/screens/preferences/FoodPreferencesScreen";
import { useAppNavigation } from "@/lib/useAppNavigation";

export default function FoodPreferencesRoute() {
  const navigation = useAppNavigation();
  const params = useLocalSearchParams();
  // "editing" arrives as the string "true" in the URL.
  const route = { params: { editing: params.editing === "true" } };
  return <FoodPreferencesScreen navigation={navigation} route={route} />;
}
