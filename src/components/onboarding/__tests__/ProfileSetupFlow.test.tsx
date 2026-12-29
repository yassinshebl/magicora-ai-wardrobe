import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { ProfileSetupFlow } from '../ProfileSetupFlow';
import type { UserProfile } from '../../../types/domain';
import * as compression from '../../../utils/imageCompression';

const baseProfile: UserProfile = {
  uid: 'u1',
  displayName: 'Yassin Shebl',
  email: 'yassin@example.com',
  language: 'en',
  onboardingCompleted: false,
  preferences: {
    favoriteColors: ['Burgundy', 'Beige'],
    preferredStyles: ['classic'],
    preferredFit: 'balanced',
  },
  updatedAt: 1,
};

describe('ProfileSetupFlow (v1.5A First/Last Name & Face Portrait Guide)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('collects First Name & Last Name, shows Face Portrait Guide, separates Gender label, and saves cleanly', async () => {
    const onComplete = vi.fn().mockResolvedValue(undefined);
    const onSaveAvatar = vi.fn().mockResolvedValue(undefined);

    render(
      <LanguageProvider>
        <ProfileSetupFlow
          profile={baseProfile}
          avatar={null}
          onSaveAvatar={onSaveAvatar}
          onComplete={onComplete}
        />
      </LanguageProvider>,
    );

    // Step 1: First Name & Last Name pre-filled from Google displayName
    const firstInput = screen.getByLabelText(/First Name/i) as HTMLInputElement;
    const lastInput = screen.getByLabelText(/Last Name/i) as HTMLInputElement;
    expect(firstInput.value).toBe('Yassin');
    expect(lastInput.value).toBe('Shebl');

    fireEvent.change(firstInput, { target: { value: 'Yassin' } });
    fireEvent.change(lastInput, { target: { value: 'Ahmed' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 2: Face Portrait Guide (head & shoulders selfie, no full-body pose wording)
    expect(screen.getByText(/Clear Face Photo Guide/i)).toBeInTheDocument();
    expect(screen.queryByText(/Ideal Try-On Pose/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Skip for now, use Boutique Mannequin/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Skip for now, use Boutique Mannequin/i }));

    // Step 3: Separate Gender (optional) heading
    expect(screen.getByText(/^Gender \(optional\)$/i)).toBeInTheDocument();
    expect(screen.queryByText(/Style Category \/ Gender/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Men$/i }));
    expect(screen.queryByRole('button', { name: /^Hijab$/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Height \(cm\)/i), { target: { value: '180' } });
    fireEvent.change(screen.getByLabelText(/Weight \(kg\)/i), { target: { value: '78' } });
    fireEvent.click(screen.getByRole('button', { name: /Enter My Wardrobe/i }));

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Yassin',
          lastName: 'Ahmed',
          displayName: 'Yassin Ahmed',
          onboardingCompleted: true,
          preferences: expect.objectContaining({
            gender: 'male',
            heightCm: 180,
            weightKg: 78,
          }),
        }),
      );
    });
  });

  it('uploads face portrait directly with consent (no white backdrop stripping) and shows Hijab toggle only for Female', async () => {
    vi.spyOn(compression, 'compressImageFile').mockResolvedValue({
      dataUrl: 'data:image/webp;base64,FACE_SELFIE',
      mimeType: 'image/webp',
      byteSize: 52_000,
      width: 768,
      height: 768,
    });
    const onSaveAvatar = vi.fn().mockResolvedValue(undefined);
    const onComplete = vi.fn().mockResolvedValue(undefined);

    render(
      <LanguageProvider>
        <ProfileSetupFlow
          profile={baseProfile}
          avatar={null}
          onSaveAvatar={onSaveAvatar}
          onComplete={onComplete}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('checkbox'));

    const avatarInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(avatarInput, {
      target: { files: [new File(['selfie'], 'face.jpg', { type: 'image/jpeg' })] },
    });

    await waitFor(() => {
      expect(onSaveAvatar).toHaveBeenCalledWith(
        expect.objectContaining({
          imageDataUrl: 'data:image/webp;base64,FACE_SELFIE',
          consentAcceptedAt: expect.any(Number),
        }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Women$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Hijab$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Enter My Wardrobe/i }));

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          preferences: expect.objectContaining({
            gender: 'female',
            hijab: true,
          }),
        }),
      );
    });
  });
});
