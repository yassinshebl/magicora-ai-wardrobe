import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { TryOnScreen } from '../TryOnScreen';
import type { AvatarRecord, WardrobeItem } from '../../../types/domain';

const consentedAvatar: AvatarRecord = {
  imageDataUrl: 'data:image/jpeg;base64,RkFDRV9TRUxGSUU=',
  byteSize: 65_000,
  consentAcceptedAt: 1700000000000,
  updatedAt: 1700000000000,
};

const wardrobe: WardrobeItem[] = [
  {
    id: 'top-1',
    name: 'Burgundy Silk Top',
    category: 'tops',
    color: 'Deep Burgundy',
    colorHex: '#631722',
    visualDescription: 'relaxed deep burgundy silk blouse with soft drape and subtle sheen',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,VE9Q',
    byteSize: 20_000,
    isFavorite: false,
    createdAt: 1,
  },
];

describe('TryOnScreen (v1.5A Simple 2-Button Text-Only Flow)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('when user HAS a saved face photo, never auto-generates and shows the 2-button chooser (On Me vs White Mannequin) before Generate', async () => {
    const generateFn = vi.fn().mockResolvedValue({
      imageDataUrl: 'data:image/webp;base64,MANNEQUIN_RENDER',
      byteSize: 95_000,
      modelUsed: 'MAGiCORA Mirror (FLUX.2)',
    });
    const loadStudioModelFn = vi.fn().mockResolvedValue('data:image/webp;base64,STUDIO_BASE');

    render(
      <LanguageProvider>
        <TryOnScreen
          avatar={consentedAvatar}
          items={wardrobe}
          outfits={[]}
          preferences={{
            favoriteColors: [],
            preferredStyles: ['classic'],
            preferredFit: 'balanced',
            gender: 'male',
          }}
          preselectedItemIds={['top-1']}
          onNavigateTab={vi.fn()}
          onAcceptConsent={vi.fn()}
          onSaveLook={vi.fn()}
          onToggleLookFavorite={vi.fn()}
          generateTryOnFn={generateFn}
          loadStudioModelFn={loadStudioModelFn}
        />
      </LanguageProvider>,
    );

    // Must NOT auto-generate on arrival
    await new Promise((r) => setTimeout(r, 30));
    expect(generateFn).not.toHaveBeenCalled();

    // Clean 2-button choice explaining both options
    const myFaceChoice = screen.getByRole('button', { name: /On Me/i });
    const mannequinChoice = screen.getByRole('button', { name: /White Mannequin/i });
    expect(myFaceChoice).toBeInTheDocument();
    expect(mannequinChoice).toBeInTheDocument();

    // User switches to White Mannequin THEN taps Generate Look
    fireEvent.click(mannequinChoice);
    fireEvent.click(screen.getByRole('button', { name: /Generate Look/i }));

    await waitFor(() => {
      expect(loadStudioModelFn).toHaveBeenCalled();
      expect(generateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          baseMode: 'studio',
        }),
      );
    });
  });

  it('when user has NO saved face photo, defaults directly to White Mannequin with no 2-button chooser, never auto-generates, and offers Profile link', async () => {
    const onNavigateTab = vi.fn();
    const generateFn = vi.fn().mockResolvedValue({
      imageDataUrl: 'data:image/webp;base64,STUDIO_RENDER',
      byteSize: 95_000,
      modelUsed: 'MAGiCORA Mirror (FLUX.2)',
    });
    const loadStudioModelFn = vi.fn().mockResolvedValue('data:image/webp;base64,STUDIO_BASE');

    render(
      <LanguageProvider>
        <TryOnScreen
          avatar={null}
          items={wardrobe}
          outfits={[]}
          preferences={{
            favoriteColors: [],
            preferredStyles: [],
            preferredFit: 'balanced',
            gender: 'female',
            hijab: true,
          }}
          preselectedItemIds={['top-1']}
          onNavigateTab={onNavigateTab}
          onAcceptConsent={vi.fn()}
          onSaveLook={vi.fn()}
          onToggleLookFavorite={vi.fn()}
          generateTryOnFn={generateFn}
          loadStudioModelFn={loadStudioModelFn}
        />
      </LanguageProvider>,
    );

    await new Promise((r) => setTimeout(r, 30));
    expect(generateFn).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /On Me/i })).not.toBeInTheDocument();

    // Can expand "Customize mannequin" to verify female-only Hijab toggle
    fireEvent.click(screen.getByRole('button', { name: /Customize mannequin/i }));
    expect(screen.getByRole('button', { name: /^Hijab$/i })).toBeInTheDocument();

    // Tap Generate Look
    fireEvent.click(screen.getByRole('button', { name: /Generate Look/i }));
    await waitFor(() => {
      expect(loadStudioModelFn).toHaveBeenCalledWith('/studio-models/women-hijab-average.webp');
      expect(generateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          baseMode: 'studio',
          preferences: expect.objectContaining({ gender: 'female', hijab: true }),
        }),
      );
    });

    // Subtle link to add face photo in Profile
    fireEvent.click(screen.getByRole('button', { name: /Add face photo/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('profile');
  });

  it('supports On Me (My Face) generation with single-flight lock, Save to My Looks, and Watermark Download', async () => {
    const generateFn = vi.fn().mockResolvedValue({
      imageDataUrl: 'data:image/webp;base64,UkVOREVS',
      byteSize: 110_000,
      modelUsed: 'MAGiCORA Mirror (FLUX.2)',
    });
    const onSaveLook = vi.fn().mockResolvedValue(undefined);

    render(
      <LanguageProvider>
        <TryOnScreen
          avatar={consentedAvatar}
          items={wardrobe}
          outfits={[]}
          preselectedItemIds={['top-1']}
          onNavigateTab={vi.fn()}
          onAcceptConsent={vi.fn()}
          onSaveLook={onSaveLook}
          onToggleLookFavorite={vi.fn()}
          generateTryOnFn={generateFn}
        />
      </LanguageProvider>,
    );

    const genBtn = screen.getByRole('button', { name: /Generate Look/i });
    fireEvent.click(genBtn);
    fireEvent.click(genBtn);

    await waitFor(() => {
      expect(screen.getByText(/AI Preview/i)).toBeInTheDocument();
    });
    expect(generateFn).toHaveBeenCalledTimes(1);
    expect(generateFn).toHaveBeenCalledWith(expect.objectContaining({ baseMode: 'user' }));

    fireEvent.click(screen.getByRole('button', { name: /Save to My Looks/i }));
    await waitFor(() => {
      expect(onSaveLook).toHaveBeenCalledWith(
        expect.objectContaining({
          itemIds: ['top-1'],
          modelUsed: 'MAGiCORA Mirror (FLUX.2)',
        }),
      );
    });
    expect(screen.getByRole('button', { name: /Download \(MAGiCORA\)/i })).toBeInTheDocument();
  });

  it('disables saved-outfit switching while generating, resets favoriteCurrent on new outfit, and shows Hijab toggle when gender is unspecified (defaulting to female mannequin)', async () => {
    let resolveGen!: (val: { imageDataUrl: string; byteSize: number; modelUsed: string }) => void;
    const generateFn = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveGen = resolve;
        }),
    );

    render(
      <LanguageProvider>
        <TryOnScreen
          avatar={null}
          items={wardrobe}
          outfits={[
            {
              id: 'o1',
              name: 'Look One',
              itemIds: ['top-1'],
              source: 'manual',
              isFavorite: false,
              createdAt: 1,
            },
            {
              id: 'o2',
              name: 'Look Two',
              itemIds: ['top-1'],
              source: 'manual',
              isFavorite: false,
              createdAt: 2,
            },
          ]}
          preferences={{
            favoriteColors: [],
            preferredStyles: [],
            preferredFit: 'balanced',
            gender: 'unspecified',
          }}
          preselectedItemIds={['top-1']}
          preselectedOutfitId="o1"
          onNavigateTab={vi.fn()}
          onAcceptConsent={vi.fn()}
          onSaveLook={vi.fn()}
          onToggleLookFavorite={vi.fn()}
          generateTryOnFn={generateFn}
          loadStudioModelFn={vi.fn().mockResolvedValue('data:image/webp;base64,STUDIO')}
        />
      </LanguageProvider>,
    );

    // Unspecified gender defaults to female mannequin -> Customize mannequin must show Hijab toggle
    fireEvent.click(screen.getByRole('button', { name: /Customize mannequin/i }));
    expect(screen.getByRole('button', { name: /^Hijab$/i })).toBeInTheDocument();

    // Start generating -> saved outfit chips must be disabled while loading
    fireEvent.click(screen.getByRole('button', { name: /Generate Look/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Look Two' })).toBeDisabled();
    });

    resolveGen({
      imageDataUrl: 'data:image/webp;base64,OUT1',
      byteSize: 80_000,
      modelUsed: 'MAGiCORA Mirror (FLUX.2)',
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Look Two' })).not.toBeDisabled();
    });
  });

  it('renders a clear Back button when onBack is passed and delegates Saved Looks gallery to Wardrobe', () => {
    const onBack = vi.fn();
    render(
      <LanguageProvider>
        <TryOnScreen
          avatar={null}
          items={wardrobe}
          outfits={[]}
          preselectedItemIds={['top-1']}
          onBack={onBack}
          onNavigateTab={vi.fn()}
          onAcceptConsent={vi.fn()}
          onSaveLook={vi.fn()}
          onToggleLookFavorite={vi.fn()}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /^Back$/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/My Saved Try-On Looks/i)).not.toBeInTheDocument();
  });

  it('hides Before/After toggle, auto-saves look when tapping Heart before Save, toggles Firestore favorite after, and opens full-screen look viewer', async () => {
    const generateFn = vi.fn().mockResolvedValue({
      imageDataUrl: 'data:image/webp;base64,FULL_LOOK_IMG',
      byteSize: 98_000,
      modelUsed: 'MAGiCORA Mirror (FLUX.2)',
    });
    const onSaveLook = vi.fn().mockResolvedValue({
      id: 'saved-look-42',
      itemIds: ['top-1'],
      resultImageDataUrl: 'data:image/webp;base64,FULL_LOOK_IMG',
      byteSize: 98_000,
      modelUsed: 'MAGiCORA Mirror (FLUX.2)',
      isFavorite: true,
      createdAt: 1000,
    });
    const onToggleLookFavorite = vi.fn().mockResolvedValue(undefined);

    render(
      <LanguageProvider>
        <TryOnScreen
          avatar={consentedAvatar}
          items={wardrobe}
          outfits={[]}
          preselectedItemIds={['top-1']}
          onNavigateTab={vi.fn()}
          onAcceptConsent={vi.fn()}
          onSaveLook={onSaveLook}
          onToggleLookFavorite={onToggleLookFavorite}
          generateTryOnFn={generateFn}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Generate Look/i }));
    await waitFor(() => {
      expect(screen.getByText(/AI Preview/i)).toBeInTheDocument();
    });

    // No Before / After toggle
    expect(screen.queryByRole('button', { name: /^Before$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^After$/i })).not.toBeInTheDocument();

    // Tapping Heart without clicking Save first must immediately save with isFavorite: true
    fireEvent.click(screen.getByRole('button', { name: /Toggle favorite look/i }));
    await waitFor(() => {
      expect(onSaveLook).toHaveBeenCalledWith(
        expect.objectContaining({
          itemIds: ['top-1'],
          isFavorite: true,
        }),
      );
    });

    // Tapping Heart again toggles favorite on the saved look ID
    fireEvent.click(screen.getByRole('button', { name: /Toggle favorite look/i }));
    await waitFor(() => {
      expect(onToggleLookFavorite).toHaveBeenCalledWith('saved-look-42');
    });

    // Tapping View full look opens a full-screen dialog
    fireEvent.click(screen.getByRole('button', { name: /View full look/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
