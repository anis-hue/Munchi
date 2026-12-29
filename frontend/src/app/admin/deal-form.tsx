import { Redirect } from "expo-router";

import DealFormScreen from "@/screens/deals/DealFormScreen";
import { useAppNavigation, useScreenParams } from "@/lib/useAppNavigation";

export default function AdminDealFormRoute() {
  const navigation = useAppNavigation();
  const params = useScreenParams();
  // After a page reload the deal being edited is gone from memory (see
  // vendor/deal-form.tsx), so go back to the list instead of guessing.
  if (params.stashLost) return <Redirect href="/admin/vendors?section=deals" />;
  return <DealFormScreen navigation={navigation} route={{ params }} />;
}
