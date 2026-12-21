import { installNetworkGuard } from './src/host/networkGuard';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import React from 'react';

import { HostShell } from './src/host/HostShell';

installNetworkGuard(true);

export default function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <HostShell />
    </SafeAreaProvider>
  );
}
