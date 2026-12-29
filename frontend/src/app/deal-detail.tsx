// Expo Router hooks:
// useLocalSearchParams gets the deal ID from the URL.
// useRouter handles navigation between screens.
import { useLocalSearchParams, useRouter } from "expo-router";

// Reuse the existing Deal Details screen.
import DealDetailScreen from "../screens/deals/DealDetailScreen";
import { useAppNavigation } from "../lib/useAppNavigation";

export default function DealDetailRoute() {
  // Get the deal ID passed from the Discover screen.
  const params = useLocalSearchParams<{ dealId?: string }>();

  // Get Expo Router navigation functions.
  const router = useRouter();
  const appNavigation = useAppNavigation();

  // Pass the deal ID using the route structure
  // expected by the existing DealDetailScreen.
  const route = {
    params: {
      dealId: params.dealId,
    },
  };

  // Provide navigation functions required by DealDetailScreen.
  const navigation = {
    navigate: (screen: string, screenParams?: any) => {
      // Navigate to the QR screen after a successful claim.
      if (screen === "ClaimQR") {
        router.push({
          pathname: "/claim-qr",
          params: {
            // Convert claim object into JSON string for URL parameters.
            claim: JSON.stringify(screenParams?.claim),

            // Pass the deal title and shop name to the QR screen.
            dealTitle: String(screenParams?.dealTitle ?? "Deal"),
            vendorName: String(screenParams?.vendorName ?? ""),
          },
        });
        return;
      }

      // Every other screen (e.g. DealForm from "Edit deal") uses the shared
      // screen-to-route list, which can also pass whole objects like the deal.
      appNavigation.navigate(screen, screenParams);
    },

    // Return to the previous screen.
    goBack: () => router.back(),
  };

  // Display the existing Deal Details screen.
  return <DealDetailScreen navigation={navigation} route={route} />;
}
