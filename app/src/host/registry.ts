/**
 * Cloth registry, standard MagicCloth contract, and Deep Link parser.
 */

import type React from 'react';
import type { PopupRule } from '../void-kit/PopupOverlay';

export interface MagicClothProps {
  seed: number;
  resetNonce: number;
  initialRoute?: string;
  params?: Record<string, string>;
  showChrome?: boolean;
  onInteractionStep?: () => void;
}

export interface MagicClothDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  defaultSeed: number;
  popups?: PopupRule[];
  Component: React.ComponentType<MagicClothProps>;
}

const clothMap = new Map<string, MagicClothDefinition>();

export function registerCloth(def: MagicClothDefinition): void {
  clothMap.set(def.id, def);
}

export function getCloth(id: string): MagicClothDefinition | undefined {
  return clothMap.get(id);
}

export function listCloths(): MagicClothDefinition[] {
  return Array.from(clothMap.values());
}

export function clearClothRegistryForTests(): void {
  clothMap.clear();
}

export interface ParsedDeepLink {
  clothId: string;
  seed?: number;
  route?: string;
  page?: string;
  showChrome?: boolean;
  popup?: string;
  params?: Record<string, string>;
}

/**
 * Parse Deep Link format: magiccloth://open/<id>?seed=<n>&route=<route>&chrome=<0|1>&popup=<id>
 * Also accepts legacy `page=<route>` alias for backward compatibility.
 */
export function parseMagicClothUrl(rawUrl: string): ParsedDeepLink | null {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  const match = trimmed.match(/^(?:magiccloth|exp\+magic-cloth):\/\/open\/([^/?#]+)(?:\?([^#]*))?$/i);
  if (!match) {
    return null;
  }
  try {
    const result: ParsedDeepLink = { clothId: decodeURIComponent(match[1]) };
    for (const part of (match[2] ?? '').split('&')) {
      if (!part) continue;
      const eqIdx = part.indexOf('=');
      const rawKey = eqIdx >= 0 ? part.slice(0, eqIdx) : part;
      const rawVal = eqIdx >= 0 ? part.slice(eqIdx + 1) : '';
      const name = decodeURIComponent(rawKey);
      const key = name.toLowerCase();
      const val = decodeURIComponent(rawVal);
      if (key === 'seed') {
        const parsed = Number.parseInt(val, 10);
        if (Number.isFinite(parsed)) {
          result.seed = parsed;
        }
      } else if (key === 'route') {
        if (!val) continue;
        result.route = val;
        result.page = val;
      } else if (key === 'page') {
        if (!val) continue;
        result.page = val;
        if (!result.route) {
          result.route = val;
        }
      } else if (key === 'chrome') {
        result.showChrome = val !== '0' && val.toLowerCase() !== 'false';
      } else if (key === 'popup') {
        if (val) result.popup = val;
      } else if (name) {
        // Preserve custom key spelling and treat even "__proto__" as inert data.
        (result.params ??= Object.create(null))[name] = val;
      }
    }
    return result;
  } catch {
    // Malformed percent escapes in a system intent must not crash a running cloth.
    return null;
  }
}
