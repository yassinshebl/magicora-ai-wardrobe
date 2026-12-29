import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Globe } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { MagicoraLogo } from '../brand/MagicoraLogo';

interface FeatureGalleryProps {
  onComplete: () => void;
}

const SWIPE_THRESHOLD_PX = 40;

const SLIDES: Array<{
  num: string;
  imagePath: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
}> = [
  {
    num: '01',
    imagePath: '/gallery/slide-1.webp',
    titleKey: 'gallery.slide1Title',
    descKey: 'gallery.slide1Desc',
  },
  {
    num: '02',
    imagePath: '/gallery/slide-2.webp',
    titleKey: 'gallery.slide2Title',
    descKey: 'gallery.slide2Desc',
  },
  {
    num: '03',
    imagePath: '/gallery/slide-3.webp',
    titleKey: 'gallery.slide3Title',
    descKey: 'gallery.slide3Desc',
  },
  {
    num: '04',
    imagePath: '/gallery/slide-4.webp',
    titleKey: 'gallery.slide4Title',
    descKey: 'gallery.slide4Desc',
  },
];

export function FeatureGallery({ onComplete }: FeatureGalleryProps) {
  const { lang, dir, toggleLang, t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;
  const ForwardArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const goNext = () => {
    setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
  };

  const goPrev = () => {
    setIndex((i) => Math.max(0, i - 1));
  };

  const finishSwipe = (deltaX: number) => {
    setDragOffsetX(0);
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return;
    // In LTR, swiping left (negative deltaX) advances; in RTL, swiping right (positive deltaX) advances.
    const swipedForward = dir === 'rtl' ? deltaX > 0 : deltaX < 0;
    if (swipedForward) {
      goNext();
    } else {
      goPrev();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const touch = e.touches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      setDragOffsetX(Math.max(-64, Math.min(64, dx * 0.35)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) {
      setDragOffsetX(0);
      return;
    }
    finishSwipe(touch.clientX - start.x);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    touchStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    finishSwipe(e.clientX - start.x);
  };

  return (
    <div
      className="min-h-[100dvh] flex flex-col justify-between px-4 py-3 sm:py-5"
      style={{ backgroundColor: 'var(--color-ivory)' }}
    >
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
        <MagicoraLogo variant="mark" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={t('common.switchLanguage')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--color-burgundy)',
            }}
          >
            <Globe size={15} />
            <span>{lang === 'en' ? 'العربية' : 'English'}</span>
          </button>

          <button
            type="button"
            onClick={onComplete}
            className="min-h-[40px] px-2.5 text-xs font-semibold tracking-wide cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t('gallery.skip')}
          </button>
        </div>
      </header>

      {/* Swipeable Editorial Feature Card */}
      <main className="mx-auto my-auto flex w-full max-w-md flex-col py-2">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.22em]"
          style={{ color: 'var(--color-gold)' }}
        >
          {t('gallery.eyebrow')}
        </p>

        <article
          key={slide.num}
          data-testid="gallery-card"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className="editorial-card mt-2.5 overflow-hidden animate-fade-in select-none"
          style={{
            touchAction: 'pan-y',
            transform: dragOffsetX ? `translateX(${dragOffsetX}px)` : undefined,
            transition: dragOffsetX ? 'none' : 'transform 180ms ease-out',
          }}
        >
          {/* Full-Bleed 4:3 Editorial Visual Stage */}
          <div
            className="relative aspect-[4/3] w-full overflow-hidden"
            style={{ backgroundColor: 'var(--color-beige)' }}
          >
            <img
              src={slide.imagePath}
              alt={t(slide.titleKey)}
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover"
              draggable={false}
            />
            <span
              className="font-editorial absolute top-3 start-3 rounded-full px-3 py-1 text-sm font-bold leading-none backdrop-blur-xs"
              style={{
                backgroundColor: 'rgba(249, 245, 240, 0.84)',
                color: 'var(--color-burgundy-dark)',
              }}
            >
              {slide.num}
            </span>
          </div>

          {/* Compact Editorial Copy so full card + footer stay above fold on mobile Chrome */}
          <div className="p-4 sm:p-5">
            <h1
              className="font-editorial text-[1.65rem] sm:text-3xl font-bold leading-[1.08] text-balance"
              style={{ color: 'var(--color-burgundy-dark)' }}
            >
              {t(slide.titleKey)}
            </h1>
            <p
              className="mt-2 text-xs sm:text-sm leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t(slide.descKey)}
            </p>
          </div>
        </article>

        {/* Dot Progress Indicators */}
        <div className="mt-3.5 flex items-center justify-center gap-2" role="tablist" aria-label="Feature slides">
          {SLIDES.map((s, idx) => {
            const active = idx === index;
            return (
              <button
                key={s.num}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setIndex(idx)}
                className="h-2 rounded-full transition-all cursor-pointer"
                style={{
                  width: active ? '28px' : '8px',
                  backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-beige)',
                }}
              />
            );
          })}
        </div>
      </main>

      {/* Above-the-fold Footer: Swipe cue (also tappable) on slides 1-3, Get Started on slide 4 */}
      <footer className="mx-auto flex w-full max-w-md items-center justify-center pb-1 safe-pb">
        {isLast ? (
          <button
            type="button"
            onClick={onComplete}
            className="btn-primary w-full"
          >
            <span>{t('gallery.getStarted')}</span>
            <ForwardArrow size={17} />
          </button>
        ) : (
          <button
            type="button"
            onClick={goNext}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-semibold tracking-wide cursor-pointer"
            style={{
              backgroundColor: 'var(--color-beige)',
              color: 'var(--color-burgundy-dark)',
            }}
          >
            <span>{t('gallery.swipeHint')}</span>
            <ForwardArrow size={15} />
          </button>
        )}
      </footer>
    </div>
  );
}
