// Old address: verification now lives in the "Review & Users" tab.
import { Redirect } from "expo-router";

export default function AdminVerificationsRoute() {
  return <Redirect href="/admin/users?section=students" />;
}
