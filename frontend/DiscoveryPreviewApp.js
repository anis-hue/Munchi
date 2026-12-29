// Standalone Expo entry component for testing Module 3 without Module 1's src/lib files.
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import DiscoveryPreviewNavigator from './src/navigation/DiscoveryPreviewNavigator';

export default function DiscoveryPreviewApp() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer>
          <DiscoveryPreviewNavigator />
        </NavigationContainer>
      </AuthProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
