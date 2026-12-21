import '../src/cloths';
import { mockData } from '../src/cloths/qq/mockData';
import {
  groups,
  initialSession,
  latest,
  menuItems,
  openSearch,
  people,
  send,
  stickerSets,
  toggleApplication,
} from '../src/cloths/qq/model';
import type { Props, Route } from '../src/cloths/qq/types';
import { getCloth, parseMagicClothUrl } from '../src/host/registry';
import { createMemoryStore } from '../src/void-kit/memoryStore';

const routes: Route[] = ['messages', 'add_friend', 'search', 'chat', 'contacts'];
describe('qq', () => {
  it.each(routes)('opens %s directly without host controls', (route) => {
    expect(getCloth('qq')?.defaultSeed).toBe(42);
    expect(
      parseMagicClothUrl('magiccloth://open/qq?seed=42&route=' + route + '&chrome=0'),
    ).toMatchObject({ clothId: 'qq', seed: 42, route, showChrome: false });
    const state = initialSession(42, route);
    expect(state.submitted).toBe(route === 'search');
    expect(state.homeTab).toBe(route === 'contacts' ? 2 : 0);
  });

  it('opens a fresh focused search from the group entry', () => {
    const update = jest.fn();
    const navigate = jest.fn();
    openSearch({ update, navigate } as unknown as Props, 2);
    expect(navigate).toHaveBeenCalledWith('search');
    expect(update).toHaveBeenCalledWith({ query: '', submitted: false, searchTab: 2 });
    expect(menuItems).toContain('加好友/群');
  });

  it('synchronizes the last bubble and deterministic time, and resets all sends', () => {
    const store = createMemoryStore((seed) => initialSession(seed, 'chat'), 42);
    const start = store.getState();
    expect(send(start, '  ')).toBe(start);
    store.setState((s) => send(s, ' 北风吹来 '));
    const text = latest(store.getState());
    expect(text.preview).toBe('北风吹来');
    expect(text.time_label).not.toBe(latest(start).time_label);
    store.setState((s) => send(s, stickerSets[2][1], true, 1));
    expect(latest(store.getState()).preview).toBe('[动画表情]');
    expect(latest(store.getState()).time_label).not.toBe(text.time_label);
    expect(store.getState().sent).toHaveLength(2);
    expect(store.getState().sent[1]).toMatchObject({ text: stickerSets[2][1], stickerIndex: 1 });
    expect(store.reset(42)).toEqual(start);
    expect(latest(send(store.getState(), '北风吹来'))).toEqual(text);
  });

  it('keeps group and friend requests independent across views', () => {
    const s = initialSession(42, 'contacts');
    const added = { ...s, ...toggleApplication(s, 'u0') };
    const both = { ...added, ...toggleApplication(added, 'g0') };
    expect(toggleApplication(both, 'u0').applications).toEqual(['g0']);
    expect(added.applications).toEqual(['u0']);
    expect(s.applications).toEqual([]);
  });

  it('uses synthetic identities and no remote or inline photo data', () => {
    expect(mockData.profile.handle).toMatch(/^QQ-虚构-\d{4}$/);
    const fixtures = JSON.stringify([mockData, people, groups, stickerSets]);
    expect(fixtures).not.toMatch(/https?:|data:image|@\w+\.\w+|(?<![#\da-f])\d{5,}(?![\da-f])/i);
    expect(mockData.messages[0].sender).toContain('海盐手帐研究社');
  });
});
