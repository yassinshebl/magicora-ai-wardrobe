import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  CLOTHING_CATEGORIES,
  STYLE_TAGS,
  type ClothingCategory,
  type NewWardrobeItem,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { compressImageFile, validateImageFile } from '../../utils/imageCompression';
import {
  createCategoryPlaceholder,
  isCategoryPlaceholderDataUrl,
} from '../../utils/categoryPlaceholder';
import { getApiKey } from '../../services/settings/settingsStorage';
import type { DetectedClosetPiece } from '../../services/ai/geminiClient';
import { generateStudioCatalogCard } from '../../services/ai/studioCatalogService';
import {
  applyColorOverrideToDescription,
  findPresetShadeByName,
} from '../../utils/colorShades';
import { ColorShadePicker } from './ColorShadePicker';

const MAX_PIECES_PER_BATCH = 15;

type ModalStep = 'entry' | 'checklist' | 'review';

interface DraftPiece {
  tempId: string;
  name: string;
  category: ClothingCategory;
  color: string;
  colorHex?: string;
  styleTags: string[];
  visualDescription: string;
  imageDataUrl?: string;
  byteSize?: number;
  isPlaceholder?: boolean;
  generating?: boolean;
  variation: number;
  tagsExpanded?: boolean;
  identityEdited?: boolean;
  colorEdited?: boolean;
}

interface UploadClothesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveItems: (items: NewWardrobeItem[]) => Promise<void>;
  onDetectFromPhoto?: (
    dataUrl: string,
    options?: { hint?: string },
  ) => Promise<DetectedClosetPiece[]>;
  onDescribeFromText?: (text: string) => Promise<DetectedClosetPiece[]>;
  onGenerateStudioCard?: typeof generateStudioCatalogCard;
}

function buildEffectiveDescription(piece: DraftPiece): string {
  const color = piece.color.trim();
  const name = piece.name.trim();
  if (piece.identityEdited || !piece.visualDescription.trim()) {
    const baseParts = [color, name, `(${piece.category})`].filter(Boolean);
    const rebuilt = baseParts.join(' ') || `${piece.category} item`;
    return piece.colorHex
      ? applyColorOverrideToDescription(rebuilt, { color, colorHex: piece.colorHex })
      : rebuilt.slice(0, 400);
  }
  if (piece.colorEdited || piece.colorHex) {
    return applyColorOverrideToDescription(piece.visualDescription, {
      color,
      colorHex: piece.colorHex,
    });
  }
  return piece.visualDescription.trim().slice(0, 400);
}

