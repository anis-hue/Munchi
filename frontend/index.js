import { registerRootComponent } from 'expo';

// Temporarily launch Module 3 standalone preview while frontend/src/lib is missing.
// Switch back to `import App from './App';` once Module 1's src/lib is available.
import DiscoveryPreviewApp from './DiscoveryPreviewApp';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(DiscoveryPreviewApp);
