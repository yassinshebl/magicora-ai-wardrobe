import { useEffect, useMemo, useState } from 'react';
import { Download, Heart, Maximize2, Plus, Shirt, Sparkles, Trash2 } from 'lucide-react';
import {
  CLOTHING_CATEGORIES,
  type ClothingCategory,
  type NewWardrobeItem,
  type TryOnLook,
  type WardrobeItem,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { applyMagicoraWatermark, downloadDataUrl } from '../../utils/watermark';
import { WardrobeCard } from './WardrobeCard';
import { UploadClothesModal } from './UploadClothesModal';
import { ItemDetailModal } from './ItemDetailModal';
import { LookViewerModal } from '../tryon/LookViewerModal';
import type { DetectedClosetPiece } from '../../services/ai/geminiClient';
import type { generateStudioCatalogCard } from '../../services/ai/studioCatalogService';

export type WardrobeViewMode = 'pieces' | 'looks';

interface WardrobeScreenProps {
  items: WardrobeItem[];
  looks?: TryOnLook[];
  initialView?: WardrobeViewMode;
  viewSwitchToken?: number;
  onAddItem: (item: NewWardrobeItem) => Promise<WardrobeItem>;
  onUpdateItem: (itemId: string, patch: Partial<Omit<WardrobeItem, 'id' | 'createdAt'>>) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onToggleFavorite: (itemId: string) => Promise<void>;
  onToggleLookFavorite?: (lookId: string) => Promise<void>;
  onDeleteLook?: (lookId: string) => Promise<void>;
  onDetectFromPhoto?: (
    dataUrl: string,
    options?: { hint?: string },
  ) => Promise<DetectedClosetPiece[]>;
  onDescribeFromText?: (text: string) => Promise<DetectedClosetPiece[]>;
  onGenerateStudioCard?: typeof generateStudioCatalogCard;
}

export function WardrobeScreen({
  items,
  looks = [],
  initialView = 'pieces',
  viewSwitchToken,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onToggleFavorite,
  onToggleLookFavorite,
  onDeleteLook,
  onDetectFromPhoto,
  onDescribeFromText,
  onGenerateStudioCard,
}: WardrobeScreenProps) {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<WardrobeViewMode>(initialView);
  const [selectedCategory, setSelectedCategory] = useState<'all' | ClothingCategory>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<WardrobeItem | null>(null);
  const [viewingLookId, setViewingLookId] = useState<string | null>(null);

  useEffect(() => {
    if (viewSwitchToken !== undefined) {
      setViewMode(initialView);
    }
  }, [initialView, viewSwitchToken]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (favoritesOnly && !item.isFavorite) return false;
      return true;
    });
  }, [favoritesOnly, items, selectedCategory]);

  const filteredLooks = useMemo(() => {
    return looks.filter((look) => (!favoritesOnly ? true : look.isFavorite));
  }, [favoritesOnly, looks]);

  const viewingLook = looks.find((l) => l.id === viewingLookId) ?? null;
  const viewingLookItems = useMemo(() => {
    if (!viewingLook) return [];
    return viewingLook.itemIds
      .map((id) => items.find((it) => it.id === id))
      .filter((it): it is WardrobeItem => Boolean(it));
  }, [items, viewingLook]);

  const handleSaveBatch = async (newItems: NewWardrobeItem[]) => {
    for (const item of newItems) {
      await onAddItem(item);
    }
  };

  const handleWatermarkedDownload = async (imageDataUrl: string, suffix = 'look') => {
    try {
      const watermarked = await applyMagicoraWatermark(imageDataUrl);
      downloadDataUrl(watermarked, `magicora-${suffix}-${Date.now()}.jpg`);
    } catch {
      downloadDataUrl(imageDataUrl, `magicora-${suffix}-${Date.now()}.jpg`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="font-editorial text-3xl font-bold leading-tight" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('wardrobe.title')}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {t('wardrobe.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFavoritesOnly((prev) => !prev)}
          aria-pressed={favoritesOnly}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: favoritesOnly ? 'var(--color-burgundy)' : 'var(--color-card)',
            borderColor: favoritesOnly ? 'var(--color-burgundy)' : 'var(--border-subtle)',
            color: favoritesOnly ? '#FFFFFF' : 'var(--color-burgundy)',
          }}
        >
          <Heart size={14} fill={favoritesOnly ? 'currentColor' : 'none'} />
          <span>{t('wardrobe.favoritesOnly')}</span>
        </button>
      </div>

      {/* Clean 2-Tab Switcher: Pieces | Saved Looks */}
      <div
        className="grid grid-cols-2 gap-1 rounded-xl p-1"
        style={{ backgroundColor: 'var(--color-beige)' }}
      >
        <button
          type="button"
          onClick={() => setViewMode('pieces')}
          className="min-h-[40px] rounded-lg text-xs font-semibold transition-all cursor-pointer"
          style={{
            backgroundColor: viewMode === 'pieces' ? 'var(--color-burgundy)' : 'transparent',
            color: viewMode === 'pieces' ? '#FFFFFF' : 'var(--color-burgundy-dark)',
          }}
        >
          {t('wardrobe.tabPieces')} ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('looks')}
          className="min-h-[40px] rounded-lg text-xs font-semibold transition-all cursor-pointer"
          style={{
            backgroundColor: viewMode === 'looks' ? 'var(--color-burgundy)' : 'transparent',
            color: viewMode === 'looks' ? '#FFFFFF' : 'var(--color-burgundy-dark)',
          }}
        >
          {t('wardrobe.tabLooks')} ({looks.length})
        </button>
      </div>

      {viewMode === 'pieces' ? (
        <>
          {/* Category Filter Strip */}
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {(['all', ...CLOTHING_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className="shrink-0 min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-beige)',
                    borderColor: active ? 'var(--color-burgundy)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                  }}
                >
                  {t(`cat.${cat}` as TranslationKey)}
                </button>
              );
            })}
          </div>

          {/* Wardrobe Grid or Empty State */}
          {items.length === 0 ? (
            <div className="editorial-card p-8 text-center">
              <div
                className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--color-beige)', color: 'var(--color-burgundy)' }}
              >
                <Shirt size={22} />
              </div>
              <p className="font-editorial text-xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
                {t('wardrobe.emptyTitle')}
              </p>
              <p className="mt-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {t('wardrobe.emptyDesc')}
              </p>
              <p
                className="mt-3 rounded-lg px-3 py-2 text-[11px]"
                style={{ backgroundColor: 'var(--color-ivory)', color: 'var(--text-secondary)' }}
              >
                {t('wardrobe.emptyTip')}
              </p>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="btn-primary mt-5"
              >
                <Plus size={17} />
                <span>{t('wardrobe.addClothes')}</span>
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="editorial-card p-8 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                {t('wardrobe.emptyFiltered')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filteredItems.map((item) => (
                <WardrobeCard
                  key={item.id}
                  item={item}
                  onSelect={setActiveItem}
                  onToggleFavorite={(id) => void onToggleFavorite(id)}
                />
              ))}
            </div>
          )}

          {/* Floating Add Clothes FAB (only on Pieces view when items exist) */}
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="btn-primary fixed bottom-20 end-4 z-20 rounded-xl px-4 shadow-lg"
              style={{
                boxShadow: '0 10px 26px -6px color-mix(in srgb, var(--color-burgundy-dark) 55%, transparent)',
              }}
            >
              <Plus size={18} />
              <span>{t('wardrobe.addClothes')}</span>
            </button>
          )}
        </>
      ) : (
        /* Saved Try-On Looks View (lives exclusively inside Wardrobe) */
        looks.length === 0 ? (
          <div className="editorial-card p-8 text-center">
            <div
              className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--color-beige)', color: 'var(--color-burgundy)' }}
            >
              <Sparkles size={22} />
            </div>
            <p className="font-editorial text-xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
              {t('wardrobe.looksEmptyTitle')}
            </p>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {t('wardrobe.looksEmptyDesc')}
            </p>
          </div>
        ) : filteredLooks.length === 0 ? (
          <div className="editorial-card p-8 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              {t('wardrobe.emptyFiltered')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredLooks.map((look) => {
              const linked = look.itemIds
                .map((id) => items.find((it) => it.id === id))
                .filter((it): it is WardrobeItem => Boolean(it));

              return (
                <article key={look.id} className="editorial-card overflow-hidden">
                  <div className="relative aspect-[3/4]" style={{ backgroundColor: '#FFFFFF' }}>
                    <button
                      type="button"
                      onClick={() => setViewingLookId(look.id)}
                      aria-label={t('tryon.viewFullLook')}
                      className="block h-full w-full cursor-pointer"
                    >
                      <img
                        src={look.resultImageDataUrl}
                        alt="Saved try-on look"
                        className="h-full w-full object-contain"
                      />
                    </button>

                    {onToggleLookFavorite && (
                      <button
                        type="button"
                        onClick={() => void onToggleLookFavorite(look.id)}
                        aria-label="Toggle saved look favorite"
                        className="absolute top-2.5 end-2.5 flex h-9 w-9 items-center justify-center rounded-full shadow-xs cursor-pointer"
                        style={{
                          backgroundColor: look.isFavorite ? 'var(--color-burgundy)' : 'rgba(255, 255, 255, 0.92)',
                          color: look.isFavorite ? '#FFFFFF' : 'var(--color-burgundy)',
                        }}
                      >
                        <Heart size={15} fill={look.isFavorite ? 'currentColor' : 'none'} />
                      </button>
                    )}

                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-2.5 end-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: 'rgba(75, 16, 25, 0.72)' }}
                    >
                      <Maximize2 size={11} />
                      <span>{t('tryon.viewFullLook')}</span>
                    </span>
                  </div>

                  {/* Linked Clothing Pieces Used */}
                  <div className="p-3 space-y-2.5">
                    {linked.length > 0 ? (
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                          {t('tryon.piecesUsed')}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {linked.map((piece) => (
                            <button
                              key={piece.id}
                              type="button"
                              onClick={() => setActiveItem(piece)}
                              className="inline-flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-start transition-colors hover:border-[#631722] cursor-pointer"
                              style={{
                                backgroundColor: 'var(--color-ivory)',
                                borderColor: 'var(--border-soft)',
                              }}
                            >
                              <img
                                src={piece.imageDataUrl}
                                alt={piece.name}
                                className="h-6 w-6 rounded-sm bg-white object-contain p-0.5"
                              />
                              <span
                                className="max-w-[110px] truncate text-[11px] font-medium"
                                style={{ color: 'var(--color-burgundy-dark)' }}
                              >
                                {piece.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {t('week.removedPiecesNote')}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => void handleWatermarkedDownload(look.resultImageDataUrl, look.id)}
                        className="btn-secondary min-h-[36px] flex-1 px-2.5 text-xs"
                      >
                        <Download size={13} />
                        <span>{t('tryon.downloadWatermark')}</span>
                      </button>
                      {onDeleteLook && (
                        <button
                          type="button"
                          onClick={() => void onDeleteLook(look.id)}
                          aria-label={t('common.delete')}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border cursor-pointer"
                          style={{ borderColor: 'var(--border-soft)', color: 'var(--color-error)' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      <UploadClothesModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSaveItems={handleSaveBatch}
        onDetectFromPhoto={onDetectFromPhoto}
        onDescribeFromText={onDescribeFromText}
        onGenerateStudioCard={onGenerateStudioCard}
      />

      <ItemDetailModal
        item={activeItem}
        onClose={() => setActiveItem(null)}
        onSave={onUpdateItem}
        onDelete={onDeleteItem}
        onDescribeFromText={onDescribeFromText}
        onGenerateStudioCard={onGenerateStudioCard}
      />

      <LookViewerModal
        imageDataUrl={viewingLook?.resultImageDataUrl ?? null}
        linkedItems={viewingLookItems}
        isFavorite={viewingLook?.isFavorite ?? false}
        onClose={() => setViewingLookId(null)}
        onSelectPiece={(piece) => {
          setViewingLookId(null);
          setActiveItem(piece);
        }}
        onToggleFavorite={
          viewingLook && onToggleLookFavorite
            ? () => void onToggleLookFavorite(viewingLook.id)
            : undefined
        }
        onDownload={() => {
          if (viewingLook) {
            void handleWatermarkedDownload(viewingLook.resultImageDataUrl, viewingLook.id);
          }
        }}
        onDelete={
          viewingLook && onDeleteLook ? () => void onDeleteLook(viewingLook.id) : undefined
        }
      />
    </div>
  );
}
