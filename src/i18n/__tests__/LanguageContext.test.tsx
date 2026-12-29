import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { LanguageProvider, useLanguage } from '../LanguageContext';
import { translations } from '../translations';

function LanguageProbe() {
  const { lang, dir, setLang, t } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="dir">{dir}</span>
      <span data-testid="greeting">{t('home.greeting', { name: 'Yassin' })}</span>
      <button type="button" onClick={() => setLang('ar')}>
        Switch AR
      </button>
      <button type="button" onClick={() => setLang('en')}>
        Switch EN
      </button>
    </div>
  );
}

describe('LanguageContext and bilingual dictionary', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = 'en';
  });

  it('has matching non-empty keys in both English and Arabic dictionaries', () => {
    const enKeys = Object.keys(translations.en).sort();
    const arKeys = Object.keys(translations.ar).sort();
    expect(arKeys).toEqual(enKeys);
    for (const key of enKeys) {
      expect(translations.en[key as keyof typeof translations.en].trim().length).toBeGreaterThan(0);
      expect(translations.ar[key as keyof typeof translations.ar].trim().length).toBeGreaterThan(0);
    }
  });

  it('switches document direction to rtl and persists Arabic in localStorage', () => {
    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(document.documentElement.dir).toBe('ltr');

    fireEvent.click(screen.getByText('Switch AR'));

    expect(screen.getByTestId('lang')).toHaveTextContent('ar');
    expect(screen.getByTestId('dir')).toHaveTextContent('rtl');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(localStorage.getItem('magicora_lang')).toBe('ar');
  });

  it('falls back safely to English when localStorage has a corrupted language value', () => {
    localStorage.setItem('magicora_lang', 'fr-invalid');

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('interpolates template variables cleanly in both English and Arabic', () => {
    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('greeting').textContent).toContain('Yassin');

    fireEvent.click(screen.getByText('Switch AR'));
    expect(screen.getByTestId('greeting').textContent).toContain('Yassin');
  });
});
