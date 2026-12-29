import { CheckCircle2, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface AvatarPoseGuideProps {
  compact?: boolean;
}

export function AvatarPoseGuide({ compact = false }: AvatarPoseGuideProps) {
  const { t } = useLanguage();

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--color-ivory)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-start gap-3.5">
        {/* Clean Head-and-Shoulders Face Portrait Framing Guide */}
        <div
          className="shrink-0 flex flex-col items-center justify-center rounded-xl border p-2.5"
          style={{
            width: compact ? '86px' : '104px',
            backgroundColor: 'var(--color-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <svg
            viewBox="0 0 100 110"
            className={compact ? 'h-24 w-20' : 'h-28 w-24'}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label={t('pose.title')}
          >
            {/* Framing corners */}
            <path d="M10 20V10H20" stroke="#C5A36B" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M90 20V10H80" stroke="#C5A36B" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M10 90V100H20" stroke="#C5A36B" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M90 90V100H80" stroke="#C5A36B" strokeWidth="1.8" strokeLinecap="round" />

            {/* Subtle face oval focus guide */}
            <ellipse
              cx="50"
              cy="43"
              rx="22"
              ry="26"
              stroke="#C5A36B"
              strokeWidth="1.3"
              strokeDasharray="3 3"
            />

            {/* Head */}
            <circle cx="50" cy="42" r="18" fill="#F4E9EB" stroke="#631722" strokeWidth="2.2" />

            {/* Shoulders */}
            <path
              d="M22 96C24 78 35 70 50 70C65 70 76 78 78 96"
              fill="#F4E9EB"
              stroke="#631722"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('pose.title')}
          </p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
            {t('pose.subtitle')}
          </p>
          <ul className="space-y-1.5 text-[11px]" style={{ color: 'var(--text-primary)' }}>
            <li className="flex items-start gap-1.5">
              <CheckCircle2 size={13} className="mt-0.5 shrink-0" style={{ color: 'var(--color-success)' }} />
              <span>{t('pose.tipFullBody')}</span>
            </li>
            <li className="flex items-start gap-1.5">
              <CheckCircle2 size={13} className="mt-0.5 shrink-0" style={{ color: 'var(--color-success)' }} />
              <span>{t('pose.tipArms')}</span>
            </li>
            <li className="flex items-start gap-1.5">
              <CheckCircle2 size={13} className="mt-0.5 shrink-0" style={{ color: 'var(--color-success)' }} />
              <span>{t('pose.tipUntucked')}</span>
            </li>
          </ul>
        </div>
      </div>

      <div
        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-medium"
        style={{ backgroundColor: 'var(--color-burgundy-soft)', color: 'var(--color-burgundy-dark)' }}
      >
        <Sparkles size={13} className="shrink-0" style={{ color: 'var(--color-gold)' }} />
        <span>{t('pose.aiStandardNote')}</span>
      </div>
    </div>
  );
}
