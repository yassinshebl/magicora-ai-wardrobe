import { useEffect } from 'react';
import { Download, Heart, Sparkles, Trash2, X } from 'lucide-react';
import type { WardrobeItem } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';

interface LookViewerModalProps {
  imageDataUrl: string | null;
  linkedItems?: WardrobeItem[];
  isFavorite?: boolean;
  onClose: () => void;
  onSelectPiece?: (item: WardrobeItem) => void;
  onToggleFavorite?: () => void;
  onDownload: () => void;
  onDelete?: () => void;
}

export function LookViewerModal({
  imageDataUrl,
  linkedItems = [],
  isFavorite = false,
  onClose,
  onSelectPiece,
  onToggleFavorite,
  onDownload,
  onDelete,
}: LookViewerModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!imageDataUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [imageDataUrl, onClose]);

  if (!imageDataUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('tryon.viewFullLook')}
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-black/92 p-4 backdrop-blur-xs"
    >
      {/* Top Bar */}
      <div
        className="mx-auto flex w-full max-w-md items-center justify-between gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.92)',
            borderColor: 'color-mix(in srgb, var(--color-gold) 45%, transparent)',
            color: 'var(--color-burgundy)',
          }}
        >
          <Sparkles size={12} style={{ color: 'var(--color-gold)' }} />
          <span>{t('tryon.aiPreviewBadge')}</span>
        </span>

        <div className="flex items-center gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label="Toggle favorite look"
              className="flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
              style={{
                backgroundColor: isFavorite ? 'var(--color-burgundy)' : 'rgba(255, 255, 255, 0.92)',
                color: isFavorite ? '#FFFFFF' : 'var(--color-burgundy)',
              }}
            >
              <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/92 text-[#4B1019] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Full Uncropped Generated Outfit */}
      <div
        className="mx-auto my-2 flex w-full max-w-md flex-1 items-center justify-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={imageDataUrl}
          alt={t('tryon.viewFullLook')}
          className="max-h-[62vh] w-auto max-w-full rounded-2xl bg-white object-contain shadow-2xl"
        />
      </div>

      {/* Linked Pieces + Bottom Actions */}
      <div
        className="mx-auto w-full max-w-md space-y-2.5 pb-2 safe-pb"
        onClick={(e) => e.stopPropagation()}
      >
        {linkedItems.length > 0 && (
          <div className="rounded-xl bg-white/10 p-2.5 space-y-1.5 backdrop-blur-md">
            <p className="text-[11px] font-semibold text-white/85">{t('tryon.piecesUsed')}</p>
            <div className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar">
              {linkedItems.map((piece) => {
                const inner = (
                  <>
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-white p-0.5">
                      <img src={piece.imageDataUrl} alt={piece.name} className="h-full w-full object-contain" />
                    </div>
                    <span className="max-w-[110px] truncate text-[11px] font-medium text-white">
                      {piece.name}
                    </span>
                  </>
                );
                return onSelectPiece ? (
                  <button
                    key={piece.id}
                    type="button"
                    onClick={() => onSelectPiece(piece)}
                    className="flex shrink-0 items-center gap-2 rounded-lg bg-white/12 pe-2.5 p-1 text-start transition-colors hover:bg-white/20 cursor-pointer"
                  >
                    {inner}
                  </button>
                ) : (
                  <div
                    key={piece.id}
                    className="flex shrink-0 items-center gap-2 rounded-lg bg-white/12 pe-2.5 p-1"
                  >
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDownload}
            className="btn-primary flex-1 text-xs"
          >
            <Download size={15} />
            <span>{t('tryon.downloadWatermark')}</span>
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              aria-label={t('common.delete')}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/92 cursor-pointer"
              style={{ color: 'var(--color-error)' }}
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
