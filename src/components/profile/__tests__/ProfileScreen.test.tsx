import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { ProfileScreen } from '../ProfileScreen';

const updateProfileStateMock = vi.fn().mockResolvedValue(undefined);
const saveAvatarMock = vi.fn().mockResolvedValue(undefined);
const toggleLookFavoriteMock = vi.fn().mockResolvedValue(undefined);
const deleteLookMock = vi.fn().mockResolvedValue(undefined);

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      uid: 'u1',
      firstName: 'Nour',
      lastName: 'Hassan',
      displayName: 'Nour Hassan',
      email: 'nour@example.com',
      language: 'en',
      onboardingCompleted: true,
      preferences: {
        favoriteColors: ['Burgundy', 'Beige'],
        preferredStyles: ['classic'],
        preferredFit: 'balanced',
        gender: 'female',
        hijab: false,
        weekStartDay: 'mon',
      },
      updatedAt: 1,
    },
    updateProfileState: updateProfileStateMock,
  }),
}));

vi.mock('../../../context/WardrobeContext', () => ({
  useWardrobe: () => ({
    avatar: {
      imageDataUrl: 'data:image/webp;base64,EXISTING_FACE',
      byteSize: 55_000,
      consentAcceptedAt: 123456,
      updatedAt: 123456,
    },
    saveAvatar: saveAvatarMock,
    deleteAvatar: vi.fn(),
    outfits: [],
    toggleOutfitFavorite: vi.fn(),
    deleteOutfit: vi.fn(),
    items: [],
    looks: [
      {
        id: 'look-1',
        itemIds: ['top-1'],
        resultImageDataUrl: 'data:image/webp;base64,SAVED_LOOK_1',
        byteSize: 64_000,
        modelUsed: 'MAGiCORA Mirror (FLUX.2)',
        isFavorite: false,
        createdAt: 100,
      },
    ],
    toggleLookFavorite: toggleLookFavoriteMock,
    deleteLook: deleteLookMock,
    styleMemory: [],
    resetStyleMemory: vi.fn(),
  }),
}));

describe('ProfileScreen (v1.5A Face Photo, Profile Settings Hub & Clean Copy)', () => {
  beforeEach(() => {
    localStorage.clear();
    updateProfileStateMock.mockClear();
    saveAvatarMock.mockClear();
  });

  it('hosts Language toggle, First/Last Name, Replay Tour, Sign Out, Female-only Hijab toggle, and hides Compressed/Backdrop clutter', async () => {
    const onSignOut = vi.fn();
    const onReplayTour = vi.fn();

    render(
      <LanguageProvider>
        <ProfileScreen
          onTryOnOutfit={vi.fn()}
          onSignOut={onSignOut}
          onReplayTour={onReplayTour}
        />
      </LanguageProvider>,
    );

    // Zero technical jargon or legacy full-body backdrop button
    expect(screen.queryByText(/Compressed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/KB/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Apply White Studio Backdrop/i })).not.toBeInTheDocument();

    // First & Last Name inputs + separate Gender label appear BEFORE Face Photo inside ONE unified Profile card
    const firstNameEl = screen.getByLabelText(/First Name/i) as HTMLInputElement;
    const faceHeading = screen.getByRole('heading', { name: /Your Face Photo/i });
    expect(firstNameEl.value).toBe('Nour');
    expect((screen.getByLabelText(/Last Name/i) as HTMLInputElement).value).toBe('Hassan');
    expect(screen.getByText(/^Gender \(optional\)$/i)).toBeInTheDocument();
    expect(
      firstNameEl.compareDocumentPosition(faceHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(firstNameEl.closest('section')).toBe(faceHeading.closest('section'));

    // Female -> Hijab toggle visible
    expect(screen.getByRole('button', { name: /^Hijab$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Hijab$/i }));
    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Noura' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Style DNA/i }));

    await waitFor(() => {
      expect(updateProfileStateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Noura',
          lastName: undefined,
          displayName: 'Noura',
          preferences: expect.objectContaining({
            gender: 'female',
            hijab: true,
            weekStartDay: 'mon',
          }),
        }),
      );
    });

    // Switching to Men hides Hijab toggle immediately
    fireEvent.click(screen.getByRole('button', { name: /^Men$/i }));
    expect(screen.queryByRole('button', { name: /^Hijab$/i })).not.toBeInTheDocument();

    // Profile Settings Hub: Replay Tour, Sign Out, and Language switch
    fireEvent.click(screen.getByRole('button', { name: /Replay Welcome Tour/i }));
    expect(onReplayTour).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(document.documentElement.dir).toBe('rtl');

    // Saved Try-On Looks now live exclusively in Wardrobe, not Profile
    expect(screen.queryByAltText(/Saved try-on look/i)).not.toBeInTheDocument();
  });
});
