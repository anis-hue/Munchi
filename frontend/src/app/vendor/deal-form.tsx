import { Redirect } from "expo-router";

import DealFormScreen from "@/screens/deals/DealFormScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function DealFormRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  // After a page reload the deal being edited is gone from memory. Without
  // this, the form would open empty as "Create deal" and could duplicate it.
  if (params.stashLost) return <Redirect href="/vendor/deals" />;
  return <DealFormScreen navigation={navigation} route={{ params }} />;
}
