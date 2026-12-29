import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { WardrobeScreen } from '../WardrobeScreen';
import { setApiKey } from '../../../services/settings/settingsStorage';
import { isCategoryPlaceholderDataUrl } from '../../../utils/categoryPlaceholder';
import type { WardrobeItem } from '../../../types/domain';
import * as compression from '../../../utils/imageCompression';

const sampleItems: WardrobeItem[] = [
  {
    id: 'item-1',
    name: 'Cream Silk Blouse',
    category: 'tops',
    color: 'Beige',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,AAAA',
    byteSize: 42_000,
    isFavorite: true,
    createdAt: 100,
  },
  {
    id: 'item-2',
    name: 'Burgundy Wool Coat',
    category: 'jackets',
    color: 'Burgundy',
    styleTags: ['vintage'],
    imageDataUrl: 'data:image/webp;base64,BBBB',
    byteSize: 51_000,
    isFavorite: false,
    createdAt: 200,
  },
];

describe('WardrobeScreen (v1.4 Unified Studio-Card Add Clothes)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders empty state and Add Clothes button when wardrobe is empty', () => {
    render(
      <LanguageProvider>
        <WardrobeScreen
          items={[]}
          onAddItem={vi.fn()}
          onUpdateItem={vi.fn()}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText(/waiting for its first pieces/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Clothes/i })).toBeInTheDocument();
  });

  it('combines category chips and favorites-only filter accurately', () => {
    render(
      <LanguageProvider>
        <WardrobeScreen
          items={sampleItems}
          onAddItem={vi.fn()}
          onUpdateItem={vi.fn()}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText('Cream Silk Blouse')).toBeInTheDocument();
    expect(screen.getByText('Burgundy Wool Coat')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Jackets' }));
    expect(screen.queryByText('Cream Silk Blouse')).not.toBeInTheDocument();
    expect(screen.getByText('Burgundy Wool Coat')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Favorites$/i }));
    expect(screen.queryByText('Burgundy Wool Coat')).not.toBeInTheDocument();
    expect(screen.getByText(/No pieces match this filter/i)).toBeInTheDocument();
  });

  it('opens piece detail modal to update or delete an item', async () => {
    const onUpdateItem = vi.fn().mockResolvedValue(undefined);
    const onDeleteItem = vi.fn().mockResolvedValue(undefined);

    render(
      <LanguageProvider>
        <WardrobeScreen
          items={sampleItems}
          onAddItem={vi.fn()}
          onUpdateItem={onUpdateItem}
          onDeleteItem={onDeleteItem}
          onToggleFavorite={vi.fn()}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByText('Cream Silk Blouse'));
    const nameInput = screen.getByDisplayValue('Cream Silk Blouse');
    fireEvent.change(nameInput, { target: { value: 'Ivory Satin Blouse' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(onUpdateItem).toHaveBeenCalledWith(
        'item-1',
        expect.objectContaining({ name: 'Ivory Satin Blouse' }),
      );
    });
  });

  it('runs unified Photo -> Checklist (0 cards generated yet) -> Missing piece -> Studio Cards -> Redraw -> Finish & Save', async () => {
    setApiKey('AIzaMockKey');
    vi.spyOn(compression, 'compressImageFile').mockResolvedValue({
      dataUrl: 'data:image/webp;base64,CLOSET_PHOTO',
      mimeType: 'image/webp',
      byteSize: 48_000,
      width: 900,
      height: 1200,
    });

    const onAddItem = vi.fn().mockResolvedValue(sampleItems[0]);
    const onDetectFromPhoto = vi
      .fn()
      .mockResolvedValueOnce([
        {
          suggestedName: 'Black Ribbed Turtleneck',
          category: 'tops' as const,
          primaryColor: 'Black',
          styleTags: ['classic'],
          visualDescription: 'fitted black ribbed long-sleeve turtleneck sweater',
        },
        {
          suggestedName: 'Plaid Pleated Skirt',
          category: 'skirts' as const,
          primaryColor: 'Black and Grey',
          styleTags: ['chic'],
          visualDescription: 'black and grey plaid pleated midi skirt',
        },
      ])
      .mockResolvedValueOnce([
        {
          suggestedName: 'Burgundy Leather Jacket',
          category: 'jackets' as const,
          primaryColor: 'Burgundy',
          styleTags: ['chic'],
          visualDescription: 'deep burgundy faux leather biker jacket',
        },
      ]);

    const onGenerateStudioCard = vi
      .fn()
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_1', byteSize: 44_000 })
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_2', byteSize: 46_000 })
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_3', byteSize: 49_000 })
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_1_REDRAWN', byteSize: 45_000 });

    render(
      <LanguageProvider>
        <WardrobeScreen
          items={[]}
          onAddItem={onAddItem}
          onUpdateItem={vi.fn()}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
          onDetectFromPhoto={onDetectFromPhoto}
          onGenerateStudioCard={onGenerateStudioCard}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add Clothes/i }));

    // Unified flow: clearly states 15-piece limit; no Single vs Split tabs; no Crop button
    expect(screen.getByText(/up to 15 pieces/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Single Pieces/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Split Full Outfit/i })).not.toBeInTheDocument();

    // Upload a photo -> enters Step 1 Checklist with 0 Studio Cards generated yet
    const photoInput = document.querySelector('input[data-testid="unified-photo-input"]') as HTMLInputElement;
    fireEvent.change(photoInput, {
      target: { files: [new File(['closet'], 'closet.jpg', { type: 'image/jpeg' })] },
    });

    await waitFor(() => {
      expect(screen.getByDisplayValue('Black Ribbed Turtleneck')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Plaid Pleated Skirt')).toBeInTheDocument();
    });
    expect(onGenerateStudioCard).not.toHaveBeenCalled();

    // Compact tags: all 14 style buttons hidden until "Edit tags" is tapped
    expect(screen.queryByRole('button', { name: /^Streetwear$/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Edit tags/i })[0]);
    expect(screen.getByRole('button', { name: /^Streetwear$/i })).toBeInTheDocument();

    // Add a missed piece via hint -> appends to checklist without saving
    const missingInput = screen.getByPlaceholderText(/Missing a piece/i);
    fireEvent.change(missingInput, { target: { value: 'the burgundy jacket on the right' } });
    fireEvent.click(screen.getByRole('button', { name: /^Add Piece$/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Burgundy Leather Jacket')).toBeInTheDocument();
    });
    expect(onAddItem).not.toHaveBeenCalled();

    // Step 2: Confirm checklist -> generates Studio Cards for all 3 pieces
    fireEvent.click(screen.getByRole('button', { name: /Generate Studio Cards \(3\)/i }));

    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(3);
      expect(screen.getByRole('button', { name: /Finish & Save \(3\)/i })).toBeInTheDocument();
    });

    // Redraw piece 1 -> calls generator again with variation > 0 and updates image
    fireEvent.click(screen.getAllByRole('button', { name: /Redraw/i })[0]);
    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(4);
      const img = screen.getByAltText('Black Ribbed Turtleneck') as HTMLImageElement;
      expect(img.src).toBe('data:image/webp;base64,CARD_1_REDRAWN');
    });

    // Finish & Save
    fireEvent.click(screen.getByRole('button', { name: /Finish & Save \(3\)/i }));
    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledTimes(3);
    });
    expect(onAddItem).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Black Ribbed Turtleneck',
        imageDataUrl: 'data:image/webp;base64,CARD_1_REDRAWN',
      }),
    );
  });

  it('supports Add by Text directly and uses a clean category placeholder icon when Cloudflare returns null', async () => {
    setApiKey('AIzaMockKey');
    const onAddItem = vi.fn().mockResolvedValue(sampleItems[0]);
    const onDescribeFromText = vi.fn().mockResolvedValue([
      {
        suggestedName: 'White Oversized Tee',
        category: 'tops' as const,
        primaryColor: 'White',
        styleTags: ['casual'],
        visualDescription: 'oversized white cotton crewneck t-shirt',
      },
    ]);
    const onGenerateStudioCard = vi.fn().mockResolvedValue(null);

    render(
      <LanguageProvider>
        <WardrobeScreen
          items={[]}
          onAddItem={onAddItem}
          onUpdateItem={vi.fn()}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
          onDescribeFromText={onDescribeFromText}
          onGenerateStudioCard={onGenerateStudioCard}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add Clothes/i }));

    const textBox = screen.getByPlaceholderText(/Describe one or more pieces/i);
    fireEvent.change(textBox, { target: { value: 'white oversized tee' } });
    fireEvent.click(screen.getByRole('button', { name: /Find Pieces from Text/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('White Oversized Tee')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Generate Studio Cards \(1\)/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Finish & Save \(1\)/i })).toBeInTheDocument();
      expect(screen.getByText(/auto-upgrade/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Finish & Save \(1\)/i }));
    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledTimes(1);
    });
    const savedPayload = onAddItem.mock.calls[0][0] as { imageDataUrl: string };
    expect(isCategoryPlaceholderDataUrl(savedPayload.imageDataUrl)).toBe(true);
  });

  it('uses edited category/color/name cleanly on Redraw without stale contradicting description, and guards closed-modal missing-piece fallback', async () => {
    setApiKey('AIzaMockKey');
    vi.spyOn(compression, 'compressImageFile').mockResolvedValue({
      dataUrl: 'data:image/webp;base64,PHOTO',
      mimeType: 'image/webp',
      byteSize: 40_000,
      width: 900,
      height: 1200,
    });

    let resolveMissingPhoto!: (value: []) => void;
    const onDetectFromPhoto = vi
      .fn()
      .mockResolvedValueOnce([
        {
          suggestedName: 'Black Cotton Shirt',
          category: 'tops' as const,
          primaryColor: 'Black',
          styleTags: ['classic'],
          visualDescription: 'fitted black cotton long-sleeve shirt',
        },
      ])
      .mockImplementationOnce(
        () =>
          new Promise<[]>((resolve) => {
            resolveMissingPhoto = resolve;
          }),
      );
    const onDescribeFromText = vi.fn().mockResolvedValue([]);
    const onGenerateStudioCard = vi
      .fn()
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_A', byteSize: 40_000 })
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_B', byteSize: 41_000 });

    render(
      <LanguageProvider>
        <WardrobeScreen
          items={[]}
          onAddItem={vi.fn()}
          onUpdateItem={vi.fn()}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
          onDetectFromPhoto={onDetectFromPhoto}
          onDescribeFromText={onDescribeFromText}
          onGenerateStudioCard={onGenerateStudioCard}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add Clothes/i }));
    const photoInput = document.querySelector('input[data-testid="unified-photo-input"]') as HTMLInputElement;
    fireEvent.change(photoInput, {
      target: { files: [new File(['p'], 'p.jpg', { type: 'image/jpeg' })] },
    });

    await waitFor(() => {
      expect(screen.getByDisplayValue('Black Cotton Shirt')).toBeInTheDocument();
    });

    // Generate card, then edit category (tops -> pants), color (Black -> Burgundy), name -> Redraw
    fireEvent.click(screen.getByRole('button', { name: /Generate Studio Cards \(1\)/i }));
    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(screen.getByLabelText(/Piece Name/i), { target: { value: 'Tailored Trousers' } });
    fireEvent.change(screen.getByLabelText(/Category/i), { target: { value: 'pants' } });
    fireEvent.change(screen.getByLabelText(/Main Color/i), { target: { value: 'Burgundy' } });

    fireEvent.click(screen.getByRole('button', { name: /Redraw/i }));
    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(2);
    });
    const redrawArg = onGenerateStudioCard.mock.calls[1][0] as {
      visualDescription: string;
      category: string;
    };
    expect(redrawArg.category).toBe('pants');
    expect(redrawArg.visualDescription.toLowerCase()).toContain('burgundy');
    expect(redrawArg.visualDescription.toLowerCase()).toContain('tailored trousers');
    expect(redrawArg.visualDescription.toLowerCase()).not.toContain('black cotton');

    // Start missing-piece scan, close modal before it resolves -> must NOT call onDescribeFromText
    fireEvent.change(screen.getByPlaceholderText(/Missing a piece/i), {
      target: { value: 'beige scarf' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Add Piece$/i }));
    await waitFor(() => {
      expect(onDetectFromPhoto).toHaveBeenCalledTimes(2);
    });
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));
    resolveMissingPhoto([]);
    await new Promise((r) => setTimeout(r, 30));
    expect(onDescribeFromText).not.toHaveBeenCalled();
  });

  it('preserves rich visualDescription on color-only shade change and saves visualDescription + colorHex; ItemDetailModal supports Redraw without Crop', async () => {
    setApiKey('AIzaMockKey');
    const onAddItem = vi.fn().mockResolvedValue(sampleItems[0]);
    const onUpdateItem = vi.fn().mockResolvedValue(undefined);
    const richDesc =
      'relaxed heavyweight cotton crewneck sweatshirt with dropped shoulders, ribbed collar, ribbed cuffs, and straight clean hem';
    const onDescribeFromText = vi.fn().mockResolvedValue([
      {
        suggestedName: 'Crewneck Sweatshirt',
        category: 'tops' as const,
        primaryColor: 'Beige',
        styleTags: ['casual'],
        visualDescription: richDesc,
      },
    ]);
    const onGenerateStudioCard = vi
      .fn()
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_INIT', byteSize: 42_000 })
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_ROSE', byteSize: 43_000 })
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,ITEM_REDRAWN', byteSize: 44_000 });

    render(
      <LanguageProvider>
        <WardrobeScreen
          items={sampleItems}
          onAddItem={onAddItem}
          onUpdateItem={onUpdateItem}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
          onDescribeFromText={onDescribeFromText}
          onGenerateStudioCard={onGenerateStudioCard}
        />
      </LanguageProvider>,
    );

    // 1. Add by text -> pick Dusty Rose shade -> Redraw preserves rich silhouette/fabric -> Save includes visualDescription + colorHex
    fireEvent.click(screen.getByRole('button', { name: /Add Clothes/i }));
    fireEvent.change(screen.getByPlaceholderText(/Describe clothes|white oversized/i), {
      target: { value: 'beige crewneck sweatshirt' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Find Pieces from Text/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue('Crewneck Sweatshirt')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Generate Studio Cards \(1\)/i }));
    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(1);
    });

    // Open ColorShadePicker palette and pick Dusty Rose
    const paletteBtn = screen.queryByRole('button', { name: /Pick shade|Shade Palette|Color Shade/i });
    if (paletteBtn) fireEvent.click(paletteBtn);
    fireEvent.click(screen.getByRole('button', { name: /Dusty Rose/i }));

    fireEvent.click(screen.getByRole('button', { name: /Redraw/i }));
    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(2);
    });
    const colorOnlyCall = onGenerateStudioCard.mock.calls[1][0] as {
      visualDescription: string;
      color?: string;
      colorHex?: string;
    };
    expect(colorOnlyCall.visualDescription).toContain('dropped shoulders, ribbed collar');
    expect(colorOnlyCall.visualDescription).toContain('#C99297');
    expect(colorOnlyCall.colorHex).toBe('#C99297');

    fireEvent.click(screen.getByRole('button', { name: /Finish & Save \(1\)/i }));
    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledTimes(1);
    });
    expect(onAddItem).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'Dusty Rose',
        colorHex: '#C99297',
        visualDescription: expect.stringContaining('dropped shoulders'),
      }),
    );

    // 2. Open existing item in ItemDetailModal -> no Crop button, has Redraw Studio Card button
    fireEvent.click(screen.getByText('Cream Silk Blouse'));
    expect(screen.queryByRole('button', { name: /Crop/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Redraw/i }));

    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(3);
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(onUpdateItem).toHaveBeenCalledWith(
        'item-1',
        expect.objectContaining({
          imageDataUrl: 'data:image/webp;base64,ITEM_REDRAWN',
        }),
      );
    });
  });

  it('guards ItemDetailModal against item-switch redraw races, preserves fresh Gemini description after rename+Redraw, and handles Save rejection cleanly', async () => {
    let resolveRedrawA!: (val: { dataUrl: string; byteSize: number } | null) => void;
    const onGenerateStudioCard = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRedrawA = resolve;
          }),
      )
      .mockResolvedValueOnce({ dataUrl: 'data:image/webp;base64,CARD_B_FRESH', byteSize: 45_000 });

    const onDescribeFromText = vi.fn().mockResolvedValue([
      {
        suggestedName: 'Camel Trench Coat',
        category: 'jackets' as const,
        primaryColor: 'Camel',
        styleTags: ['classic'],
        visualDescription:
          'double-breasted warm camel cotton gabardine trench coat with storm flaps, waist belt, and tortoiseshell buttons',
      },
    ]);

    const onUpdateItem = vi
      .fn()
      .mockRejectedValueOnce(new Error('Offline save failure'))
      .mockResolvedValueOnce(undefined);

    render(
      <LanguageProvider>
        <WardrobeScreen
          items={sampleItems}
          onAddItem={vi.fn()}
          onUpdateItem={onUpdateItem}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
          onDescribeFromText={onDescribeFromText}
          onGenerateStudioCard={onGenerateStudioCard}
        />
      </LanguageProvider>,
    );

    // 1. Open Item A, start Redraw, close Item A, open Item B -> Item A's slow Redraw must NOT overwrite Item B!
    fireEvent.click(screen.getByText('Cream Silk Blouse'));
    fireEvent.click(screen.getByRole('button', { name: /Redraw/i }));
    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));

    fireEvent.click(screen.getByText('Burgundy Wool Coat'));
    resolveRedrawA({ dataUrl: 'data:image/webp;base64,STALE_ITEM_A_CARD', byteSize: 41_000 });
    await new Promise((r) => setTimeout(r, 30));

    const dialog = screen.getByRole('dialog');
    const itemBImg = within(dialog).getByAltText('Burgundy Wool Coat') as HTMLImageElement;
    expect(itemBImg.src).toBe('data:image/webp;base64,BBBB');

    // 2. Rename Item B -> Redraw -> fresh Gemini visualDescription MUST be passed to studioCardFn (not discarded!)
    fireEvent.change(screen.getByDisplayValue('Burgundy Wool Coat'), {
      target: { value: 'Camel Trench Coat' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Redraw/i }));
    await waitFor(() => {
      expect(onGenerateStudioCard).toHaveBeenCalledTimes(2);
    });
    const secondCardCall = onGenerateStudioCard.mock.calls[1][0] as { visualDescription: string };
    expect(secondCardCall.visualDescription).toContain('gabardine trench coat with storm flaps');

    // 3. First Save rejects -> shows alert and unlocks Save button so user can retry cleanly
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Offline save failure/i);
    });
    expect(screen.getByRole('button', { name: /^Save$/i })).not.toBeDisabled();
  });

  it('hosts Saved Try-On Looks exclusively inside Wardrobe with linked clothing pieces shown on cards and in full-screen viewer', () => {
    const onToggleLookFavorite = vi.fn().mockResolvedValue(undefined);
    const onDeleteLook = vi.fn().mockResolvedValue(undefined);

    render(
      <LanguageProvider>
        <WardrobeScreen
          items={sampleItems}
          looks={[
            {
              id: 'look-99',
              itemIds: ['item-1', 'item-2'],
              resultImageDataUrl: 'data:image/webp;base64,SAVED_LOOK_99',
              byteSize: 80_000,
              modelUsed: 'MAGiCORA Mirror (FLUX.2)',
              isFavorite: false,
              createdAt: 500,
            },
          ]}
          onAddItem={vi.fn()}
          onUpdateItem={vi.fn()}
          onDeleteItem={vi.fn()}
          onToggleFavorite={vi.fn()}
          onToggleLookFavorite={onToggleLookFavorite}
          onDeleteLook={onDeleteLook}
        />
      </LanguageProvider>,
    );

    // Switch to Saved Looks inside Wardrobe
    fireEvent.click(screen.getByRole('button', { name: /Saved Looks/i }));

    // Linked clothing pieces appear on the look card
    expect(screen.getByAltText(/Saved try-on look/i)).toBeInTheDocument();
    expect(screen.getByText(/Cream Silk Blouse/i)).toBeInTheDocument();
    expect(screen.getByText(/Burgundy Wool Coat/i)).toBeInTheDocument();

    // Open full-screen look viewer and verify linked pieces are displayed inside dialog too
    fireEvent.click(screen.getByRole('button', { name: /View full look/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Cream Silk Blouse/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Burgundy Wool Coat/i)).toBeInTheDocument();

    // Favorite toggle works from dialog
    fireEvent.click(within(dialog).getByRole('button', { name: /Toggle favorite look/i }));
    expect(onToggleLookFavorite).toHaveBeenCalledWith('look-99');
  });
});
