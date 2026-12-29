import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronUp, Sparkles, UserRound } from 'lucide-react';
import type {
  AvatarRecord,
  NewTryOnLook,
  OutfitRecord,
  TabId,
  TryOnLook,
  UserPreferences,
  WardrobeItem,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import {
  HfTryOnError,
  generateHfVirtualTryOn,
  type HfTryOnResult,
} from '../../services/ai/hfTryOnService';
import {
  loadStudioModelAsDataUrl,
  selectStudioModel,
  type StudioModelBuild,
  type StudioModelGender,
} from '../../services/tryon/studioModels';
import { applyMagicoraWatermark, downloadDataUrl } from '../../utils/watermark';
import { TryOnResultCard } from './TryOnResultCard';

type TryOnBaseMode = 'studio' | 'user';

interface TryOnScreenProps {
  avatar: AvatarRecord | null;
  items: WardrobeItem[];
  outfits: OutfitRecord[];
  preferences?: UserPreferences;
  preselectedItemIds?: string[];
  preselectedOutfitId?: string;
  onBack?: () => void;
  onNavigateTab: (tab: TabId) => void;
  onAcceptConsent: () => Promise<void>;
  onSaveLook: (look: NewTryOnLook) => Promise<TryOnLook | void>;
  onToggleLookFavorite: (lookId: string) => Promise<void>;
  generateTryOnFn?: typeof generateHfVirtualTryOn;
  loadStudioModelFn?: typeof loadStudioModelAsDataUrl;
}

export function TryOnScreen({
  avatar,
  items,
  outfits,
  preferences,
  preselectedItemIds = [],
  preselectedOutfitId,
  onBack,
  onNavigateTab,
  onAcceptConsent,
  onSaveLook,
  onToggleLookFavorite,
  generateTryOnFn = generateHfVirtualTryOn,
  loadStudioModelFn = loadStudioModelAsDataUrl,
}: TryOnScreenProps) {
  const { dir, t } = useLanguage();
  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  const [baseMode, setBaseMode] = useState<TryOnBaseMode>(() => (avatar ? 'user' : 'studio'));
  const [customizeMannequin, setCustomizeMannequin] = useState(false);
  const [studioGenderOverride, setStudioGenderOverride] = useState<StudioModelGender | undefined>(
    undefined,
  );
  const [studioHijabOverride, setStudioHijabOverride] = useState<boolean | undefined>(undefined);
  const [studioBuildOverride, setStudioBuildOverride] = useState<StudioModelBuild | undefined>(
    undefined,
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(preselectedItemIds);
  const [activeOutfitId, setActiveOutfitId] = useState<string | undefined>(preselectedOutfitId);
  const [consentChecked, setConsentChecked] = useState<boolean>(Boolean(avatar?.consentAcceptedAt));
  const [loading, setLoading] = useState(false);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<HfTryOnResult | null>(null);
  const [savedCurrent, setSavedCurrent] = useState(false);
  const [savedLookId, setSavedLookId] = useState<string | null>(null);
  const [savingLook, setSavingLook] = useState(false);
  const [favoriteCurrent, setFavoriteCurrent] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  // If avatar is removed while in user mode, fall back cleanly to White Mannequin
  useEffect(() => {
    if (!avatar && baseMode === 'user') {
      setBaseMode('studio');
    }
  }, [avatar, baseMode]);

  useEffect(() => {
    if (preselectedItemIds.length > 0) {
      requestIdRef.current += 1;
      setSelectedIds(preselectedItemIds);
      setActiveOutfitId(preselectedOutfitId);
      setLatestResult(null);
      setSavedCurrent(false);
      setSavedLookId(null);
      setFavoriteCurrent(false);
      setError(null);
    }
  }, [preselectedItemIds, preselectedOutfitId]);

  useEffect(() => {
    setConsentChecked(Boolean(avatar?.consentAcceptedAt));
  }, [avatar?.consentAcceptedAt]);

  const activeStudioModel = selectStudioModel(preferences, {
    gender: studioGenderOverride,
    hijab: studioHijabOverride,
    build: studioBuildOverride,
  });

  const showHijabToggle = activeStudioModel.gender === 'female';

  const resolvedItems = selectedIds
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is WardrobeItem => Boolean(i));

  const validOutfits = outfits.filter((outfit) =>
    outfit.itemIds.some((id) => items.some((it) => it.id === id)),
  );

  const effectiveMode: TryOnBaseMode = avatar ? baseMode : 'studio';

  const canGenerate =
    !loading &&
    resolvedItems.length > 0 &&
    (effectiveMode === 'studio' || (Boolean(avatar) && consentChecked));

  const handleGenerate = useCallback(async () => {
    if (resolvedItems.length === 0 || inFlightRef.current) return;
    if (effectiveMode === 'user' && (!avatar || !consentChecked)) return;

    inFlightRef.current = true;
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setProgressNote(null);
    setError(null);
    setSavedCurrent(false);
    setSavedLookId(null);
    setFavoriteCurrent(false);

    try {
      let baseDataUrl: string;
      if (effectiveMode === 'studio') {
        baseDataUrl = await loadStudioModelFn(activeStudioModel.assetPath);
        if (!mountedRef.current || requestIdRef.current !== reqId) return;
      } else {
        if (!avatar) return;
        if (!avatar.consentAcceptedAt) {
          await onAcceptConsent();
          if (!mountedRef.current || requestIdRef.current !== reqId) return;
        }
        baseDataUrl = avatar.imageDataUrl;
      }

      const effectivePreferences: UserPreferences | undefined =
        effectiveMode === 'studio'
          ? {
              favoriteColors: preferences?.favoriteColors ?? [],
              preferredStyles: preferences?.preferredStyles ?? [],
              preferredFit: preferences?.preferredFit ?? 'balanced',
              ...preferences,
              gender: activeStudioModel.gender,
              hijab: activeStudioModel.hijab,
            }
          : preferences;

      const res = await generateTryOnFn({
        avatarDataUrl: baseDataUrl,
        items: resolvedItems,
        baseMode: effectiveMode,
        preferences: effectivePreferences,
        onProgress: (_step, _total, itemName) => {
          if (mountedRef.current && requestIdRef.current === reqId) {
            setProgressNote(t('tryon.fullLookProgress') || itemName);
          }
        },
      });
      if (!mountedRef.current || requestIdRef.current !== reqId) return;
      setLatestResult(res);
    } catch (err) {
      if (!mountedRef.current || requestIdRef.current !== reqId) return;
      if (err instanceof HfTryOnError && err.code === 'no_clothing_garment') {
        setError(t('tryon.noClothingGarmentError'));
      } else if (err instanceof HfTryOnError && err.code === 'daily_limit') {
        setError(t('tryon.dailyLimitError'));
      } else if (err instanceof HfTryOnError && err.code === 'quota_busy') {
        setError(
          err.retryHint
            ? t('tryon.quotaBusyWithTime', { time: err.retryHint })
            : t('tryon.quotaBusyError'),
        );
      } else {
        setError(err instanceof Error ? err.message : t('common.errorGeneric'));
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current && requestIdRef.current === reqId) {
        setLoading(false);
        setProgressNote(null);
      }
    }
  }, [
    activeStudioModel.assetPath,
    activeStudioModel.gender,
    activeStudioModel.hijab,
    avatar,
    consentChecked,
    effectiveMode,
    generateTryOnFn,
    loadStudioModelFn,
    onAcceptConsent,
    preferences,
    resolvedItems,
    t,
  ]);

  const handleWatermarkedDownload = async (imageDataUrl: string, suffix = 'look') => {
    try {
      const watermarked = await applyMagicoraWatermark(imageDataUrl);
      downloadDataUrl(watermarked, `magicora-${suffix}-${Date.now()}.jpg`);
    } catch {
      downloadDataUrl(imageDataUrl, `magicora-${suffix}-${Date.now()}.jpg`);
    }
  };

  const buildOptions: StudioModelBuild[] =
    activeStudioModel.gender === 'male'
      ? ['slim', 'average', 'broad']
      : ['slim', 'average', 'curvy'];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--color-burgundy)',
            }}
          >
            <BackArrow size={14} />
            <span>{t('tryon.backBtn')}</span>
          </button>
        )}
        <div>
          <h1 className="font-editorial text-3xl font-bold leading-tight" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('tryon.title')}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {t('tryon.subtitle')}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="editorial-card p-4 space-y-4">
          {/* Selected Outfit Strip */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-gold)' }}>
              {t('tryon.selectedOutfit')}
            </p>

            {resolvedItems.length > 0 ? (
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {resolvedItems.map((it) => (
                  <div
                    key={it.id}
                    className="w-16 shrink-0 rounded-lg border p-1 text-center"
                    style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--border-soft)' }}
                    title={it.name}
                  >
                    <div className="aspect-square overflow-hidden">
                      <img src={it.imageDataUrl} alt={it.name} className="h-full w-full object-contain" />
                    </div>
                    <p className="mt-0.5 truncate text-[10px] font-medium" style={{ color: 'var(--color-burgundy-dark)' }}>
                      {it.name}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {t('tryon.noOutfitSelected')}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('stylist')}
                  className="btn-secondary min-h-[36px] px-3 text-xs"
                >
                  {t('tryon.goToStylist')}
                </button>
              </div>
            )}
          </div>

          {/* Simple 2-Button Choice ONLY when user HAS a saved face photo */}
          {avatar ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                {t('tryon.chooseDisplayTitle')}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setBaseMode('user');
                    setError(null);
                  }}
                  aria-pressed={effectiveMode === 'user'}
                  className="flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-start transition-all cursor-pointer"
                  style={{
                    backgroundColor:
                      effectiveMode === 'user' ? 'var(--color-burgundy-soft)' : 'var(--color-ivory)',
                    borderColor:
                      effectiveMode === 'user' ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div
                      className="h-11 w-11 overflow-hidden rounded-full border"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <img src={avatar.imageDataUrl} alt="Your face" className="h-full w-full object-cover" />
                    </div>
                    {effectiveMode === 'user' && (
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: 'var(--color-burgundy)' }}
                      >
                        <Check size={13} />
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
                      {t('tryon.choiceMeTitle')}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      {t('tryon.choiceMeDesc')}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setBaseMode('studio');
                    setError(null);
                  }}
                  aria-pressed={effectiveMode === 'studio'}
                  className="flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-start transition-all cursor-pointer"
                  style={{
                    backgroundColor:
                      effectiveMode === 'studio' ? 'var(--color-burgundy-soft)' : 'var(--color-ivory)',
                    borderColor:
                      effectiveMode === 'studio' ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div
                      className="h-11 w-11 overflow-hidden rounded-full border"
                      style={{ backgroundColor: '#FAF8F5', borderColor: 'var(--border-subtle)' }}
                    >
                      <img
                        src={activeStudioModel.assetPath}
                        alt="White mannequin"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    {effectiveMode === 'studio' && (
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: 'var(--color-burgundy)' }}
                      >
                        <Check size={13} />
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
                      {t('tryon.choiceMannequinTitle')}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      {t('tryon.choiceMannequinDesc')}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div
              className="flex items-center justify-between gap-3 rounded-xl border p-3"
              style={{ backgroundColor: 'var(--color-ivory)', borderColor: 'var(--border-soft)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="h-12 w-10 shrink-0 overflow-hidden rounded-lg border"
                  style={{ backgroundColor: '#FAF8F5', borderColor: 'var(--border-subtle)' }}
                >
                  <img
                    src={activeStudioModel.assetPath}
                    alt="White mannequin"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
                    {t('tryon.choiceMannequinTitle')}
                  </p>
                  <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    {t('tryon.choiceMannequinDesc')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('profile')}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--color-burgundy)',
                }}
              >
                <UserRound size={13} />
                <span>{t('tryon.addFaceLink')}</span>
              </button>
            </div>
          )}

          {/* Collapsible Mannequin Customizer (keeps the main view clean) */}
          {effectiveMode === 'studio' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setCustomizeMannequin((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--color-burgundy)' }}
              >
                <span>
                  {t('tryon.customizeMannequin')} ({t(activeStudioModel.labelKey as TranslationKey)})
                </span>
                {customizeMannequin ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {customizeMannequin && (
                <div
                  className="space-y-2 rounded-xl border p-2.5"
                  style={{ backgroundColor: 'var(--color-ivory)', borderColor: 'var(--border-soft)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {(['female', 'male'] as const).map((g) => {
                        const active = activeStudioModel.gender === g;
                        return (
                          <button
                            key={g}
                            type="button"
                            onClick={() => {
                              setStudioGenderOverride(g);
                              if (g === 'male') setStudioHijabOverride(false);
                            }}
                            className="min-h-[30px] rounded-full border px-2.5 text-[11px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-card)',
                              borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                              color: active ? '#FFFFFF' : 'var(--text-secondary)',
                            }}
                          >
                            {t(`gender.${g}` as TranslationKey)}
                          </button>
                        );
                      })}
                    </div>

                    {showHijabToggle && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setStudioHijabOverride(true)}
                          className="min-h-[30px] rounded-full border px-2.5 text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: activeStudioModel.hijab
                              ? 'var(--color-burgundy)'
                              : 'var(--color-card)',
                            borderColor: activeStudioModel.hijab
                              ? 'var(--color-burgundy)'
                              : 'var(--border-subtle)',
                            color: activeStudioModel.hijab ? '#FFFFFF' : 'var(--text-secondary)',
                          }}
                        >
                          {t('profile.hijabYes')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudioHijabOverride(false)}
                          className="min-h-[30px] rounded-full border px-2.5 text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: !activeStudioModel.hijab
                              ? 'var(--color-burgundy)'
                              : 'var(--color-card)',
                            borderColor: !activeStudioModel.hijab
                              ? 'var(--color-burgundy)'
                              : 'var(--border-subtle)',
                            color: !activeStudioModel.hijab ? '#FFFFFF' : 'var(--text-secondary)',
                          }}
                        >
                          {t('profile.hijabNo')}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {buildOptions.map((b) => {
                      const active = activeStudioModel.build === b;
                      return (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setStudioBuildOverride(b)}
                          className="min-h-[30px] rounded-full border px-2.5 text-[11px] font-medium cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--color-burgundy-soft)' : 'var(--color-card)',
                            borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                            color: active ? 'var(--color-burgundy)' : 'var(--text-secondary)',
                          }}
                        >
                          {t(`tryon.build.${b}` as TranslationKey)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Pick from Saved Outfits */}
          {validOutfits.length > 0 && (
            <div className="space-y-1.5 border-t pt-3" style={{ borderColor: 'var(--border-soft)' }}>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t('tryon.pickSavedOutfit')}
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {validOutfits.map((outfit) => {
                  const active = activeOutfitId === outfit.id;
                  const outfitValidIds = outfit.itemIds.filter((id) =>
                    items.some((it) => it.id === id),
                  );
                  return (
                    <button
                      key={outfit.id}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        requestIdRef.current += 1;
                        setSelectedIds(outfitValidIds);
                        setActiveOutfitId(outfit.id);
                        setLatestResult(null);
                        setSavedCurrent(false);
                        setSavedLookId(null);
                        setFavoriteCurrent(false);
                        setError(null);
                      }}
                      className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-beige)',
                        borderColor: active ? 'var(--color-burgundy)' : 'transparent',
                        color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                      }}
                    >
                      {outfit.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fallback Consent Checkbox ONLY for legacy personal photos without consent */}
          {effectiveMode === 'user' && avatar && !avatar.consentAcceptedAt && (
            <label
              className="flex items-start gap-2.5 rounded-xl p-3 text-xs cursor-pointer"
              style={{ backgroundColor: 'var(--color-ivory)' }}
            >
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#631722]"
              />
              <span style={{ color: 'var(--text-secondary)' }}>{t('tryon.consentLabel')}</span>
            </label>
          )}

          <button
            type="button"
            disabled={!canGenerate}
            onClick={() => void handleGenerate()}
            className="btn-magic w-full"
          >
            <Sparkles size={16} />
            <span>{loading ? t('tryon.loadingTitle') : t('tryon.generateBtn')}</span>
          </button>
        </div>

        {/* Editorial Shimmer Loading State */}
        {loading && (
          <div className="editorial-card overflow-hidden">
            <div className="magic-shimmer aspect-[3/4] w-full flex flex-col items-center justify-center p-6 text-center">
              <Sparkles size={28} style={{ color: 'var(--color-burgundy)' }} />
              <p className="font-editorial mt-3 text-2xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
                {t('tryon.loadingTitle')}
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {progressNote || t('tryon.loadingSub')}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl px-4 py-3 text-xs font-medium leading-relaxed space-y-2.5"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, white)',
              color: 'var(--color-error)',
            }}
          >
            <p>{error}</p>
            <button
              type="button"
              disabled={!canGenerate}
              onClick={() => void handleGenerate()}
              className="btn-secondary min-h-[36px] px-3 text-xs"
            >
              {t('tryon.retryBtn')}
            </button>
          </div>
        )}

        {/* Latest Result */}
        {latestResult && !loading && (
          <TryOnResultCard
            resultDataUrl={latestResult.imageDataUrl}
            linkedItems={resolvedItems}
            saved={savedCurrent}
            isFavorite={favoriteCurrent}
            onToggleFavorite={async () => {
              if (savingLook) return;
              if (!savedCurrent) {
                setSavingLook(true);
                try {
                  const created = await onSaveLook({
                    outfitId: activeOutfitId,
                    itemIds: resolvedItems.map((i) => i.id).slice(0, 15),
                    resultImageDataUrl: latestResult.imageDataUrl,
                    byteSize: latestResult.byteSize,
                    modelUsed: latestResult.modelUsed.slice(0, 100),
                    isFavorite: true,
                  });
                  setSavedCurrent(true);
                  setFavoriteCurrent(true);
                  if (created?.id) {
                    setSavedLookId(created.id);
                  }
                } catch (err) {
                  setError(err instanceof Error ? err.message : t('common.errorGeneric'));
                } finally {
                  setSavingLook(false);
                }
                return;
              }
              const nextFav = !favoriteCurrent;
              setFavoriteCurrent(nextFav);
              if (savedLookId) {
                try {
                  await onToggleLookFavorite(savedLookId);
                } catch (err) {
                  setFavoriteCurrent(!nextFav);
                  setError(err instanceof Error ? err.message : t('common.errorGeneric'));
                }
              }
            }}
            onSave={async () => {
              if (savedCurrent || savingLook) return;
              setSavingLook(true);
              try {
                const created = await onSaveLook({
                  outfitId: activeOutfitId,
                  itemIds: resolvedItems.map((i) => i.id).slice(0, 15),
                  resultImageDataUrl: latestResult.imageDataUrl,
                  byteSize: latestResult.byteSize,
                  modelUsed: latestResult.modelUsed.slice(0, 100),
                  isFavorite: favoriteCurrent,
                });
                setSavedCurrent(true);
                if (created?.id) {
                  setSavedLookId(created.id);
                }
              } catch (err) {
                setError(err instanceof Error ? err.message : t('common.errorGeneric'));
              } finally {
                setSavingLook(false);
              }
            }}
            onDownload={() => void handleWatermarkedDownload(latestResult.imageDataUrl)}
            onTryAnother={() => {
              setLatestResult(null);
              setSavedCurrent(false);
              setSavedLookId(null);
              setFavoriteCurrent(false);
              onNavigateTab('stylist');
            }}
          />
        )}
      </div>
    </div>
  );
}
