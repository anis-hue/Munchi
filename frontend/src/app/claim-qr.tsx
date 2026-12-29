// Get URL parameters and navigation functions from Expo Router.
import { useLocalSearchParams, useRouter } from "expo-router";

// Reuse the existing Claim QR screen.
import ClaimQRScreen from "../screens/redemptions/ClaimQRScreen";

export default function ClaimQRRoute() {
  // Receive the claim data and deal title passed from Deal Details.
  const params = useLocalSearchParams<{
    claim?: string;
    dealTitle?: string;
    vendorName?: string;
  }>();

  // Get router functions to navigate between pages.
  const router = useRouter();

  // Convert the claim data from JSON string back into an object.
  let claim = null;

  try {
    claim = params.claim ? JSON.parse(params.claim) : null;
  } catch {
    // Keep claim as null if the received data is invalid.
    claim = null;
  }

  // Pass the claim data to the existing ClaimQRScreen.
  const route = {
    params: {
      claim,
      dealTitle: params.dealTitle,
      vendorName: params.vendorName || null,
    },
  };

  // Provide the back navigation function required by ClaimQRScreen.
  const navigation = {
    goBack: () => router.back(),
  };

  // Display the QR screen using the existing component.
  return <ClaimQRScreen navigation={navigation} route={route} />;
}
