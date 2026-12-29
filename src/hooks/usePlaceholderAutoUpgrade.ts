import { useEffect, useRef } from 'react';
import type { WardrobeItem } from '../types/domain';
import { isCategoryPlaceholderDataUrl } from '../utils/categoryPlaceholder';
import { generateStudioCatalogCard } from '../services/ai/studioCatalogService';
import { getStudioCardWorkerConfig } from '../services/settings/settingsStorage';

interface UsePlaceholderAutoUpgradeOptions {
  enabled: boolean;
  items: WardrobeItem[];
  onUpdateItem: (
    itemId: string,
    patch: Partial<Omit<WardrobeItem, 'id' | 'createdAt'>>,
  ) => Promise<void>;
  generateCardFn?: typeof generateStudioCatalogCard;
}

/**
 * Quietly upgrades saved category placeholder wardrobe cards from prior sessions
 * into full Studio Illustrations in the background when the user opens MAGiCORA.
 * Safe under React StrictMode and live Firestore/state updates; stops immediately
 * on the first Worker error or daily limit so it never spams.
 */
export function usePlaceholderAutoUpgrade({
  enabled,
  items,
  onUpdateItem,
  generateCardFn = generateStudioCatalogCard,
}: UsePlaceholderAutoUpgradeOptions): void {
  const sessionStartedAtRef = useRef(Date.now());
  const mountedRef = useRef(true);
  const attemptedRef = useRef<Set<string>>(new Set());
  const haltedRef = useRef(false);
  const runningRef = useRef(false);
  const latestItemsRef = useRef(items);
  const onUpdateItemRef = useRef(onUpdateItem);
  const generateCardFnRef = useRef(generateCardFn);

  latestItemsRef.current = items;
  onUpdateItemRef.current = onUpdateItem;
  generateCardFnRef.current = generateCardFn;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled || haltedRef.current || runningRef.current) return;
    if (!getStudioCardWorkerConfig().url) return;

    const findNextCandidate = (): WardrobeItem | undefined =>
      latestItemsRef.current.find(
        (item) =>
          item.createdAt < sessionStartedAtRef.current &&
          isCategoryPlaceholderDataUrl(item.imageDataUrl) &&
          !attemptedRef.current.has(item.id),
      );

    if (!findNextCandidate()) return;

    runningRef.current = true;

    void (async () => {
      try {
        while (mountedRef.current && !haltedRef.current) {
          const item = findNextCandidate();
          if (!item) break;

          attemptedRef.current.add(item.id);
          const fallbackDesc = `${item.color ? `${item.color} ` : ''}${item.name} (${item.category})`.trim();
          const card = await generateCardFnRef
            .current({
              visualDescription: item.visualDescription?.trim() || fallbackDesc,
              category: item.category,
              color: item.color,
              colorHex: item.colorHex,
            })
            .catch(() => null);

          if (!mountedRef.current) break;
          if (!card) {
            haltedRef.current = true;
            break;
          }

          try {
            await onUpdateItemRef.current(item.id, {
              imageDataUrl: card.dataUrl,
              byteSize: card.byteSize,
            });
          } catch {
            // Ignore transient update failure; item stays cleanly as placeholder
          }
        }
      } finally {
        runningRef.current = false;
      }
    })();
  }, [enabled, items]);
}
