import { installNetworkGuard } from './src/host/networkGuard';
import { registerRootComponent } from 'expo';

import App from './App';

// Re-assert network guard after expo's WinterCG runtime import so expo/fetch cannot overwrite globalThis.fetch.
installNetworkGuard(true);

registerRootComponent(App);
