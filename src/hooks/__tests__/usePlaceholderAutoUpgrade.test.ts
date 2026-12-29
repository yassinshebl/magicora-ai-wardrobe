import { StrictMode, createElement, useState } from 'react';
import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WardrobeItem } from '../../types/domain';
import { createCategoryPlaceholder } from '../../utils/categoryPlaceholder';
import { setRuntimeStudioCardWorker } from '../../services/settings/settingsStorage';
import { usePlaceholderAutoUpgrade } from '../usePlaceholderAutoUpgrade';

function Harness({
  initialItems,
  generateCardFn,
  onUpdated,
}: {
  initialItems: WardrobeItem[];
  generateCardFn: (params: {
    visualDescription: string;
    category: WardrobeItem['category'];
  }) => Promise<{ dataUrl: string; byteSize: number } | null>;
  onUpdated?: (id: string, dataUrl: string) => void;
}) {
  const [items, setItems] = useState<WardrobeItem[]>(initialItems);

  usePlaceholderAutoUpgrade({
    enabled: true,
    items,
    generateCardFn,
    onUpdateItem: async (itemId, patch) => {
      setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
      if (patch.imageDataUrl) {
        onUpdated?.(itemId, patch.imageDataUrl);
      }
    },
  });

  return createElement('div', { 'data-testid': 'count' }, items.length);
}

describe('usePlaceholderAutoUpgrade', () => {
  beforeEach(() => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'secret',
    });
  });

  it('upgrades multiple placeholders sequentially even under StrictMode and live items state updates, while skipping newly created same-session items', async () => {
    const ph1 = createCategoryPlaceholder('jackets');
    const ph2 = createCategoryPlaceholder('skirts');
    const phNew = createCategoryPlaceholder('tops');
    const pastTs = Date.now() - 60_000;
    const futureTs = Date.now() + 60_000;

    const initialItems: WardrobeItem[] = [
      {
        id: 'real-1',
        name: 'White Tee',
        category: 'tops',
        color: 'White',
        styleTags: ['casual'],
        imageDataUrl: 'data:image/webp;base64,REAL_IMG',
        byteSize: 40_000,
        isFavorite: false,
        createdAt: pastTs,
      },
      {
        id: 'ph-1',
        name: 'Burgundy Leather Jacket',
        category: 'jackets',
        color: 'Deep Burgundy',
        colorHex: '#631722',
        visualDescription: 'cropped deep burgundy faux leather biker jacket with silver asymmetrical zipper',
        styleTags: ['chic'],
        imageDataUrl: ph1.dataUrl,
        byteSize: ph1.byteSize,
        isFavorite: false,
        createdAt: pastTs,
      },
      {
        id: 'ph-2',
        name: 'Plaid Pleated Skirt',
        category: 'skirts',
        color: 'Black',
        styleTags: ['classic'],
        imageDataUrl: ph2.dataUrl,
        byteSize: ph2.byteSize,
        isFavorite: false,
        createdAt: pastTs,
      },
      {
        id: 'ph-new',
        name: 'Just Saved Placeholder',
        category: 'tops',
        color: 'Beige',
        styleTags: ['minimal'],
        imageDataUrl: phNew.dataUrl,
        byteSize: phNew.byteSize,
        isFavorite: false,
        createdAt: futureTs,
      },
    ];

    const upgraded: Array<{ id: string; url: string }> = [];
    const generateCardFn = vi
      .fn()
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,UP_1', byteSize: 55_000 })
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,UP_2', byteSize: 52_000 });

    render(
      createElement(
        StrictMode,
        null,
        createElement(Harness, {
          initialItems,
          generateCardFn,
          onUpdated: (id, url) => upgraded.push({ id, url }),
        }),
      ),
    );

    await waitFor(() => {
      expect(upgraded).toEqual([
        { id: 'ph-1', url: 'data:image/webp;base64,UP_1' },
        { id: 'ph-2', url: 'data:image/webp;base64,UP_2' },
      ]);
    });
    expect(generateCardFn).toHaveBeenCalledTimes(2);
    expect(generateCardFn).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        visualDescription: 'cropped deep burgundy faux leather biker jacket with silver asymmetrical zipper',
        color: 'Deep Burgundy',
        colorHex: '#631722',
      }),
    );
  });

  it('stops immediately for the session if the Worker returns null (daily limit / offline)', async () => {
    const ph1 = createCategoryPlaceholder('tops');
    const ph2 = createCategoryPlaceholder('pants');
    const pastTs = Date.now() - 60_000;
    const initialItems: WardrobeItem[] = [
      {
        id: 'ph-1',
        name: 'Item One',
        category: 'tops',
        color: 'White',
        styleTags: ['minimal'],
        imageDataUrl: ph1.dataUrl,
        byteSize: ph1.byteSize,
        isFavorite: false,
        createdAt: pastTs,
      },
      {
        id: 'ph-2',
        name: 'Item Two',
        category: 'pants',
        color: 'Black',
        styleTags: ['classic'],
        imageDataUrl: ph2.dataUrl,
        byteSize: ph2.byteSize,
        isFavorite: false,
        createdAt: pastTs,
      },
    ];

    const generateCardFn = vi.fn().mockResolvedValue(null);
    const onUpdated = vi.fn();

    render(
      createElement(Harness, {
        initialItems,
        generateCardFn,
        onUpdated,
      }),
    );

    await waitFor(() => {
      expect(generateCardFn).toHaveBeenCalledTimes(1);
    });
    await new Promise((r) => setTimeout(r, 30));
    expect(generateCardFn).toHaveBeenCalledTimes(1);
    expect(onUpdated).not.toHaveBeenCalled();
  });
});
