import { installNetworkGuard, VoidNetworkBlockedError } from '../src/host/networkGuard';

describe('networkGuard', () => {
  beforeAll(() => {
    installNetworkGuard(true);
  });

  it('blocks global fetch with VoidNetworkBlockedError', () => {
    expect(() => {
      (globalThis.fetch as (input: string) => unknown)('https://example.com/api');
    }).toThrow(VoidNetworkBlockedError);
  });

  it('blocks global XMLHttpRequest with VoidNetworkBlockedError', () => {
    expect(() => {
      const XhrCtor = globalThis.XMLHttpRequest as unknown as new () => unknown;
      new XhrCtor();
    }).toThrow(VoidNetworkBlockedError);
  });

  it('blocks global WebSocket with VoidNetworkBlockedError', () => {
    expect(() => {
      const WsCtor = globalThis.WebSocket as unknown as new (url: string) => unknown;
      new WsCtor('wss://example.com/socket');
    }).toThrow(VoidNetworkBlockedError);
  });
});
