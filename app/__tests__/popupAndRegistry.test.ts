import '../src/cloths';
import {
  getCloth,
  listCloths,
  parseMagicClothUrl,
} from '../src/host/registry';
import {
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
});
