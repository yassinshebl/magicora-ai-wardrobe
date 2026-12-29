import { describe, it, expect, beforeEach } from 'vitest';
import { createLocalDemoRepository } from '../localDemoRepository';

describe('LocalDemoRepository CRUD contracts', () => {
  const uid = 'demo-user-1';

  beforeEach(() => {
    localStorage.clear();
  });

  it('saves and retrieves user profile and avatar lifecycle', async () => {
    const repo = createLocalDemoRepository();

    await repo.saveProfile(uid, {
      uid,
      displayName: 'Yassin',
      email: 'yassin@demo.local',
      language: 'en',
      onboardingCompleted: true,
      preferences: {
        favoriteColors: ['Burgundy', 'Beige'],
        preferredStyles: ['classic'],
        preferredFit: 'tailored',
      },
      updatedAt: Date.now(),
    });

    const loaded = await repo.getProfile(uid);
    expect(loaded?.displayName).toBe('Yassin');
    expect(loaded?.preferences.favoriteColors).toEqual(['Burgundy', 'Beige']);

    await repo.saveAvatar(uid, {
      imageDataUrl: 'data:image/webp;base64,AAAA',
      byteSize: 12345,
      consentAcceptedAt: Date.now(),
      updatedAt: Date.now(),
    });
    expect((await repo.getAvatar(uid))?.byteSize).toBe(12345);

    await repo.deleteAvatar(uid);
    expect(await repo.getAvatar(uid)).toBeNull();
  });

  it('handles wardrobe items, outfits, try-on looks, and style memory', async () => {
    const repo = createLocalDemoRepository();

    const item = await repo.addWardrobeItem(uid, {
      name: 'Burgundy Blazer',
      category: 'jackets',
      color: 'Burgundy',
      styleTags: ['classic'],
      imageDataUrl: 'data:image/webp;base64,BBBB',
      byteSize: 22000,
      isFavorite: false,
    });

    expect(item.id).toBeTruthy();
    expect(await repo.listWardrobe(uid)).toHaveLength(1);

    await repo.updateWardrobeItem(uid, item.id, { isFavorite: true, name: 'Tailored Blazer' });
    const updatedList = await repo.listWardrobe(uid);
    expect(updatedList[0].isFavorite).toBe(true);
    expect(updatedList[0].name).toBe('Tailored Blazer');

    const outfit = await repo.saveOutfit(uid, {
      name: 'Evening Classic',
      itemIds: [item.id],
      source: 'manual',
      isFavorite: false,
    });
    await repo.toggleOutfitFavorite(uid, outfit.id, true);
    expect((await repo.listOutfits(uid))[0].isFavorite).toBe(true);

    const look = await repo.saveLook(uid, {
      outfitId: outfit.id,
      itemIds: [item.id],
      resultImageDataUrl: 'data:image/webp;base64,CCCC',
      byteSize: 45000,
      modelUsed: 'gemini-nano-banana-2.1',
      isFavorite: true,
    });
    expect(await repo.listLooks(uid)).toHaveLength(1);
    await repo.deleteLook(uid, look.id);
    expect(await repo.listLooks(uid)).toHaveLength(0);

    await repo.addStyleMemory(uid, {
      action: 'love',
      itemIds: [item.id],
      mood: 'elegant',
    });
    expect(await repo.listStyleMemory(uid, 20)).toHaveLength(1);
    await repo.clearStyleMemory(uid);
    expect(await repo.listStyleMemory(uid, 20)).toHaveLength(0);

    await repo.deleteWardrobeItem(uid, item.id);
    expect(await repo.listWardrobe(uid)).toHaveLength(0);
  });
});
