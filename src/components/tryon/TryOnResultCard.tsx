import { useState } from 'react';
import { Bookmark, Check, Download, Heart, Maximize2, Sparkles, Trash2 } from 'lucide-react';
import type { WardrobeItem } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import { LookViewerModal } from './LookViewerModal';

interface TryOnResultCardProps {
  resultDataUrl: string;
  linkedItems?: WardrobeItem[];
  saved?: boolean;
  isFavorite?: boolean;
  onSave?: () => void;
  onToggleFavorite?: () => void;
  onDownload: () => void;
  onDelete?: () => void;
  onTryAnother?: () => void;
}

export function TryOnResultCard({
  resultDataUrl,
  linkedItems = [],
  saved = false,
  isFavorite = false,
  onSave,
  onToggleFavorite,
  onDownload,
  onDelete,
  onTryAnother,
}: TryOnResultCardProps) {
  const { t } = useLanguage();
  const [viewerOpen, setViewerOpen] = useState(false);

  return (
    <>
      <article className="editorial-card overflow-hidden">
        <div className="relative aspect-[3/4] w-full" style={{ backgroundColor: '#FFFFFF' }}>
          <button
            type="button"
            onClick={() => setViewerOpen(true)}
            aria-label={t('tryon.viewFullLook')}
            className="block h-full w-full cursor-pointer"
          >
            <img
              src={resultDataUrl}
              alt="Virtual try-on result"
              className="h-full w-full object-contain"
            />
          </button>

          <span
            className="pointer-events-none absolute top-3 start-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              borderColor: 'color-mix(in srgb, var(--color-gold) 45%, transparent)',
              color: 'var(--color-burgundy)',
            }}
          >
            <Sparkles size={12} style={{ color: 'var(--color-gold)' }} />
            <span>{t('tryon.aiPreviewBadge')}</span>
          </span>

          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label="Toggle favorite look"
              className="absolute top-3 end-3 flex h-10 w-10 items-center justify-center rounded-full shadow-xs cursor-pointer"
              style={{
                backgroundColor: isFavorite ? 'var(--color-burgundy)' : 'rgba(255, 255, 255, 0.92)',
                color: isFavorite ? '#FFFFFF' : 'var(--color-burgundy)',
              }}
            >
              <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}

          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 end-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md"
            style={{ backgroundColor: 'rgba(75, 16, 25, 0.72)' }}
          >
            <Maximize2 size={12} />
            <span>{t('tryon.viewFullLook')}</span>
          </span>
        </div>

        <div className="p-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {onSave && (
              <button
                type="button"
                disabled={saved}
                onClick={onSave}
                className="btn-primary text-xs"
              >
                {saved ? <Check size={15} /> : <Bookmark size={15} />}
                <span>{saved ? t('tryon.savedLook') : t('tryon.saveLook')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDownload}
              className={`btn-secondary text-xs ${onSave ? '' : 'col-span-2'}`}
            >
              <Download size={15} />
              <span>{t('tryon.downloadWatermark')}</span>
            </button>
          </div>

          {(onTryAnother || onDelete) && (
            <div className="flex gap-2">
              {onTryAnother && (
                <button type="button" onClick={onTryAnother} className="btn-secondary flex-1 text-xs">
                  {t('tryon.tryAnother')}
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  aria-label={t('common.delete')}
                  className="btn-secondary px-3.5"
                  style={{ color: 'var(--color-error)' }}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          )}
        </div>
      </article>

      <LookViewerModal
        imageDataUrl={viewerOpen ? resultDataUrl : null}
        linkedItems={linkedItems}
        isFavorite={isFavorite}
        onClose={() => setViewerOpen(false)}
        onToggleFavorite={onToggleFavorite}
        onDownload={onDownload}
        onDelete={onDelete}
      />
    </>
  );
}
