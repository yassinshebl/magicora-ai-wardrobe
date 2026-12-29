import { useEffect } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';

interface SplashScreenProps {
  onDone: () => void;
  durationMs?: number;
}

export function SplashScreen({ onDone, durationMs = 1150 }: SplashScreenProps) {
  const { t } = useLanguage();

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = prefersReduced ? 120 : durationMs;
    const timer = window.setTimeout(onDone, delay);
    return () => window.clearTimeout(timer);
  }, [durationMs, onDone]);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-6 text-center select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 34%, rgba(197,163,107,0.12), transparent 58%), var(--color-ivory)',
        color: 'var(--color-burgundy-dark)',
      }}
    >
      <div className="animate-fade-in flex flex-col items-center">
        <img
          src="/brand/hero-logo.png"
          alt="MAGiCORA — Your Style. Your Magic."
          className="h-56 w-auto max-w-[260px] object-contain"
          draggable={false}
        />

        <p
          className="font-editorial mt-3 text-base font-medium tracking-wide"
          style={{ color: 'var(--text-secondary)' }}
        >
          {t('brand.editorialLine')}
        </p>

        <div
          className="mt-7 h-[2px] w-36 overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--color-beige)' }}
        >
          <div className="h-full w-full origin-left bg-[#631722] splash-bar" />
        </div>

        <p className="mt-3 text-xs tracking-wide" style={{ color: 'var(--text-muted)' }}>
          {t('splash.loading')}
        </p>
      </div>
    </div>
  );
}
