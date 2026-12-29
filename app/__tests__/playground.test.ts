import '../src/cloths';
import * as Linking from 'expo-linking';
import { layout, mount, nodes, touch } from '../__mocks__/mount';
import { HostShell } from '../src/host/HostShell';
import { getCloth, parseMagicClothUrl } from '../src/host/registry';
import { PopupOverlay, selectStepTriggeredPopup } from '../src/void-kit/PopupOverlay';
import { BurstLayer } from '../src/cloths/playground/components/BurstLayer';
import { useSurface } from '../src/cloths/playground/engine/surface';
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
    expect(start).toMatchObject({
      route,
      seed: 42,
      params: { theme: 'pool', chaos: '1' },
      showChrome: false,
    });
    expect(resolveRoute(start?.route)).toBe(route);
    expect(themeFor(start?.params?.theme).id).toBe('pool');
  });

  it('forwards custom strings to any cartridge and falls back safely', () => {
    for (const id of ['_template', 'demo_social', 'qq']) {
      expect(parseMagicClothUrl('magiccloth://open/' + id + '?theme=pool&chaos=1')).toEqual({
        clothId: id,
        params: { theme: 'pool', chaos: '1' },
      });
    }
    expect(resolveRoute('constructor')).toBe('hub');
    expect(themeFor('unknown').id).toBe('studio');
    expect(parseMagicClothUrl('magiccloth://open/playground?chaos=0')?.params?.chaos).toBe('0');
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

describe('host and toybox controllers', () => {
  it('keeps reserved fields out of params, including empty values, and tolerates bad links', () => {
    const prefix = 'magiccloth://open/custom?';
    expect(parseMagicClothUrl(prefix + 'seed=x&page=&route=&popup=&chrome=0')).toStrictEqual({
      clothId: 'custom',
      showChrome: false,
    });
    const result = parseMagicClothUrl(prefix + 'newKey=%E8%8A%B1%26%3D&flag&x=old&x=new&__proto__=ok');
    expect(result?.params).toEqual({ newKey: '花&=', flag: '', x: 'new', ['__proto__']: 'ok' });
    expect(parseMagicClothUrl(prefix + 'key=%FF')).toBeNull();
  });

  it('delivers params and chrome through HostShell and clears stale options on the next link', () => {
    const listener = jest.spyOn(Linking, 'addEventListener');
    const ui = mount(HostShell);
    try {
      ui.render();
      const open = listener.mock.calls[0][1];
      open({ url: 'magiccloth://open/qq?chrome=0&seed=17&page=chat&skin=blue' });
      const first = nodes(ui.render()).find((n) => n.type === getCloth('qq')!.Component)!;
      expect(first.props).toMatchObject({
        seed: 17,
        initialRoute: 'chat',
        params: { skin: 'blue' },
        showChrome: false,
      });
      open({ url: 'magiccloth://open/qq?route=messages' });
      const second = nodes(ui.render()).find((n) => n.type === first.type)!;
      expect(second.props.params).toBeUndefined();
      expect(second.props.showChrome).toBe(true);
      expect(second.key).not.toBe(first.key);
    } finally {
      ui.unmount();
      listener.mockRestore();
    }
  });

  it('leaves navigation uncounted, pauses only for a visible chaos card and resets cleanly', () => {
    const step = jest.fn();
    const cloth = getCloth('playground')!;
    const entry = (cloth.Component as React.FunctionComponent<any>)({
      seed: 42,
      resetNonce: 0,
      onInteractionStep: step,
      params: { theme: 'pool', chaos: '1' },
    }) as React.ReactElement<any, any>;
    const ui = mount(() => entry.type(entry.props));
    const panel = () => nodes(ui.render()).find((n) => n.props.open)!;
    const overlay = () => nodes(ui.render()).find((n) => n.type === PopupOverlay)!;
    const surface = () => nodes(ui.render()).find((n) => n.props.onTouchStart)!.props;
    const tap = () => {
      const area = surface();
      area.onTouchStart(touch(40, 88));
      area.onTouchEnd(touch(40, 88, 100));
    };
    surface().onLayout(layout(360, 600));
    tap();
    expect(step).not.toHaveBeenCalled();
    expect(panel().props.theme.id).toBe('pool');
    panel().props.open('whack');
    expect(overlay().props.stepCount).toBe(0);
    const threshold = overlay().props.rules[0].trigger.afterSteps;
    for (let i = 0; i < threshold; i++) tap();
    expect(step).toHaveBeenCalledTimes(threshold);
    expect(panel().props.paused).toBe(false);
    const popupProps = overlay().props;
    const popup = mount(() => PopupOverlay(popupProps));
    popup.render();
    const modal = popup.render();
    expect(panel().props.paused).toBe(true);
    nodes(modal)
      .find((n) => n.props.testID === 'popup-close-btn')!
      .props.onPress();
    popup.render();
    expect(panel().props.paused).toBe(false);
    const oldKey = panel().key;
    nodes(ui.render())
      .find((n) => n.props.accessibilityLabel === '复位')!
      .props.onPress();
    expect(panel().key).not.toBe(oldKey);
    expect(overlay().props.stepCount).toBe(0);
    popup.unmount();
    ui.unmount();
  });

  it('uses measured page offsets after relayout to emit local bursts', () => {
    const ref = { current: null as any };
    const ui = mount(() => (BurstLayer as any).render({ seed: 42, colors: [] }, ref));
    const layer = ui.render();
    for (const y of [27, 80]) {
      layer.props.ref.current = { measure: (cb: Function) => cb(0, 0, 300, 450, 11, y) };
      layer.props.onLayout();
      ref.current.fire(82, 180);
      const hits = nodes(ui.render()).filter((n) => n.props.hit);
      expect(hits[hits.length - 1].props.hit).toMatchObject({ x: 71, y: 180 - y });
    }
    ui.unmount();
  });

  it('uses fractional local layout dimensions and clamps collapsed surfaces', () => {
    let surface!: ReturnType<typeof useSurface>;
    const ui = mount(() => {
      surface = useSurface();
      return null;
    });
    ui.render();
    surface.onLayout(layout(287.5, 137.25));
    ui.render();
    expect(surface).toMatchObject({ ready: true, width: 287.5, height: 137.25 });
    surface.onLayout(layout(0, -10));
    ui.render();
    expect(surface).toMatchObject({ ready: false, width: 1, height: 1 });
    ui.unmount();
  });
});
