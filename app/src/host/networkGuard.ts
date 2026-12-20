/**
 * Runtime network circuit breaker for Magic Cloth.
 * Must be imported as the very first module at app entry so no cloth or library
 * can ever invoke fetch, XMLHttpRequest, or WebSocket.
 */

export class VoidNetworkBlockedError extends Error {
  public readonly apiName: string;

  constructor(apiName: string, detail?: string) {
    const suffix = detail ? ` (${detail})` : '';
    super(`Magic Cloth network guard blocked ${apiName}${suffix}: air-gapped void mode.`);
    this.name = 'VoidNetworkBlockedError';
    this.apiName = apiName;
  }
}

class BlockedXMLHttpRequest {
  constructor() {
    throw new VoidNetworkBlockedError('XMLHttpRequest');
  }
}

class BlockedWebSocket {
  constructor(url?: string | URL) {
    throw new VoidNetworkBlockedError('WebSocket', url ? String(url) : undefined);
  }
}

function blockedFetch(input?: unknown): never {
  throw new VoidNetworkBlockedError('fetch', input ? String(input) : undefined);
}

let installed = false;

export function installNetworkGuard(force = false): void {
  if (installed && !force) {
    return;
  }
  const g = globalThis as Record<string, unknown>;
  Object.defineProperty(g, 'fetch', {
    value: blockedFetch,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(g, 'XMLHttpRequest', {
    value: BlockedXMLHttpRequest,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(g, 'WebSocket', {
    value: BlockedWebSocket,
    writable: true,
    configurable: true,
  });
  installed = true;
}

installNetworkGuard();
