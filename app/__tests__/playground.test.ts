import '../src/cloths';
import { getCloth, parseMagicClothUrl } from '../src/host/registry';
import { selectStepTriggeredPopup } from '../src/void-kit/PopupOverlay';
import { gesture, sparks, streak } from '../src/cloths/playground/engine/motion';
import { interruptions } from '../src/cloths/playground/engine/chaos';
import { resolveRoute, routes } from '../src/cloths/playground/types';
import { themeFor } from '../src/cloths/playground/theme';

describe('playground cartridge', () => {
  it.each(routes)('boots %s with opt-in chaos', (route) => {
    expect(getCloth('playground')?.defaultSeed).toBe(42);
    const start = parseMagicClothUrl(
      'magiccloth://open/playground?seed=42&route=' + route + '&theme=pool&chaos=1&chrome=0',
    );
    expect(start).toMatchObject({ route, seed: 42, theme: 'pool', chaos: true, showChrome: false });
    expect(resolveRoute(start?.route)).toBe(route);
    expect(themeFor(start?.theme).id).toBe('pool');
  });

  it('ignores legacy cartridge options and falls back safely', () => {
    for (const id of ['_template', 'demo_social', 'qq']) {
      expect(parseMagicClothUrl('magiccloth://open/' + id + '?theme=pool&chaos=1')).toEqual({ clothId: id });
    }
    expect(resolveRoute('constructor')).toBe('hub');
    expect(themeFor('unknown').id).toBe('studio');
    expect(parseMagicClothUrl('magiccloth://open/playground?chaos=0')?.chaos).toBe(false);
  });

  it('classifies taps, holds, diagonal flicks and interval boundaries from event times', () => {
    const a = { x: 1, y: 2, t: 120 };
    expect(gesture(a, a)).toMatchObject({ speed: 0, label: 'TAP' });
    expect(gesture(a, { ...a, t: 540 }).label).toBe('HOLD 420ms');
    expect(gesture(a, { x: 81, y: -58, t: 170 })).toMatchObject({ speed: 2, label: 'SWIPE ↗' });
    expect(streak(1, 701, 3)).toBe(4);
    expect(streak(1, 702, 3)).toBe(1);
    expect(streak(23, 0, 3)).toBe(1);
  });

  it('disperses seeded independent bursts within their radius', () => {
    const a = sparks(42, 2, 12);
    expect(a).toEqual(sparks(42, 2, 12));
    expect(a).not.toEqual(sparks(42, 1, 12));
    expect(a).not.toEqual(sparks(43, 2, 12));
    for (const { dx, dy } of a) {
      expect(Math.round(Math.hypot(dx, dy))).toBeGreaterThanOrEqual(36);
      expect(Math.round(Math.hypot(dx, dy))).toBeLessThanOrEqual(94);
    }
  });

  it('resets the optional interruption deck and respects dismissal', () => {
    expect(interruptions(42, false)).toEqual([]);
    const rules = interruptions(42, true);
    expect(rules).toEqual(interruptions(42, true));
    const dismissed = new Set<string>();
    for (const rule of rules) {
      if (rule.trigger.type !== 'steps') throw new Error('Expected touch-triggered card');
      const step = rule.trigger.afterSteps;
      expect(selectStepTriggeredPopup(rules, step - 1, dismissed)).toBeNull();
      expect(selectStepTriggeredPopup(rules, step, dismissed)).toEqual(rule);
      dismissed.add(rule.id);
      expect(selectStepTriggeredPopup(rules, step, dismissed)).toBeNull();
    }
  });
});
