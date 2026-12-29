import { useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Globe,
  Heart,
  LogOut,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { GENDER_OPTIONS, PREFERRED_FITS, STYLE_TAGS, type GenderOption, type UserProfile } from '../../types/domain';
import { useAuth } from '../../context/AuthContext';
import { useWardrobe } from '../../context/WardrobeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { compressImageFile, validateImageFile } from '../../utils/imageCompression';
import { AvatarPoseGuide } from './AvatarPoseGuide';

interface ProfileScreenProps {
  onTryOnOutfit: (itemIds: string[], outfitId?: string) => void;
  onSignOut?: () => void;
  onReplayTour?: () => void;
}

function splitInitialProfileName(profile: UserProfile | null): { first: string; last: string } {
  if (!profile) return { first: '', last: '' };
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

export function ProfileScreen({
  onTryOnOutfit,
  onSignOut,
  onReplayTour,
}: ProfileScreenProps) {
  const { profile, updateProfileState } = useAuth();
  const {
    avatar,
    saveAvatar,
    deleteAvatar,
    outfits,
    toggleOutfitFavorite,
    deleteOutfit,
    items,
    styleMemory,
    resetStyleMemory,
  } = useWardrobe();
  const { lang, setLang, t } = useLanguage();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const initialNames = splitInitialProfileName(profile);

  const [firstName, setFirstName] = useState(initialNames.first);
  const [lastName, setLastName] = useState(initialNames.last);
  const [favoriteColorsText, setFavoriteColorsText] = useState(
    profile?.preferences.favoriteColors.join(', ') ?? 'Burgundy, Beige',
  );
  const [preferredFit, setPreferredFit] = useState(profile?.preferences.preferredFit ?? 'balanced');
  const [preferredStyles, setPreferredStyles] = useState<string[]>(
    profile?.preferences.preferredStyles ?? ['classic'],
  );
  const [gender, setGender] = useState<GenderOption>(profile?.preferences.gender ?? 'unspecified');
  const [hijab, setHijab] = useState<boolean>(
    profile?.preferences.gender === 'female' ? Boolean(profile?.preferences.hijab) : false,
  );
  const [heightInput, setHeightInput] = useState(
    profile?.preferences.heightCm ? String(profile.preferences.heightCm) : '',
  );
  const [weightInput, setWeightInput] = useState(
    profile?.preferences.weightKg ? String(profile.preferences.weightKg) : '',
  );
  const [uploadConsent, setUploadConsent] = useState<boolean>(Boolean(avatar?.consentAcceptedAt));
  const [showPoseGuide, setShowPoseGuide] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    setAvatarError(null);
    const check = validateImageFile(file);
    if (!check.valid) {
      setAvatarError(t('wardrobe.invalidFile'));
      return;
    }
    setUploadingAvatar(true);
    try {
      const prepared = await compressImageFile(file, {
        maxDimension: 1024,
        maxBytes: 300_000,
      });
      const now = Date.now();
      await saveAvatar({
        imageDataUrl: prepared.dataUrl,
        byteSize: prepared.byteSize,
        consentAcceptedAt: avatar?.consentAcceptedAt ?? now,
        updatedAt: now,
      });
    } catch {
      setAvatarError(t('wardrobe.invalidFile'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const toggleStyle = (tag: string) => {
    setPreferredStyles((prev) => (prev.includes(tag) ? prev.filter((s) => s !== tag) : [...prev, tag]));
  };

  const handleSaveDna = async () => {
    if (!profile) return;
    const colors = favoriteColorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);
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

    await updateProfileState({
      ...profile,
      firstName: cleanFirst || undefined,
      lastName: cleanLast || undefined,
      displayName: combinedDisplay,
      preferences: {
        favoriteColors: colors,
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
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-editorial text-3xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
          {t('profile.title')}
        </h1>
        {profile && (
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {profile.displayName} · {profile.email}
          </p>
        )}
      </div>

      {/* Unified Profile Card (Personal Info + Style DNA + Face Photo) */}
      <section className="editorial-card p-4 space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles size={17} style={{ color: 'var(--color-gold)' }} />
            <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
              {t('nav.profile')}
            </h2>
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {t('profile.magicDnaHint')}
          </p>
        </div>

        {/* First & Last Name */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="profile-first-name"
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t('setup.firstName')}
            </label>
            <input
              id="profile-first-name"
              name="firstName"
              type="text"
              maxLength={60}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={t('setup.firstNamePlaceholder')}
              className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
              style={{
                backgroundColor: 'var(--color-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <div>
            <label
              htmlFor="profile-last-name"
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t('setup.lastName')}
            </label>
            <input
              id="profile-last-name"
              name="lastName"
              type="text"
              maxLength={60}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={t('setup.lastNamePlaceholder')}
              className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
              style={{
                backgroundColor: 'var(--color-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        {/* Optional Gender & Body Proportions */}
        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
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
                    className="min-h-[40px] rounded-lg border px-2 text-xs font-semibold cursor-pointer"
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
              <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {t('profile.hijabLabel')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHijab(true)}
                  className="min-h-[40px] rounded-lg border px-3 text-xs font-semibold cursor-pointer"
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
                  className="min-h-[40px] rounded-lg border px-3 text-xs font-semibold cursor-pointer"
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
                htmlFor="profile-height-cm"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t('profile.heightCm')}
              </label>
              <input
                id="profile-height-cm"
                name="heightCm"
                type="number"
                inputMode="numeric"
                min={100}
                max={250}
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                placeholder="170"
                className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--color-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <div>
              <label
                htmlFor="profile-weight-kg"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t('profile.weightKg')}
              </label>
              <input
                id="profile-weight-kg"
                name="weightKg"
                type="number"
                inputMode="numeric"
                min={30}
                max={250}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="65"
                className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--color-card)',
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

        <div>
          <label
            htmlFor="profile-favorite-colors"
            className="block text-xs font-medium mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t('profile.favoriteColors')}
          </label>
          <input
            id="profile-favorite-colors"
            name="favoriteColors"
            type="text"
            value={favoriteColorsText}
            onChange={(e) => setFavoriteColorsText(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
            style={{
              backgroundColor: 'var(--color-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div>
          <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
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
                  className="min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer"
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

        <div>
          <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            {t('profile.preferredStyles')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {STYLE_TAGS.map((tag) => {
              const active = preferredStyles.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleStyle(tag)}
                  className="rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer"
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

        <button type="button" onClick={() => void handleSaveDna()} className="btn-primary w-full text-xs">
          {savedNotice ? t('profile.savedPreferences') : t('profile.savePreferences')}
        </button>

        {/* Face Photo Section inside the same unified Profile card */}
        <div className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--border-soft)' }}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
                {t('profile.avatarSection')}
              </h3>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {t('profile.avatarHint')}
              </p>
            </div>
            <div
              className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 flex items-center justify-center"
              style={{ backgroundColor: 'var(--color-beige)', borderColor: 'var(--border-subtle)' }}
            >
              {avatar ? (
                <img
                  src={avatar.imageDataUrl}
                  alt="Your face photo"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Camera size={20} style={{ color: 'var(--text-muted)' }} />
              )}
            </div>
          </div>

          {!avatar?.consentAcceptedAt && (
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
          )}

          {avatarError && (
            <p className="text-xs font-medium" style={{ color: 'var(--color-error)' }}>
              {avatarError}
            </p>
          )}

          <div className="flex w-full gap-2">
            <button
              type="button"
              disabled={uploadingAvatar || (!avatar?.consentAcceptedAt && !uploadConsent)}
              onClick={() => avatarInputRef.current?.click()}
              className="btn-secondary flex-1 text-xs"
            >
              <Upload size={15} />
              <span>
                {uploadingAvatar
                  ? t('common.loading')
                  : avatar
                    ? t('profile.replaceAvatar')
                    : t('profile.uploadAvatar')}
              </span>
            </button>
            {avatar && (
              <button
                type="button"
                onClick={() => void deleteAvatar()}
                className="btn-secondary px-3.5"
                style={{ color: 'var(--color-error)' }}
                aria-label={t('profile.removeAvatar')}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowPoseGuide((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
            style={{ color: 'var(--color-burgundy)' }}
          >
            <span>{t('pose.title')}</span>
            {showPoseGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {showPoseGuide && <AvatarPoseGuide compact />}

          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleAvatarUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </section>

      {/* Style Memory */}
      <section className="editorial-card p-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('profile.styleMemory')}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {t('profile.styleMemoryCount', { count: styleMemory.length })}
          </p>
          <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
            {t('profile.styleMemoryHint')}
          </p>
        </div>
        {styleMemory.length > 0 && (
          <button
            type="button"
            onClick={() => void resetStyleMemory()}
            className="btn-secondary px-3 text-xs shrink-0"
          >
            <RotateCcw size={14} />
            <span>{t('profile.resetMemory')}</span>
          </button>
        )}
      </section>

      {/* App Settings & Account */}
      <section className="editorial-card p-4 space-y-3.5">
        <div className="flex items-center gap-2">
          <Globe size={16} style={{ color: 'var(--color-gold)' }} />
          <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('profile.appSettingsSection')}
          </h2>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            {t('settings.languageSection')}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={lang === 'en' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={lang === 'ar' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
            >
              العربية
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          {onReplayTour && (
            <button
              type="button"
              onClick={onReplayTour}
              className="btn-secondary w-full text-xs"
            >
              <Compass size={15} />
              <span>{t('setup.replayTour')}</span>
            </button>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="btn-secondary w-full text-xs"
              style={{ color: 'var(--color-error)' }}
            >
              <LogOut size={15} />
              <span>{t('auth.signOut')}</span>
            </button>
          )}
        </div>
      </section>

      {/* Saved Outfits */}
      {outfits.length > 0 && (
        <section className="space-y-2.5">
          <div className="editorial-divider">
            <h2 className="font-editorial text-xl font-bold">{t('profile.savedOutfits')}</h2>
          </div>

          <div className="space-y-2.5">
            {outfits.map((outfit) => {
              const thumbs = outfit.itemIds
                .map((id) => items.find((it) => it.id === id))
                .filter((it): it is NonNullable<typeof it> => Boolean(it));
              const validIds = thumbs.map((it) => it.id);
              return (
                <div key={outfit.id} className="editorial-card p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                      {outfit.name}
                    </p>
                    {thumbs.length > 0 ? (
                      <div className="mt-1.5 flex gap-1.5 overflow-x-auto no-scrollbar">
                        {thumbs.slice(0, 4).map((it) => (
                          <img
                            key={it.id}
                            src={it.imageDataUrl}
                            alt={it.name}
                            className="h-11 w-11 rounded-md object-contain p-0.5"
                            style={{ backgroundColor: '#FFFFFF' }}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {t('week.removedPiecesNote')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleOutfitFavorite(outfit.id)}
                      aria-label="Toggle outfit favorite"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border cursor-pointer"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: outfit.isFavorite ? 'var(--color-burgundy)' : 'var(--text-muted)',
                      }}
                    >
                      <Heart size={15} fill={outfit.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                    {validIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onTryOnOutfit(validIds, outfit.id)}
                        className="btn-primary min-h-[36px] px-3 text-xs"
                      >
                        {t('home.tryOnAction')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteOutfit(outfit.id)}
                      aria-label={t('common.delete')}
                      className="flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer"
                      style={{ color: 'var(--color-error)' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
