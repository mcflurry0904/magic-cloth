/**
 * Unified sudden-popup overlay for ad / update / permission interruptions.
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

export type PopupKind = 'ad' | 'update' | 'permission';

export type PopupTrigger =
  | { type: 'steps'; afterSteps: number }
  | { type: 'delay'; afterMs: number };

export interface PopupRule {
  id: string;
  kind: PopupKind;
  title: string;
  subtitle: string;
  ctaText: string;
  badgeText?: string;
  accentColor?: string;
  trigger: PopupTrigger;
  once?: boolean;
}

export function selectStepTriggeredPopup(
  rules: readonly PopupRule[],
  stepCount: number,
  dismissedIds: ReadonlySet<string>
): PopupRule | null {
  for (const rule of rules) {
    if (rule.trigger.type !== 'steps') {
      continue;
    }
    const once = rule.once !== false;
    if (once && dismissedIds.has(rule.id)) {
      continue;
    }
    if (stepCount >= rule.trigger.afterSteps) {
      return rule;
    }
  }
  return null;
}

export interface PopupOverlayProps {
  rules: readonly PopupRule[];
  stepCount: number;
  resetNonce: number;
  forcedPopupId?: string;
  onDismiss?: (popupId: string) => void;
  onAction?: (popupId: string) => void;
  onVisibilityChange?: (visible: boolean) => void;
}

export function PopupOverlay({
  rules,
  stepCount,
  resetNonce,
  forcedPopupId,
  onDismiss,
  onAction,
  onVisibilityChange,
}: PopupOverlayProps): React.JSX.Element | null {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const dismissedRef = useRef<Set<string>>(dismissedIds);
  dismissedRef.current = dismissedIds;
  const [activePopup, setActivePopup] = useState<PopupRule | null>(null);
  const visible = activePopup !== null;

  useLayoutEffect(() => {
    if (!visible || !onVisibilityChange) return;
    onVisibilityChange(true);
    return () => onVisibilityChange(false);
  }, [visible, onVisibilityChange]);

  useEffect(() => {
    const empty = new Set<string>();
    dismissedRef.current = empty;
    setDismissedIds(empty);
    if (forcedPopupId) {
      const forced = rules.find((r) => r.id === forcedPopupId) ?? rules[0] ?? null;
      setActivePopup(forced);
    } else {
      setActivePopup(null);
    }
  }, [resetNonce, forcedPopupId, rules]);

  useEffect(() => {
    if (activePopup) {
      return;
    }
    const triggered = selectStepTriggeredPopup(rules, stepCount, dismissedIds);
    if (triggered) {
      setActivePopup(triggered);
    }
  }, [rules, stepCount, dismissedIds, activePopup]);

  useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    for (const rule of rules) {
      if (rule.trigger.type !== 'delay') {
        continue;
      }
      if ((rule.once !== false) && dismissedRef.current.has(rule.id)) {
        continue;
      }
      const timer = setTimeout(() => {
        if ((rule.once !== false) && dismissedRef.current.has(rule.id)) {
          return;
        }
        setActivePopup((current) => current ?? rule);
      }, Math.max(0, rule.trigger.afterMs));
      timers.push(timer);
    }
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [rules, resetNonce]);

  if (!activePopup) {
    return null;
  }

  const accent = activePopup.accentColor ?? '#FF2D55';

  const handleDismiss = () => {
    const id = activePopup.id;
    const next = new Set(dismissedRef.current);
    next.add(id);
    dismissedRef.current = next;
    setDismissedIds(next);
    setActivePopup(null);
    onDismiss?.(id);
  };

  const handleAction = () => {
    const id = activePopup.id;
    onAction?.(id);
    handleDismiss();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={handleDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="关闭弹窗"
            testID="popup-close-btn"
            onPress={handleDismiss}
            style={styles.closeBtn}
          >
            <Text style={styles.closeIcon}>×</Text>
          </Pressable>

          <View style={[styles.badge, { backgroundColor: `${accent}18` }]}>
            <Text style={[styles.badgeText, { color: accent }]}>
              {activePopup.badgeText ?? (activePopup.kind === 'ad' ? '限时福利' : activePopup.kind === 'update' ? '版本更新' : '权限申请')}
            </Text>
          </View>

          <Text style={styles.title}>{activePopup.title}</Text>
          <Text style={styles.subtitle}>{activePopup.subtitle}</Text>

          <View style={[styles.banner, { backgroundColor: `${accent}14`, borderColor: `${accent}44` }]}>
            <Text style={[styles.bannerLabel, { color: accent }]}>
              {activePopup.kind === 'ad' ? '专属推荐活动 · 立即参与' : activePopup.kind === 'update' ? '优化流畅度与体验细节' : '仅在当前功能使用时申请'}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            testID="popup-cta-btn"
            onPress={handleAction}
            style={[styles.ctaBtn, { backgroundColor: accent }]}
          >
            <Text style={styles.ctaText}>{activePopup.ctaText}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeIcon: {
    fontSize: 20,
    lineHeight: 22,
    color: '#4B5563',
    fontWeight: '600',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 6,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  banner: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 18,
    alignItems: 'center',
  },
  bannerLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  ctaBtn: {
    width: '100%',
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