export function UploadClothesModal({
  isOpen,
  onClose,
  onSaveItems,
  onDetectFromPhoto,
  onDescribeFromText,
  onGenerateStudioCard,
}: UploadClothesModalProps) {
  const { t } = useLanguage();
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  const sessionRef = useRef(0);

  const [step, setStep] = useState<ModalStep>('entry');
  const [scannedPhotoDataUrl, setScannedPhotoDataUrl] = useState<string | null>(null);
  const [textEntry, setTextEntry] = useState('');
  const [missingInput, setMissingInput] = useState('');
  const [pieces, setPieces] = useState<DraftPiece[]>([]);
  const [scanning, setScanning] = useState(false);
  const [addingMissing, setAddingMissing] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      sessionRef.current += 1;
      setStep('entry');
      setScannedPhotoDataUrl(null);
      setTextEntry('');
      setMissingInput('');
      setPieces([]);
      setScanning(false);
      setAddingMissing(false);
      setGeneratingAll(false);
      setSaving(false);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const hasApiKey = Boolean(getApiKey());
  const studioCardFn = onGenerateStudioCard ?? generateStudioCatalogCard;
  const hasAnyPlaceholder = pieces.some((p) => p.isPlaceholder);
  const anyPieceGenerating = generatingAll || pieces.some((p) => p.generating);

  const mapDetectedToDrafts = (detected: DetectedClosetPiece[], existingCount: number): DraftPiece[] => {
    const remainingSlots = Math.max(0, MAX_PIECES_PER_BATCH - existingCount);
    return detected.slice(0, remainingSlots).map((item, idx) => {
      const matched = findPresetShadeByName(item.primaryColor);
      return {
        tempId: `piece_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        name: item.suggestedName,
        category: item.category,
        color: item.primaryColor,
        colorHex: matched?.hex,
        styleTags: item.styleTags.length > 0 ? item.styleTags : ['classic'],
        visualDescription: item.visualDescription,
        variation: 0,
        tagsExpanded: false,
      };
    });
  };

  const handlePhotoSelected = async (file: File | undefined) => {
    if (!file) return;
    const sessionId = sessionRef.current;
    setError(null);

    const check = validateImageFile(file);
    if (!check.valid) {
      setError(t('wardrobe.invalidFile'));
      return;
    }

    if (!hasApiKey || !onDetectFromPhoto) {
      setError(t('wardrobe.detectFailed'));
      return;
    }

    setScanning(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1200,
        maxBytes: 360_000,
      });
      if (!mountedRef.current || sessionRef.current !== sessionId) return;

      const detected = await onDetectFromPhoto(compressed.dataUrl);
      if (!mountedRef.current || sessionRef.current !== sessionId) return;

      if (detected.length === 0) {
        setError(t('wardrobe.noPiecesFound'));
        return;
      }

      setScannedPhotoDataUrl(compressed.dataUrl);
      setPieces(mapDetectedToDrafts(detected, 0));
      setStep('checklist');
    } catch {
      if (!mountedRef.current || sessionRef.current !== sessionId) return;
      setError(t('wardrobe.detectFailed'));
    } finally {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setScanning(false);
      }
    }
  };

  const handleTextEntrySubmit = async () => {
    const trimmed = textEntry.trim();
    if (!trimmed) return;
    const sessionId = sessionRef.current;
    setError(null);

    if (!hasApiKey || !onDescribeFromText) {
      setError(t('wardrobe.detectFailed'));
      return;
    }

    setScanning(true);
    try {
      const detected = await onDescribeFromText(trimmed);
      if (!mountedRef.current || sessionRef.current !== sessionId) return;

      if (detected.length === 0) {
        setError(t('wardrobe.noPiecesFound'));
        return;
      }

      setScannedPhotoDataUrl(null);
      setPieces(mapDetectedToDrafts(detected, 0));
      setTextEntry('');
      setStep('checklist');
    } catch {
      if (!mountedRef.current || sessionRef.current !== sessionId) return;
      setError(t('wardrobe.detectFailed'));
    } finally {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setScanning(false);
      }
    }
  };

  const renderCardForPiece = async (
    piece: DraftPiece,
    variation: number,
  ): Promise<{ dataUrl: string; byteSize: number; isPlaceholder: boolean }> => {
    const desc = buildEffectiveDescription(piece);
    const card = await studioCardFn({
      visualDescription: desc,
      category: piece.category,
      color: piece.color,
      colorHex: piece.colorHex,
      sourceImageDataUrl:
        scannedPhotoDataUrl && !piece.identityEdited && !piece.colorEdited
          ? scannedPhotoDataUrl
          : undefined,
      variation,
    }).catch(() => null);

    if (card) {
      return {
        dataUrl: card.dataUrl,
        byteSize: card.byteSize,
        isPlaceholder: false,
      };
    }

    const fallback = createCategoryPlaceholder(piece.category);
    return {
      dataUrl: fallback.dataUrl,
      byteSize: fallback.byteSize,
      isPlaceholder: true,
    };
  };

  const handleGenerateStudioCards = async () => {
    if (pieces.length === 0 || generatingAll) return;
    const sessionId = sessionRef.current;
    setError(null);
    setStep('review');
    setGeneratingAll(true);

    const snapshot = [...pieces];
    setPieces((prev) => prev.map((p) => ({ ...p, generating: true })));

    let cursor = 0;
    const workers = Array.from({ length: Math.min(2, snapshot.length) }, async () => {
      while (cursor < snapshot.length) {
        if (!mountedRef.current || sessionRef.current !== sessionId) return;
        const target = snapshot[cursor++];
        const rendered = await renderCardForPiece(target, target.variation);
        if (!mountedRef.current || sessionRef.current !== sessionId) return;

        setPieces((prev) =>
          prev.map((p) =>
            p.tempId === target.tempId
              ? {
                  ...p,
                  imageDataUrl: rendered.dataUrl,
                  byteSize: rendered.byteSize,
                  isPlaceholder: rendered.isPlaceholder,
                  generating: false,
                }
              : p,
          ),
        );
      }
    });

    await Promise.all(workers);
    if (mountedRef.current && sessionRef.current === sessionId) {
      setGeneratingAll(false);
    }
  };

  const handleRedrawPiece = async (tempId: string) => {
    const target = pieces.find((p) => p.tempId === tempId);
    if (!target || target.generating) return;
    const sessionId = sessionRef.current;
    const nextVariation = target.variation + 1;

    setPieces((prev) =>
      prev.map((p) =>
        p.tempId === tempId ? { ...p, generating: true, variation: nextVariation } : p,
      ),
    );

    const rendered = await renderCardForPiece(target, nextVariation);
    if (!mountedRef.current || sessionRef.current !== sessionId) return;

    setPieces((prev) =>
      prev.map((p) =>
        p.tempId === tempId
          ? {
              ...p,
              imageDataUrl: rendered.dataUrl,
              byteSize: rendered.byteSize,
              isPlaceholder: rendered.isPlaceholder,
              generating: false,
            }
          : p,
      ),
    );
  };

  const handleAddMissingPiece = async () => {
    const trimmed = missingInput.trim();
    if (!trimmed || addingMissing || pieces.length >= MAX_PIECES_PER_BATCH) return;
    const sessionId = sessionRef.current;
    setError(null);
    setAddingMissing(true);

    try {
      let detected: DetectedClosetPiece[] = [];
      if (scannedPhotoDataUrl && onDetectFromPhoto) {
        detected = await onDetectFromPhoto(scannedPhotoDataUrl, { hint: trimmed });
      }
      if (!mountedRef.current || sessionRef.current !== sessionId) return;
      if (detected.length === 0 && onDescribeFromText) {
        detected = await onDescribeFromText(trimmed);
      }
      if (!mountedRef.current || sessionRef.current !== sessionId) return;

      if (detected.length === 0) {
        setError(t('wardrobe.noPiecesFound'));
        return;
      }

      const newDrafts = mapDetectedToDrafts(detected, pieces.length);
      setMissingInput('');

      if (step === 'checklist') {
        setPieces((prev) => [...prev, ...newDrafts].slice(0, MAX_PIECES_PER_BATCH));
      } else {
        // On Review step: add into review list and generate their Studio Cards immediately (no auto-save!)
        const pending = newDrafts.map((d) => ({ ...d, generating: true }));
        setPieces((prev) => [...prev, ...pending].slice(0, MAX_PIECES_PER_BATCH));

        for (const draft of pending) {
          if (!mountedRef.current || sessionRef.current !== sessionId) return;
          const rendered = await renderCardForPiece(draft, 0);
          if (!mountedRef.current || sessionRef.current !== sessionId) return;
          setPieces((prev) =>
            prev.map((p) =>
              p.tempId === draft.tempId
                ? {
                    ...p,
                    imageDataUrl: rendered.dataUrl,
                    byteSize: rendered.byteSize,
                    isPlaceholder: rendered.isPlaceholder,
                    generating: false,
                  }
                : p,
            ),
          );
        }
      }
    } catch {
      if (!mountedRef.current || sessionRef.current !== sessionId) return;
      setError(t('wardrobe.detectFailed'));
    } finally {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setAddingMissing(false);
      }
    }
  };

  const updatePiece = (tempId: string, patch: Partial<DraftPiece>) => {
    const editedIdentity = 'name' in patch || 'category' in patch;
    const editedColor = 'color' in patch || 'colorHex' in patch;
    setPieces((prev) =>
      prev.map((p) =>
        p.tempId === tempId
          ? {
              ...p,
              ...patch,
              ...(editedIdentity ? { identityEdited: true } : {}),
              ...(editedColor ? { colorEdited: true } : {}),
            }
          : p,
      ),
    );
  };

  const togglePieceStyle = (tempId: string, tag: string) => {
    setPieces((prev) =>
      prev.map((p) => {
        if (p.tempId !== tempId) return p;
        const exists = p.styleTags.includes(tag);
        return {
          ...p,
          styleTags: exists ? p.styleTags.filter((s) => s !== tag) : [...p.styleTags, tag],
        };
      }),
    );
  };

  const handleFinishAndSave = async () => {
    if (pieces.length === 0 || saving || anyPieceGenerating) return;
    const sessionId = sessionRef.current;
    setSaving(true);
    setError(null);
    try {
      await onSaveItems(
        pieces.map((p) => {
          const fallback = createCategoryPlaceholder(p.category);
          const imageDataUrl = p.imageDataUrl || fallback.dataUrl;
          const byteSize = p.byteSize || fallback.byteSize;
          const finalDescription = buildEffectiveDescription(p).slice(0, 400);
          return {
            name: (p.name.trim() || 'New Piece').slice(0, 120),
            category: p.category,
            color: p.color.trim().slice(0, 60),
            ...(p.colorHex ? { colorHex: p.colorHex.slice(0, 16) } : {}),
            visualDescription: finalDescription,
            styleTags: (p.styleTags.length > 0 ? p.styleTags : ['classic']).slice(0, 12),
            imageDataUrl,
            byteSize,
            isFavorite: false,
          };
        }),
      );
      if (mountedRef.current && sessionRef.current === sessionId) {
        onClose();
      }
    } catch (err) {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setError(err instanceof Error ? err.message : t('common.errorGeneric'));
      }
    } finally {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setSaving(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('wardrobe.uploadTitle')}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-xs"
    >
      <div className="editorial-card max-h-[92vh] w-full max-w-md overflow-y-auto rounded-b-none sm:rounded-b-[16px] p-5 animate-fade-in">
        <div
          className="flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <div>
            <h2 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
              {t('wardrobe.uploadTitle')}
            </h2>
            {step !== 'entry' && (
              <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                {step === 'checklist'
                  ? t('wardrobe.stepChecklistSub', { count: pieces.length, max: MAX_PIECES_PER_BATCH })
                  : t('wardrobe.stepReviewSub', { count: pieces.length })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg px-3 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, white)',
                color: 'var(--color-error)',
              }}
            >
              {error}
            </div>
          )}

          {/* STEP 0: UNIFIED ENTRY (PHOTO/CAMERA OR TEXT) */}
          {step === 'entry' && (
            <div className="space-y-4">
              <div
                className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-ivory)',
                  borderColor: 'var(--border-soft)',
                  color: 'var(--text-secondary)',
                }}
              >
                <p className="font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                  {t('wardrobe.maxPiecesNote')}
                </p>
                <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {t('wardrobe.unifiedEntryHint')}
                </p>
              </div>

              {/* Option 1: By Photo / Camera */}
              <div className="space-y-2">
                <p
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--color-gold)' }}
                >
                  {t('wardrobe.entryByPhoto')}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => galleryInputRef.current?.click()}
                    className="btn-primary text-xs"
                  >
                    <ImagePlus size={16} />
                    <span>{t('wardrobe.pickGallery')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => cameraInputRef.current?.click()}
                    className="btn-secondary text-xs"
                  >
                    <Camera size={16} />
                    <span>{t('wardrobe.takePhoto')}</span>
                  </button>
                </div>

                <input
                  ref={galleryInputRef}
                  data-testid="unified-photo-input"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handlePhotoSelected(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    void handlePhotoSelected(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1" style={{ backgroundColor: 'var(--border-soft)' }} />
                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {t('wardrobe.orDivider')}
                </span>
                <div className="h-px flex-1" style={{ backgroundColor: 'var(--border-soft)' }} />
              </div>

              {/* Option 2: Add by Text */}
              <div className="space-y-2">
                <p
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--color-gold)' }}
                >
                  <Type size={13} />
                  <span>{t('wardrobe.entryByText')}</span>
                </p>
                <textarea
                  rows={3}
                  value={textEntry}
                  onChange={(e) => setTextEntry(e.target.value)}
                  placeholder={t('wardrobe.textEntryPlaceholder')}
                  className="w-full rounded-xl border p-3 text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--color-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  disabled={scanning || !textEntry.trim()}
                  onClick={() => void handleTextEntrySubmit()}
                  className="btn-magic w-full text-xs"
                >
                  <Sparkles size={15} />
                  <span>{scanning ? t('wardrobe.scanningPhoto') : t('wardrobe.findFromTextBtn')}</span>
                </button>
              </div>

              {scanning && (
                <p className="text-center text-xs font-medium" style={{ color: 'var(--color-burgundy)' }}>
                  {t('wardrobe.scanningPhoto')}
                </p>
              )}
            </div>
          )}

          {/* STEP 1: CHECKLIST PREVIEW (0 CLOUDFLARE CREDITS USED YET) */}
          {step === 'checklist' && (
            <div className="space-y-3.5">
              <div
                className="rounded-xl border px-3 py-2 text-[11px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-ivory)',
                  borderColor: 'var(--border-soft)',
                  color: 'var(--text-secondary)',
                }}
              >
                {t('wardrobe.checklistHint')}
              </div>

              <div className="space-y-2.5">
                {pieces.map((piece, idx) => (
                  <div
                    key={piece.tempId}
                    className="rounded-xl border p-3 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--color-ivory)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold"
                        style={{ color: 'var(--color-burgundy)' }}
                      >
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white"
                          style={{ backgroundColor: 'var(--color-burgundy)' }}
                        >
                          {idx + 1}
                        </span>
                        <span>{t(`cat.${piece.category}` as TranslationKey)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setPieces((prev) => prev.filter((p) => p.tempId !== piece.tempId))}
                        aria-label={t('common.delete')}
                        className="p-1.5 rounded-md cursor-pointer"
                        style={{ color: 'var(--color-error)' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <input
                      type="text"
                      maxLength={120}
                      value={piece.name}
                      onChange={(e) => updatePiece(piece.tempId, { name: e.target.value })}
                      aria-label={t('wardrobe.itemName')}
                      className="w-full min-h-[40px] rounded-lg border px-3 text-sm font-medium"
                      style={{
                        backgroundColor: 'var(--color-card)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />

                    <div className="space-y-2">
                      <select
                        value={piece.category}
                        onChange={(e) =>
                          updatePiece(piece.tempId, {
                            category: e.target.value as ClothingCategory,
                          })
                        }
                        aria-label={t('wardrobe.category')}
                        className="w-full min-h-[38px] rounded-lg border px-2.5 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--color-card)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {CLOTHING_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {t(`cat.${cat}` as TranslationKey)}
                          </option>
                        ))}
                      </select>

                      <ColorShadePicker
                        compact
                        color={piece.color}
                        colorHex={piece.colorHex}
                        onChange={(next) =>
                          updatePiece(piece.tempId, {
                            color: next.color,
                            colorHex: next.colorHex,
                          })
                        }
                      />
                    </div>

                    {/* Compact AI Style Chips + Expandable "Edit tags" */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {piece.styleTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--color-burgundy-soft)',
                              color: 'var(--color-burgundy)',
                            }}
                          >
                            {t(`style.${tag}` as TranslationKey)}
                          </span>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updatePiece(piece.tempId, { tagsExpanded: !piece.tagsExpanded })
                          }
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--color-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <span>{t('wardrobe.editTags')}</span>
                          {piece.tagsExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                        </button>
                      </div>

                      {piece.tagsExpanded && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {STYLE_TAGS.map((tag) => {
                            const active = piece.styleTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => togglePieceStyle(piece.tempId, tag)}
                                className="rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                                style={{
                                  backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-card)',
                                  borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                                }}
                              >
                                {t(`style.${tag}` as TranslationKey)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Missing a piece? Add by text */}
              {pieces.length < MAX_PIECES_PER_BATCH && (
                <div
                  className="rounded-xl border p-3 space-y-2"
                  style={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                    {t('wardrobe.missingPieceLabel')}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={missingInput}
                      onChange={(e) => setMissingInput(e.target.value)}
                      placeholder={t('wardrobe.missingPiecePlaceholder')}
                      className="min-w-0 flex-1 min-h-[40px] rounded-lg border px-3 text-xs"
                      style={{
                        backgroundColor: 'var(--color-ivory)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={addingMissing || !missingInput.trim()}
                      onClick={() => void handleAddMissingPiece()}
                      className="btn-secondary min-h-[40px] shrink-0 px-3 text-xs"
                    >
                      <Plus size={14} />
                      <span>{addingMissing ? '...' : t('wardrobe.addPieceBtn')}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('entry');
                    setPieces([]);
                    setScannedPhotoDataUrl(null);
                  }}
                  className="btn-secondary px-3 text-xs"
                >
                  {t('common.back')}
                </button>
                <button
                  type="button"
                  disabled={pieces.length === 0}
                  onClick={() => void handleGenerateStudioCards()}
                  className="btn-magic flex-1 text-xs"
                >
                  <Sparkles size={15} />
                  <span>{t('wardrobe.generateCardsBtn', { count: pieces.length })}</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: STUDIO ILLUSTRATIONS REVIEW & FINISH */}
          {step === 'review' && (
            <div className="space-y-3.5">
              {hasAnyPlaceholder && !anyPieceGenerating && (
                <div
                  className="rounded-xl border px-3 py-2 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--color-ivory)',
                    borderColor: 'var(--color-gold)',
                    color: 'var(--color-burgundy-dark)',
                  }}
                >
                  {t('wardrobe.placeholderAutoUpgradeNote')}
                </div>
              )}

              <div className="space-y-3">
                {pieces.map((piece) => (
                  <div
                    key={piece.tempId}
                    className="rounded-xl border p-3.5 space-y-3"
                    style={{
                      backgroundColor: 'var(--color-ivory)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex gap-3">
                      <div
                        className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border flex items-center justify-center"
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderColor: 'var(--border-soft)',
                        }}
                      >
                        {piece.generating || !piece.imageDataUrl ? (
                          <div className="magic-shimmer h-full w-full flex items-center justify-center">
                            <Sparkles size={18} style={{ color: 'var(--color-burgundy)' }} />
                          </div>
                        ) : (
                          <img
                            src={piece.imageDataUrl}
                            alt={piece.name}
                            className="h-full w-full object-contain p-1.5"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--color-card)',
                              color: piece.generating
                                ? 'var(--color-burgundy)'
                                : piece.isPlaceholder ||
                                    (piece.imageDataUrl &&
                                      isCategoryPlaceholderDataUrl(piece.imageDataUrl))
                                  ? 'var(--color-gold)'
                                  : 'var(--color-success)',
                            }}
                          >
                            {piece.generating
                              ? t('wardrobe.creatingStudioCard')
                              : piece.isPlaceholder
                                ? t('wardrobe.placeholderBadge')
                                : t('wardrobe.studioCardBadge')}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPieces((prev) => prev.filter((p) => p.tempId !== piece.tempId))
                            }
                            aria-label={t('common.delete')}
                            className="p-1.5 rounded-md cursor-pointer"
                            style={{ color: 'var(--color-error)' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={piece.generating}
                          onClick={() => void handleRedrawPiece(piece.tempId)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--color-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--color-burgundy-dark)',
                          }}
                        >
                          <RefreshCw size={12} />
                          <span>{t('wardrobe.redrawCard')}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      <input
                        type="text"
                        maxLength={120}
                        value={piece.name}
                        onChange={(e) => updatePiece(piece.tempId, { name: e.target.value })}
                        aria-label={t('wardrobe.itemName')}
                        className="w-full min-h-[40px] rounded-lg border px-3 text-sm"
                        style={{
                          backgroundColor: 'var(--color-card)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />

                      <div className="space-y-2">
                        <select
                          value={piece.category}
                          onChange={(e) =>
                            updatePiece(piece.tempId, {
                              category: e.target.value as ClothingCategory,
                            })
                          }
                          aria-label={t('wardrobe.category')}
                          className="w-full min-h-[38px] rounded-lg border px-2.5 text-xs font-medium"
                          style={{
                            backgroundColor: 'var(--color-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {CLOTHING_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {t(`cat.${cat}` as TranslationKey)}
                            </option>
                          ))}
                        </select>

                        <ColorShadePicker
                          compact
                          color={piece.color}
                          colorHex={piece.colorHex}
                          onChange={(next) =>
                            updatePiece(piece.tempId, {
                              color: next.color,
                              colorHex: next.colorHex,
                            })
                          }
                        />
                      </div>

                      {/* Compact AI Style Chips + Expandable "Edit tags" */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {piece.styleTags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: 'var(--color-burgundy-soft)',
                                color: 'var(--color-burgundy)',
                              }}
                            >
                              {t(`style.${tag}` as TranslationKey)}
                            </span>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              updatePiece(piece.tempId, { tagsExpanded: !piece.tagsExpanded })
                            }
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-card)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <span>{t('wardrobe.editTags')}</span>
                            {piece.tagsExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                          </button>
                        </div>

                        {piece.tagsExpanded && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {STYLE_TAGS.map((tag) => {
                              const active = piece.styleTags.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => togglePieceStyle(piece.tempId, tag)}
                                  className="rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                                  style={{
                                    backgroundColor: active
                                      ? 'var(--color-burgundy)'
                                      : 'var(--color-card)',
                                    borderColor: active
                                      ? 'var(--color-burgundy)'
                                      : 'var(--border-subtle)',
                                    color: active ? '#FFFFFF' : 'var(--text-secondary)',
                                  }}
                                >
                                  {t(`style.${tag}` as TranslationKey)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Still allow adding a missed piece on Review page (appends without saving!) */}
              {pieces.length < MAX_PIECES_PER_BATCH && (
                <div
                  className="rounded-xl border p-3 space-y-2"
                  style={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                    {t('wardrobe.missingPieceLabel')}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={missingInput}
                      onChange={(e) => setMissingInput(e.target.value)}
                      placeholder={t('wardrobe.missingPiecePlaceholder')}
                      className="min-w-0 flex-1 min-h-[40px] rounded-lg border px-3 text-xs"
                      style={{
                        backgroundColor: 'var(--color-ivory)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={addingMissing || !missingInput.trim()}
                      onClick={() => void handleAddMissingPiece()}
                      className="btn-secondary min-h-[40px] shrink-0 px-3 text-xs"
                    >
                      <Plus size={14} />
                      <span>{addingMissing ? '...' : t('wardrobe.addPieceBtn')}</span>
                    </button>
                  </div>
                </div>
              )}

              {pieces.length > 0 && (
                <button
                  type="button"
                  disabled={saving || anyPieceGenerating}
                  onClick={() => void handleFinishAndSave()}
                  className="btn-primary w-full"
                >
                  <Check size={16} />
                  <span>
                    {saving
                      ? t('common.loading')
                      : anyPieceGenerating
                        ? t('wardrobe.creatingStudioCard')
                        : t('wardrobe.finishAndSave', { count: pieces.length })}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
