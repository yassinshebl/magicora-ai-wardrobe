import { describe, it, expect } from 'vitest';
import {
  FASHION_COLOR_SHADES,
  applyColorOverrideToDescription,
  createSolidColorSwatchDataUrl,
  describeHexShade,
  getFirstName,
  normalizeHex,
  resolveShadePromptPhrase,
} from '../colorShades';

describe('colorShades utilities', () => {
  it('provides 24 unique curated fashion color shades with valid hex, English, Arabic, and prompt labels', () => {
    expect(FASHION_COLOR_SHADES).toHaveLength(24);
    const hexes = new Set(FASHION_COLOR_SHADES.map((s) => s.hex.toUpperCase()));
    expect(hexes.size).toBe(24);
    for (const shade of FASHION_COLOR_SHADES) {
      expect(shade.hex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(shade.en.trim().length).toBeGreaterThan(0);
      expect(shade.ar.trim().length).toBeGreaterThan(0);
      expect(shade.promptName.trim().length).toBeGreaterThan(0);
    }
  });

  it('normalizes valid hex values and rejects invalid ones', () => {
    expect(normalizeHex(' #c99297 ')).toBe('#C99297');
    expect(normalizeHex('631722')).toBe('#631722');
    expect(normalizeHex('#fff')).toBe('#FFFFFF');
    expect(normalizeHex('not-a-hex')).toBeNull();
    expect(normalizeHex('')).toBeNull();
  });

  it('describes custom hex shades into clean human-readable English and Arabic names with zero # hex characters', () => {
    const dustyRose = describeHexShade('#C99297');
    expect(dustyRose.en).not.toContain('#');
    expect(dustyRose.ar).not.toContain('#');
    expect(dustyRose.en.toLowerCase()).toMatch(/rose|pink|blush/);

    const olive = describeHexShade('#556B4E');
    expect(olive.en).not.toContain('#');
    expect(olive.en.toLowerCase()).toMatch(/olive|green/);

    const navy = describeHexShade('#1F305E');
    expect(navy.en).not.toContain('#');
    expect(navy.en.toLowerCase()).toMatch(/navy|blue/);
  });

  it('resolves an English shade descriptor + exact hex for backend prompts even when user color label is in Arabic', () => {
    const phrase = resolveShadePromptPhrase({
      color: 'وردي غامق',
      colorHex: '#C99297',
    });
    expect(phrase.toLowerCase()).toMatch(/rose|pink|blush/);
    expect(phrase).toContain('#C99297');
    expect(phrase).not.toMatch(/[\u0600-\u06FF]/);
  });

  it('preserves rich Gemini visualDescription silhouette and fabric while overriding only the color shade', () => {
    const base =
      'oversized boxy cotton crewneck sweatshirt with dropped shoulders, ribbed cuffs, and clean hem';
    const updated = applyColorOverrideToDescription(base, {
      color: 'Sage Olive',
      colorHex: '#6F7F5C',
    });
    expect(updated).toContain('boxy cotton crewneck sweatshirt with dropped shoulders');
    expect(updated.toLowerCase()).toContain('sage olive');
    expect(updated).toContain('#6F7F5C');
  });

  it('extracts first name cleanly from firstName field, full displayName, or fallback string', () => {
    expect(getFirstName({ firstName: 'Yassin', displayName: 'Yassin Shebl' })).toBe('Yassin');
    expect(getFirstName({ displayName: 'Yassin Shebl' })).toBe('Yassin');
    expect(getFirstName({ firstName: '  ', displayName: '  Nour El-Din  ' })).toBe('Nour');
    expect(getFirstName(null, 'Sara Ahmed')).toBe('Sara');
    expect(getFirstName(null, null)).toBe('Guest');
  });

  it('does not stack Exact color prefixes when re-applied to a description without a trailing period', () => {
    const first = applyColorOverrideToDescription('', { color: 'Jet Black', colorHex: '#1E1D1E' });
    const second = applyColorOverrideToDescription(first, { color: 'Dusty Rose', colorHex: '#C99297' });
    expect(second.match(/Exact color:/gi)?.length).toBe(1);
    expect(second).toContain('#C99297');
    expect(second).not.toContain('#1E1D1E');
  });

  it('strips conflicting old garment color words while preserving silhouette, fabric, and hardware colors', () => {
    const original =
      'deep jet black cropped faux leather biker jacket with silver zipper, notched lapels, and belt loops';
    const recolored = applyColorOverrideToDescription(original, {
      color: 'Sage Olive',
      colorHex: '#6F7F5C',
    });

    expect(recolored.toLowerCase()).toContain('sage olive');
    expect(recolored).toContain('#6F7F5C');
    expect(recolored.toLowerCase()).not.toContain('black');
    expect(recolored.toLowerCase()).toContain('cropped faux leather biker jacket');
    expect(recolored.toLowerCase()).toContain('silver zipper');
  });

  it('creates a valid solid-color PNG swatch data URL for any valid hex color', () => {
    const swatch = createSolidColorSwatchDataUrl('#C99297');
    expect(swatch).not.toBeNull();
    expect(swatch?.startsWith('data:image/png;base64,')).toBe(true);
    expect(createSolidColorSwatchDataUrl('not-a-hex')).toBeNull();
  });
});
