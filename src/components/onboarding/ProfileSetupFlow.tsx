import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, Sparkles, Upload } from 'lucide-react';
import {
  GENDER_OPTIONS,
  PREFERRED_FITS,
  STYLE_TAGS,
  type AvatarRecord,
  type GenderOption,
  type UserProfile,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { compressImageFile, validateImageFile } from '../../utils/imageCompression';
import { MagicoraLogo } from '../brand/MagicoraLogo';
import { AvatarPoseGuide } from '../profile/AvatarPoseGuide';

interface ProfileSetupFlowProps {
  profile: UserProfile;
  avatar: AvatarRecord | null;
  onSaveAvatar: (avatar: AvatarRecord) => Promise<void>;
  onComplete: (updated: UserProfile) => Promise<void>;
}

const COLOR_SWATCHES = [
  { name: 'Burgundy', hex: '#631722' },
  { name: 'Beige', hex: '#DECBB7' },
  { name: 'Ivory', hex: '#F9F5F0' },
  { name: 'Black', hex: '#231F20' },
  { name: 'Olive', hex: '#556B4E' },
  { name: 'Navy', hex: '#223354' },
  { name: 'Camel', hex: '#B9895B' },
  { name: 'Blush', hex: '#D9A7A7' },
] as const;

function splitInitialName(profile: UserProfile): { first: string; last: string } {
  if (profile.firstName?.trim() || profile.lastName?.trim()) {
    return {
      first: profile.firstName?.trim() ?? '',
      last: profile.lastName?.trim() ?? '',
    };
  }
  const parts = (profile.displayName || '').trim().split(/\s+/).filter(Boolean);
  return {
    first: parts[0] ?? '',
    last: parts.slice(1).join(' '),
  };
}

export function ProfileSetupFlow({
  profile,
  avatar,
  onSaveAvatar,
  onComplete,
}: ProfileSetupFlowProps) {
  const { lang, dir, setLang, t } = useLanguage();
  const fileRef = useRef<HTMLInputElement>(null);
  const initialNames = splitInitialName(profile);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [firstName, setFirstName] = useState(initialNames.first);
  const [lastName, setLastName] = useState(initialNames.last);
  const [favoriteColors, setFavoriteColors] = useState<string[]>(
    profile.preferences.favoriteColors.length > 0
      ? profile.preferences.favoriteColors
      : ['Burgundy', 'Beige'],
  );
  const [preferredFit, setPreferredFit] = useState(profile.preferences.preferredFit || 'balanced');
  const [preferredStyles, setPreferredStyles] = useState<string[]>(
    profile.preferences.preferredStyles.length > 0 ? profile.preferences.preferredStyles : ['classic'],
  );
  const [gender, setGender] = useState<GenderOption>(profile.preferences.gender ?? 'unspecified');
  const [hijab, setHijab] = useState<boolean>(
    profile.preferences.gender === 'female' ? Boolean(profile.preferences.hijab) : false,
  );
  const [heightInput, setHeightInput] = useState(
    profile.preferences.heightCm ? String(profile.preferences.heightCm) : '',
  );
  const [weightInput, setWeightInput] = useState(
    profile.preferences.weightKg ? String(profile.preferences.weightKg) : '',
  );
  const [uploadConsent, setUploadConsent] = useState<boolean>(Boolean(avatar?.consentAcceptedAt));
  const [uploading, setUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ForwardArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const toggleColor = (color: string) => {
    setFavoriteColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color],
    );
  };

  const toggleStyle = (style: string) => {
    setPreferredStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style],
    );
  };

  const handleAvatarSelected = async (file: File | undefined) => {
    if (!file) return;
    setAvatarError(null);
    const check = validateImageFile(file);
    if (!check.valid) {
      setAvatarError(t('wardrobe.invalidFile'));
      return;
    }
    setUploading(true);
    try {
      const prepared = await compressImageFile(file, {
        maxDimension: 1024,
        maxBytes: 300_000,
      });
      const now = Date.now();
      await onSaveAvatar({
        imageDataUrl: prepared.dataUrl,
        byteSize: prepared.byteSize,
        consentAcceptedAt: uploadConsent ? now : null,
        updatedAt: now,
      });
    } catch {
      setAvatarError(t('wardrobe.invalidFile'));
    } finally {
      setUploading(false);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const parsedHeight = Number.parseInt(heightInput.trim(), 10);
      const parsedWeight = Number.parseInt(weightInput.trim(), 10);
      const validHeight =
        Number.isFinite(parsedHeight) && parsedHeight >= 100 && parsedHeight <= 250
          ? parsedHeight
          : undefined;
      const validWeight =
        Number.isFinite(parsedWeight) && parsedWeight >= 30 && parsedWeight <= 250
          ? parsedWeight
          : undefined;

      const cleanFirst = firstName.trim().slice(0, 60);
      const cleanLast = lastName.trim().slice(0, 60);
      const combinedDisplay =
        [cleanFirst, cleanLast].filter(Boolean).join(' ').slice(0, 100) ||
        profile.displayName ||
        'Guest';

      await onComplete({
        ...profile,
        firstName: cleanFirst || undefined,
        lastName: cleanLast || undefined,
        displayName: combinedDisplay,
        language: lang,
        onboardingCompleted: true,
        preferences: {
          favoriteColors: favoriteColors.length > 0 ? favoriteColors.slice(0, 15) : ['Burgundy', 'Beige'],
          preferredFit,
          preferredStyles: preferredStyles.length > 0 ? preferredStyles : ['classic'],
          gender,
          ...(gender === 'female' ? { hijab } : {}),
          ...(validHeight !== undefined ? { heightCm: validHeight } : {}),
          ...(validWeight !== undefined ? { weightKg: validWeight } : {}),
          ...(profile.preferences.weekStartDay
            ? { weekStartDay: profile.preferences.weekStartDay }
            : {}),
        },
        updatedAt: Date.now(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between px-5 py-6"
      style={{ backgroundColor: 'var(--color-ivory)' }}
    >
      {/* Top Progress Header */}
      <header className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <MagicoraLogo variant="horizontal" />
          <span
            className="text-xs font-bold tracking-widest"
            style={{ color: 'var(--color-gold)' }}
          >
            0{step} / 03
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className="h-1.5 rounded-full transition-colors"
              style={{
                backgroundColor: s <= step ? 'var(--color-burgundy)' : 'var(--color-beige)',
              }}
            />
          ))}
        </div>
      </header>

      {/* Main Step Content */}
      <main className="mx-auto my-6 w-full max-w-md flex-1">
        {step === 1 && (
          <section className="space-y-5 animate-fade-in">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--color-gold)' }}>
                01 · {t('onboarding.title')}
              </p>
              <h1
                className="font-editorial mt-1 text-4xl font-bold leading-[1.08] text-balance"
                style={{ color: 'var(--color-burgundy-dark)' }}
              >
                {t('onboarding.step1Title')}
              </h1>
              <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                {t('setup.step1Sub')}
              </p>
            </div>

            <div className="editorial-card p-5 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                  {t('settings.languageSection')}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={lang === 'en' ? 'btn-primary' : 'btn-secondary'}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('ar')}
                    className={lang === 'ar' ? 'btn-primary' : 'btn-secondary'}
                  >
                    العربية
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="setup-first-name"
                    className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('setup.firstName')}
                  </label>
                  <input
                    id="setup-first-name"
                    name="firstName"
                    type="text"
                    maxLength={60}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={t('setup.firstNamePlaceholder')}
                    className="w-full min-h-[48px] rounded-xl border px-3.5 text-sm"
                    style={{
                      backgroundColor: 'var(--color-ivory)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="setup-last-name"
                    className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('setup.lastName')}
                  </label>
                  <input
                    id="setup-last-name"
                    name="lastName"
                    type="text"
                    maxLength={60}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder={t('setup.lastNamePlaceholder')}
                    className="w-full min-h-[48px] rounded-xl border px-3.5 text-sm"
                    style={{
                      backgroundColor: 'var(--color-ivory)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-4 animate-fade-in">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--color-gold)' }}>
                02 · {t('nav.tryon')}
              </p>
              <h1
                className="font-editorial mt-1 text-3xl font-bold leading-tight text-balance"
                style={{ color: 'var(--color-burgundy-dark)' }}
              >
                {t('setup.step2Title')}
              </h1>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
                {t('setup.step2OptionalHint')}
              </p>
            </div>

            <AvatarPoseGuide compact />

            <div className="editorial-card p-4 flex flex-col items-center gap-3">
              {avatar ? (
                <div
                  className="relative h-36 w-36 overflow-hidden rounded-full border-2"
                  style={{ borderColor: 'var(--color-burgundy)' }}
                >
                  <img src={avatar.imageDataUrl} alt="Your face photo preview" className="h-full w-full object-cover" />
                </div>
              ) : (
                <div
                  className="flex h-36 w-36 flex-col items-center justify-center rounded-full border border-dashed gap-1.5"
                  style={{ backgroundColor: 'var(--color-ivory)', borderColor: 'var(--border-subtle)' }}
                >
                  <Camera size={24} style={{ color: 'var(--text-muted)' }} />
                  <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    1:1
                  </span>
                </div>
              )}

              <label
                className="flex w-full items-start gap-2.5 rounded-xl p-2.5 text-xs cursor-pointer"
                style={{ backgroundColor: 'var(--color-ivory)' }}
              >
                <input
                  type="checkbox"
                  checked={uploadConsent}
                  onChange={(e) => setUploadConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#631722]"
                />
                <span style={{ color: 'var(--text-secondary)' }}>{t('profile.uploadConsent')}</span>
              </label>

              {avatarError && (
                <p className="text-xs font-medium" style={{ color: 'var(--color-error)' }}>
                  {avatarError}
                </p>
              )}

              <button
                type="button"
                disabled={uploading || !uploadConsent}
                onClick={() => fileRef.current?.click()}
                className="btn-secondary w-full text-xs"
              >
                <Upload size={15} />
                <span>
                  {uploading
                    ? t('common.loading')
                    : avatar
                      ? t('profile.replaceAvatar')
                      : t('profile.uploadAvatar')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full min-h-[42px] rounded-xl border px-3 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-ivory)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--color-burgundy)',
                }}
              >
                {t('setup.skipUseMannequin')}
              </button>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handleAvatarSelected(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-4 animate-fade-in">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--color-gold)' }}>
                03 · {t('profile.magicDna')}
              </p>
              <h1
                className="font-editorial mt-1 text-3xl font-bold leading-tight text-balance"
                style={{ color: 'var(--color-burgundy-dark)' }}
              >
                {t('setup.step3Title')}
              </h1>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
                {t('setup.step3Sub')}
              </p>
            </div>

            <div className="editorial-card p-5 space-y-5">
              {/* Optional Gender & Body Proportions */}
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                    {t('profile.gender')}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {GENDER_OPTIONS.map((opt) => {
                      const active = gender === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setGender(opt);
                            if (opt !== 'female') setHijab(false);
                          }}
                          className="min-h-[40px] rounded-xl border px-2 text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-ivory)',
                            borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                            color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                          }}
                        >
                          {t(`gender.${opt}` as TranslationKey)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {gender === 'female' && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                      {t('profile.hijabLabel')}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setHijab(true)}
                        className="min-h-[40px] rounded-xl border px-3 text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: hijab ? 'var(--color-burgundy)' : 'var(--color-ivory)',
                          borderColor: hijab ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                          color: hijab ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                        }}
                      >
                        {t('profile.hijabYes')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHijab(false)}
                        className="min-h-[40px] rounded-xl border px-3 text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: !hijab ? 'var(--color-burgundy)' : 'var(--color-ivory)',
                          borderColor: !hijab ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                          color: !hijab ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                        }}
                      >
                        {t('profile.hijabNo')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="setup-height-cm"
                      className="block text-[11px] font-medium mb-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t('profile.heightCm')}
                    </label>
                    <input
                      id="setup-height-cm"
                      name="heightCm"
                      type="number"
                      inputMode="numeric"
                      min={100}
                      max={250}
                      value={heightInput}
                      onChange={(e) => setHeightInput(e.target.value)}
                      placeholder="170"
                      className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
                      style={{
                        backgroundColor: 'var(--color-ivory)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-weight-kg"
                      className="block text-[11px] font-medium mb-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t('profile.weightKg')}
                    </label>
                    <input
                      id="setup-weight-kg"
                      name="weightKg"
                      type="number"
                      inputMode="numeric"
                      min={30}
                      max={250}
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      placeholder="65"
                      className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
                      style={{
                        backgroundColor: 'var(--color-ivory)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {t('profile.bodyOptionalHint')}
                </p>
              </div>

              {/* Visual Color Swatches */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2.5" style={{ color: 'var(--text-muted)' }}>
                  {t('profile.favoriteColors').split('(')[0].trim()}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {COLOR_SWATCHES.map((swatch) => {
                    const active = favoriteColors.includes(swatch.name);
                    return (
                      <button
                        key={swatch.name}
                        type="button"
                        onClick={() => toggleColor(swatch.name)}
                        className="flex flex-col items-center gap-1.5 rounded-xl border p-2 transition-all cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--color-burgundy-soft)' : 'var(--color-ivory)',
                          borderColor: active ? 'var(--color-burgundy)' : 'var(--border-soft)',
                        }}
                      >
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-black/15"
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {active && (
                            <Check
                              size={13}
                              color={swatch.name === 'Ivory' || swatch.name === 'Beige' ? '#4B1019' : '#FFFFFF'}
                            />
                          )}
                        </span>
                        <span className="text-[10px] font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                          {swatch.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preferred Fit */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                  {t('profile.preferredFit')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PREFERRED_FITS.map((fit) => {
                    const active = preferredFit === fit;
                    return (
                      <button
                        key={fit}
                        type="button"
                        onClick={() => setPreferredFit(fit)}
                        className="min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-ivory)',
                          borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                          color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                        }}
                      >
                        {t(`fit.${fit}` as TranslationKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Style Tags */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                  {t('profile.preferredStyles')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {STYLE_TAGS.map((tag) => {
                    const active = preferredStyles.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleStyle(tag)}
                        className="min-h-[38px] rounded-full border px-3.5 text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-beige)',
                          borderColor: active ? 'var(--color-burgundy)' : 'transparent',
                          color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                        }}
                      >
                        {t(`style.${tag}` as TranslationKey)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Bottom Step Navigation */}
      <footer className="mx-auto flex w-full max-w-md items-center gap-3 pb-2 safe-pb">
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="btn-secondary px-4"
          >
            <BackArrow size={17} />
            <span>{t('common.back')}</span>
          </button>
        )}

        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            className="btn-primary flex-1"
          >
            <span>{t('onboarding.next')}</span>
            <ForwardArrow size={17} />
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleFinish()}
            className="btn-magic flex-1"
          >
            <Sparkles size={16} />
            <span>{saving ? t('common.loading') : t('onboarding.finish')}</span>
          </button>
        )}
      </footer>
    </div>
  );
}
