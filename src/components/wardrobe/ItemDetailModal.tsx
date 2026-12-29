import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import {
  CLOTHING_CATEGORIES,
  STYLE_TAGS,
  type ClothingCategory,
  type WardrobeItem,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import type { DetectedClosetPiece } from '../../services/ai/geminiClient';
import { generateStudioCatalogCard } from '../../services/ai/studioCatalogService';
import { applyColorOverrideToDescription } from '../../utils/colorShades';
import { ColorShadePicker } from './ColorShadePicker';

interface ItemDetailModalProps {
  item: WardrobeItem | null;
  onClose: () => void;
  onSave: (itemId: string, patch: Partial<Omit<WardrobeItem, 'id' | 'createdAt'>>) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
  onDescribeFromText?: (text: string) => Promise<DetectedClosetPiece[]>;
  onGenerateStudioCard?: typeof generateStudioCatalogCard;
}

export function ItemDetailModal({
  item,
  onClose,
  onSave,
  onDelete,
  onDescribeFromText,
  onGenerateStudioCard,
}: ItemDetailModalProps) {
  const { t } = useLanguage();
  const mountedRef = useRef(true);
  const sessionRef = useRef(0);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ClothingCategory>('tops');
  const [color, setColor] = useState('');
  const [colorHex, setColorHex] = useState<string | undefined>(undefined);
  const [visualDescription, setVisualDescription] = useState('');
  const [identityEdited, setIdentityEdited] = useState(false);
  const [colorEdited, setColorEdited] = useState(false);
  const [styleTags, setStyleTags] = useState<string[]>([]);
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [byteSize, setByteSize] = useState(0);
  const [redrawVariation, setRedrawVariation] = useState(0);
  const [redrawing, setRedrawing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
    };
  }, []);

  useEffect(() => {
    sessionRef.current += 1;
    if (!item) return;
    setName(item.name);
    setCategory(item.category);
    setColor(item.color);
    setColorHex(item.colorHex);
    setVisualDescription(item.visualDescription ?? '');
    setIdentityEdited(false);
    setColorEdited(false);
    setStyleTags(item.styleTags);
    setImageDataUrl(item.imageDataUrl);
    setByteSize(item.byteSize);
    setRedrawVariation(0);
    setRedrawing(false);
    setActionError(null);
    setConfirmDelete(false);
    setSaving(false);
  }, [item]);

  if (!item) return null;

  const studioCardFn = onGenerateStudioCard ?? generateStudioCatalogCard;

  const buildCurrentDescription = (
    baseDescOverride?: string,
    trustOverrideAsFresh = false,
  ): string => {
    const activeBase = (baseDescOverride ?? visualDescription).trim();
    const trimmedName = name.trim() || item.name;
    const trimmedColor = color.trim();
    if ((!trustOverrideAsFresh && identityEdited) || !activeBase) {
      const rebuilt = `${trimmedColor ? `${trimmedColor} ` : ''}${trimmedName} (${category})`.trim();
      return colorHex
        ? applyColorOverrideToDescription(rebuilt, { color: trimmedColor, colorHex })
        : rebuilt.slice(0, 400);
    }
    if (colorEdited || colorHex) {
      return applyColorOverrideToDescription(activeBase, { color: trimmedColor, colorHex });
    }
    return activeBase.slice(0, 400);
  };

  const toggleTag = (tag: string) => {
    setStyleTags((prev) => (prev.includes(tag) ? prev.filter((s) => s !== tag) : [...prev, tag]));
  };

  const handleRedraw = async () => {
    if (redrawing) return;
    const sessionId = sessionRef.current;
    setRedrawing(true);
    setActionError(null);
    try {
      let baseDesc = visualDescription.trim();
      let freshFromGemini = false;
      if ((!baseDesc || identityEdited) && onDescribeFromText) {
        const query = `${color.trim()} ${name.trim() || item.name} (${category})`.trim();
        const expanded = await onDescribeFromText(query).catch(() => []);
        if (!mountedRef.current || sessionRef.current !== sessionId) return;
        if (expanded[0]?.visualDescription) {
          baseDesc = expanded[0].visualDescription;
          freshFromGemini = true;
          setVisualDescription(baseDesc);
          setIdentityEdited(false);
        }
      }

      const nextVariation = redrawVariation + 1;
      setRedrawVariation(nextVariation);
      const effectiveDesc = buildCurrentDescription(baseDesc, freshFromGemini);
      const card = await studioCardFn({
        visualDescription: effectiveDesc,
        category,
        color: color.trim(),
        colorHex,
        variation: nextVariation,
      });
      if (!mountedRef.current || sessionRef.current !== sessionId) return;
      if (!card) {
        setActionError(t('common.errorGeneric'));
        return;
      }
      setImageDataUrl(card.dataUrl);
      setByteSize(card.byteSize);
    } catch (err) {
      if (!mountedRef.current || sessionRef.current !== sessionId) return;
      setActionError(err instanceof Error ? err.message : t('common.errorGeneric'));
    } finally {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setRedrawing(false);
      }
    }
  };

  const handleSave = async () => {
    if (saving || redrawing) return;
    const sessionId = sessionRef.current;
    setSaving(true);
    setActionError(null);
    try {
      const computedDesc = buildCurrentDescription();
      const patch: Partial<Omit<WardrobeItem, 'id' | 'createdAt'>> = {
        name: (name.trim() || item.name).slice(0, 120),
        category,
        color: color.trim().slice(0, 60),
        ...(colorHex
          ? { colorHex: colorHex.slice(0, 16) }
          : item.colorHex
            ? { colorHex: undefined }
            : {}),
        ...(computedDesc ? { visualDescription: computedDesc.slice(0, 400) } : {}),
        styleTags: styleTags.slice(0, 12),
        ...(imageDataUrl && imageDataUrl !== item.imageDataUrl
          ? { imageDataUrl, byteSize }
          : {}),
      };
      await onSave(item.id, patch);
      if (mountedRef.current && sessionRef.current === sessionId) {
        onClose();
      }
    } catch (err) {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setActionError(err instanceof Error ? err.message : t('common.errorGeneric'));
      }
    } finally {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setSaving(false);
      }
    }
  };

  const handleDelete = async () => {
    if (saving) return;
    const sessionId = sessionRef.current;
    setSaving(true);
    setActionError(null);
    try {
      await onDelete(item.id);
      if (mountedRef.current && sessionRef.current === sessionId) {
        onClose();
      }
    } catch (err) {
      if (mountedRef.current && sessionRef.current === sessionId) {
        setActionError(err instanceof Error ? err.message : t('common.errorGeneric'));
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
      aria-label={t('wardrobe.editItem')}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-xs"
    >
      <div className="editorial-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-b-none sm:rounded-b-[16px] p-5 animate-fade-in">
        <div
          className="flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <h2 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('wardrobe.editItem')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex flex-col items-center gap-2.5">
            <div
              className="mx-auto aspect-square w-44 overflow-hidden rounded-xl border flex items-center justify-center"
              style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--border-subtle)' }}
            >
              {redrawing ? (
                <div className="magic-shimmer h-full w-full flex items-center justify-center">
                  <Sparkles size={22} style={{ color: 'var(--color-burgundy)' }} />
                </div>
              ) : (
                <img
                  src={imageDataUrl || item.imageDataUrl}
                  alt={item.name}
                  className="h-full w-full object-contain p-2"
                />
              )}
            </div>
            <button
              type="button"
              disabled={redrawing || saving}
              onClick={() => void handleRedraw()}
              className="btn-secondary min-h-[38px] px-3.5 text-xs"
            >
              <RefreshCw size={14} className={redrawing ? 'animate-spin' : ''} />
              <span>{redrawing ? t('wardrobe.creatingStudioCard') : t('wardrobe.redrawCard')}</span>
            </button>
          </div>

          {actionError && (
            <div
              role="alert"
              className="rounded-lg px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, white)',
                color: 'var(--color-error)',
              }}
            >
              {actionError}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('wardrobe.itemName')}
              </label>
              <input
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setIdentityEdited(true);
                }}
                className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--color-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('wardrobe.category')}
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as ClothingCategory);
                  setIdentityEdited(true);
                }}
                className="w-full min-h-[44px] rounded-lg border px-2.5 text-xs font-medium"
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
            </div>

            <div>
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('wardrobe.color')}
              </p>
              <ColorShadePicker
                color={color}
                colorHex={colorHex}
                onChange={(next) => {
                  setColor(next.color);
                  setColorHex(next.colorHex);
                  setColorEdited(true);
                }}
              />
            </div>

            <div>
              <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {t('wardrobe.styleTags')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STYLE_TAGS.map((tag) => {
                  const active = styleTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-beige)',
                        borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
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

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              disabled={saving || redrawing}
              onClick={() => void handleSave()}
              className="btn-primary flex-1"
            >
              {t('common.save')}
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDelete(true)}
                className="btn-secondary px-3.5"
                style={{ color: 'var(--color-error)' }}
                aria-label={t('common.delete')}
              >
                <Trash2 size={16} />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDelete()}
                className="btn-primary px-4 text-xs"
                style={{ backgroundColor: 'var(--color-error)', borderColor: 'var(--color-error)' }}
              >
                {t('common.delete')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
