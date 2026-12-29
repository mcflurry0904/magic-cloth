/**
 * Minimalist single-shell Magic Cloth Host container.
 * Supports cloth switching, Deep Link launching (magiccloth://open/<id>?seed=<n>),
 * and one-tap deterministic state reset.
 */

import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import '../cloths';
import { PopupOverlay } from '../void-kit/PopupOverlay';
import {
  getCloth,
  listCloths,
  parseMagicClothUrl,
  type MagicClothDefinition,
  type MagicClothProps,
  type ParsedDeepLink,
} from './registry';

export function HostShell(): React.JSX.Element {
  const cloths = useMemo(() => listCloths(), []);
  const [activeClothId, setActiveClothId] = useState<string | null>(null);
  const [seed, setSeed] = useState<number>(42);
  const [seedInput, setSeedInput] = useState<string>('42');
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [stepCount, setStepCount] = useState<number>(0);
  const [initialRoute, setInitialRoute] = useState<string | undefined>(undefined);
  const [forcedPopupId, setForcedPopupId] = useState<string | undefined>(undefined);
  const [showChrome, setShowChrome] = useState<boolean>(true);
  const [launch, setLaunch] = useState<MagicClothProps['launch']>();
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const openCloth = useCallback(
    (
      clothId: string,
      nextSeed?: number,
      options?: ParsedDeepLink
    ) => {
      const def = getCloth(clothId);
      if (!def) {
        return;
      }
      const resolvedSeed =
        typeof nextSeed === 'number' && Number.isFinite(nextSeed)
          ? Math.floor(nextSeed)
          : def.defaultSeed;
      setActiveClothId(def.id);
      setSeed(resolvedSeed);
      setSeedInput(String(resolvedSeed));
      setInitialRoute(options?.route ?? options?.page);
      setForcedPopupId(options?.popup);
      setShowChrome(options?.showChrome ?? true);
      setLaunch(clothId === 'playground' ? {
        theme: options?.theme,
        chaos: options?.chaos,
        showChrome: options?.showChrome ?? true,
      } : undefined);
      setStepCount(0);
      setResetNonce((n) => n + 1);
      setDrawerOpen(false);
    },
    []
  );

  const handleDeepLink = useCallback(
    (url: string | null) => {
      if (!url) return;
      const parsed = parseMagicClothUrl(url);
      if (parsed && getCloth(parsed.clothId)) {
        openCloth(parsed.clothId, parsed.seed, parsed);
      }
    },
    [openCloth]
  );

  useEffect(() => {
    let mounted = true;
    Linking.getInitialURL()
      .then((url) => {
        if (mounted) {
          handleDeepLink(url);
        }
      })
      .catch(() => {});

    const sub = Linking.addEventListener('url', (event) => {
      handleDeepLink(event.url);
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, [handleDeepLink]);

  const activeCloth: MagicClothDefinition | undefined = activeClothId
    ? getCloth(activeClothId)
    : undefined;

  const handleReset = useCallback(() => {
    const parsedSeed = Number.parseInt(seedInput, 10);
    const nextSeed = Number.isFinite(parsedSeed) ? parsedSeed : seed;
    setSeed(nextSeed);
    setSeedInput(String(nextSeed));
    setStepCount(0);
    setForcedPopupId(undefined);
    setResetNonce((n) => n + 1);
    setDrawerOpen(false);
  }, [seed, seedInput]);

  const handleStep = useCallback(() => {
    setStepCount((c) => c + 1);
  }, []);

  if (activeCloth) {
    const ClothComponent = activeCloth.Component;
    return (
      <View style={styles.fullScreen}>
        <StatusBar style="dark" />
        <ClothComponent
          key={`${activeCloth.id}-${seed}-${resetNonce}`}
          seed={seed}
          resetNonce={resetNonce}
          initialRoute={initialRoute}
          {...(launch && { launch })}
          onInteractionStep={handleStep}
        />

        <PopupOverlay
          rules={activeCloth.popups ?? []}
          stepCount={stepCount}
          resetNonce={resetNonce}
          forcedPopupId={forcedPopupId}
        />

        {showChrome && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="打开底座控制面板"
            testID="host-chrome-pill"
            onPress={() => setDrawerOpen(true)}
            style={styles.floatingPill}
          >
            <Text style={styles.floatingPillText}>布</Text>
          </Pressable>
        )}

        <Modal
          visible={drawerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setDrawerOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Magic Cloth 底座控制</Text>
              <Text style={styles.modalSub}>
                当前布匹：{activeCloth.name} ({activeCloth.id}) · 步数 {stepCount}
              </Text>

              <Text style={styles.label}>Seed（固定随机种子）</Text>
              <TextInput
                value={seedInput}
                onChangeText={setSeedInput}
                keyboardType="numeric"
                style={styles.input}
                placeholder="42"
              />

              <Pressable onPress={handleReset} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>一键重置当前布匹</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setDrawerOpen(false);
                  setActiveClothId(null);
                }}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>返回布匹切换列表</Text>
              </Pressable>

              <Pressable onPress={() => setDrawerOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>关闭面板</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.launcherSafe}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.launcherBody}>
        <Text style={styles.brandBadge}>AIR-GAPPED VOID CONTAINER</Text>
        <Text style={styles.launcherTitle}>Magic Cloth</Text>
        <Text style={styles.launcherSubtitle}>
          表面足以乱真，内里轻如空气 · 纯内存确定性运行底座
        </Text>

        <View style={styles.seedCard}>
          <Text style={styles.label}>全局启动 Seed</Text>
          <TextInput
            value={seedInput}
            onChangeText={(txt) => {
              setSeedInput(txt);
              const parsed = Number.parseInt(txt, 10);
              if (Number.isFinite(parsed)) {
                setSeed(parsed);
              }
            }}
            keyboardType="numeric"
            style={styles.input}
            placeholder="42"
          />
          <Text style={styles.hint}>
            Deep Link: magiccloth://open/&lt;id&gt;?seed={seed}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>已注册布匹 ({cloths.length})</Text>
        {cloths.map((cloth) => (
          <Pressable
            key={cloth.id}
            testID={`cloth-item-${cloth.id}`}
            onPress={() => openCloth(cloth.id, seed)}
            style={styles.clothCard}
          >
            <View style={styles.clothHeader}>
              <Text style={styles.clothName}>{cloth.name}</Text>
              <Text style={styles.clothId}>{cloth.id}</Text>
            </View>
            <Text style={styles.clothDesc}>{cloth.description}</Text>
            <Text style={styles.clothMeta}>
              v{cloth.version} · 默认 Seed {cloth.defaultSeed} · 弹窗规则{' '}
              {cloth.popups?.length ?? 0} 条
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  floatingPill: {
    position: 'absolute',
    right: 12,
    top: 52,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(17, 24, 39, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  floatingPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 16,
  },
  launcherSafe: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  launcherBody: {
    padding: 20,
    paddingTop: 32,
  },
  brandBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FF2D55',
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  launcherTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  launcherSubtitle: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 20,
  },
  seedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 22,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
    marginBottom: 10,
  },
  hint: {
    fontSize: 12,
    color: '#6B7280',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  clothCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  clothHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  clothName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  clothId: {
    fontSize: 12,
    color: '#6B7280',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  clothDesc: {
    fontSize: 13,
    color: '#4B5563',
    marginBottom: 8,
  },
  clothMeta: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  primaryBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  secondaryBtnText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#6B7280',
    fontSize: 13,
  },
});
