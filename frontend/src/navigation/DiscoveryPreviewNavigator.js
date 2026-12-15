// Standalone navigator for testing Module 3 (GPS & Deals Discovery) independently
// from Module 1 auth/lib files.
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DiscoverDealsScreen from '../screens/discovery/DiscoverDealsScreen';
import VendorDealsScreen from '../screens/discovery/VendorDealsScreen';
import { colors } from '../theme';

const Stack = createNativeStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.primary,
  headerTitleStyle: { color: colors.text, fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function DiscoveryPreviewNavigator() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="DiscoverDeals"
        component={DiscoverDealsScreen}
        options={{ title: 'Munchi • Nearby Deals' }}
      />
      <Stack.Screen
        name="VendorDeals"
        component={VendorDealsScreen}
        options={({ route }) => ({ title: route.params?.vendorName || 'Store deals' })}
      />
    </Stack.Navigator>
  );
}
