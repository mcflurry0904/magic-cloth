import '../src/cloths';
import { mount, nodes } from '../__mocks__/mount';
import {
  getCloth,
  listCloths,
  parseMagicClothUrl,
} from '../src/host/registry';
import {
  PopupOverlay,
  selectStepTriggeredPopup,
  type PopupRule,
} from '../src/void-kit/PopupOverlay';

describe('PopupOverlay & Cloth Registry', () => {
  it('selects step-triggered popup once threshold is reached and respects dismissal', () => {
    const rules: PopupRule[] = [
      {
        id: 'ad-1',
        kind: 'ad',
        title: '限时福利',
        subtitle: '测试广告弹窗',
        ctaText: '立即领取',
        trigger: { type: 'steps', afterSteps: 3 },
        once: true,
      },
    ];

    expect(selectStepTriggeredPopup(rules, 2, new Set())).toBeNull();
    expect(selectStepTriggeredPopup(rules, 3, new Set())?.id).toBe('ad-1');
    expect(selectStepTriggeredPopup(rules, 4, new Set(['ad-1']))).toBeNull();
  });

  it('registers _template and demo_social cloths in registry', () => {
    const cloths = listCloths();
    expect(cloths.some((c) => c.id === '_template')).toBe(true);
    expect(cloths.some((c) => c.id === 'demo_social')).toBe(true);
    const tpl = getCloth('_template');
    expect(tpl?.defaultSeed).toBe(42);
    expect(tpl?.popups?.length).toBeGreaterThanOrEqual(1);
    const demo = getCloth('demo_social');
    expect(demo?.defaultSeed).toBe(42);
    expect(demo?.popups?.length).toBeGreaterThanOrEqual(1);
  });

  it('parses magiccloth://open/<id>?seed=<n>&route=<route> deep links', () => {
    expect(parseMagicClothUrl('magiccloth://open/_template?seed=77&page=detail&chrome=0')).toEqual({
      clothId: '_template',
      seed: 77,
      route: 'detail',
      page: 'detail',
      showChrome: false,
    });
    expect(parseMagicClothUrl('magiccloth://open/demo_social?seed=42&route=profile&chrome=0')).toEqual({
      clothId: 'demo_social',
      seed: 42,
      route: 'profile',
      page: 'profile',
      showChrome: false,
    });
    expect(parseMagicClothUrl('magiccloth://open/demo_social?seed=42')).toEqual({
      clothId: 'demo_social',
      seed: 42,
    });
    expect(parseMagicClothUrl('https://not-a-deep-link.example')).toBeNull();
  });

  it('keeps remaining delay timers intact when another popup is dismissed', () => {
    jest.useFakeTimers();
    try {
      const rules: PopupRule[] = [
        {
          id: 'step-1',
          kind: 'ad',
          title: '步数弹窗',
          subtitle: '步数触发',
          ctaText: '好',
          trigger: { type: 'steps', afterSteps: 1 },
          once: true,
        },
        {
          id: 'delay-1',
          kind: 'update',
          title: '延时弹窗一',
          subtitle: '1000ms 触发',
          ctaText: '好',
          trigger: { type: 'delay', afterMs: 1000 },
          once: true,
        },
        {
          id: 'delay-2',
          kind: 'permission',
          title: '延时弹窗二',
          subtitle: '1500ms 触发',
          ctaText: '好',
          trigger: { type: 'delay', afterMs: 1500 },
          once: true,
        },
      ];
      let stepCount = 0;
      const ui = mount(() => PopupOverlay({ rules, stepCount, resetNonce: 0 }));
      const title = () => {
        const root = ui.render();
        return nodes(root).find((n) => n.props.testID === 'popup-cta-btn')
          ? nodes(root).find((n) => typeof n.props.children === 'string' && n.props.children.includes('弹窗'))?.props.children
          : null;
      };

      expect(title()).toBeNull();
      jest.advanceTimersByTime(700);
      expect(title()).toBeNull();

      stepCount = 1;
      ui.render();
      expect(title()).toBe('步数弹窗');
      nodes(ui.render())
        .find((n) => n.props.testID === 'popup-close-btn')!
        .props.onPress();
      expect(title()).toBeNull();

      // Only 300ms remaining for delay-1 (total 1000ms since mount)
      jest.advanceTimersByTime(300);
      expect(title()).toBe('延时弹窗一');
      nodes(ui.render())
        .find((n) => n.props.testID === 'popup-close-btn')!
        .props.onPress();
      expect(title()).toBeNull();

      // Only 500ms remaining for delay-2 (total 1500ms since mount)
      jest.advanceTimersByTime(500);
      expect(title()).toBe('延时弹窗二');
      nodes(ui.render())
        .find((n) => n.props.testID === 'popup-close-btn')!
        .props.onPress();
      expect(title()).toBeNull();

      ui.unmount();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });
});
