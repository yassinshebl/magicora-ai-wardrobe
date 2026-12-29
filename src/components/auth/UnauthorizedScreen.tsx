import { Lock } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { MagicoraLogo } from '../brand/MagicoraLogo';

interface UnauthorizedScreenProps {
  email?: string;
  onSignOut: () => void;
}

export function UnauthorizedScreen({ email, onSignOut }: UnauthorizedScreenProps) {
  const { t } = useLanguage();

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-5 py-8 text-center"
      style={{ backgroundColor: 'var(--color-ivory)' }}
    >
      <MagicoraLogo variant="stacked" />
      <div className="editorial-card mt-8 w-full max-w-md p-6">
        <div
          className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl"
          style={{
            backgroundColor: 'var(--color-burgundy-soft)',
            color: 'var(--color-burgundy)',
          }}
        >
          <Lock size={22} strokeWidth={1.75} />
        </div>
        <h1 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
          {t('auth.unauthorizedTitle')}
        </h1>
        {email && (
          <p className="mt-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            {email}
          </p>
        )}
        <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {t('auth.unauthorizedBody')}
        </p>
        <button type="button" onClick={onSignOut} className="btn-secondary mt-6 w-full">
          {t('auth.signOut')}
        </button>
      </div>
    </div>
  );
}
