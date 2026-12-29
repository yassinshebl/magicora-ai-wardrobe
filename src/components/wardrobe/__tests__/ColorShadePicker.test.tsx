import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { ColorShadePicker } from '../ColorShadePicker';

describe('ColorShadePicker', () => {
  it('selects a curated swatch and updates clean shade name + exact hex without displaying # in the text input', () => {
    const onChange = vi.fn();
    render(
      <LanguageProvider>
        <ColorShadePicker color="Beige" onChange={onChange} />
      </LanguageProvider>,
    );

    // Open swatch palette if collapsed or click directly
    const paletteToggle = screen.queryByRole('button', { name: /Color Shade|Shade Palette|Pick shade/i });
    if (paletteToggle) {
      fireEvent.click(paletteToggle);
    }

    fireEvent.click(screen.getByRole('button', { name: /Dusty Rose/i }));
    expect(onChange).toHaveBeenCalledWith({
      color: 'Dusty Rose',
      colorHex: '#C99297',
    });
  });

  it('maps custom spectrum color picker hex to a clean human-readable shade name with no raw # hex', () => {
    const onChange = vi.fn();
    render(
      <LanguageProvider>
        <ColorShadePicker color="White" onChange={onChange} />
      </LanguageProvider>,
    );

    const paletteToggle = screen.queryByRole('button', { name: /Color Shade|Shade Palette|Pick shade/i });
    if (paletteToggle) {
      fireEvent.click(paletteToggle);
    }

    const customColorInput = screen.getByLabelText(/Custom color/i) as HTMLInputElement;
    fireEvent.change(customColorInput, { target: { value: '#556b4e' } });

    expect(onChange).toHaveBeenCalledTimes(1);
    const arg = onChange.mock.calls[0][0] as { color: string; colorHex?: string };
    expect(arg.colorHex).toBe('#556B4E');
    expect(arg.color).not.toContain('#');
    expect(arg.color.toLowerCase()).toMatch(/olive|green/);
  });

  it('clears stale colorHex when user manually types a custom color name that does not match a preset', () => {
    const onChange = vi.fn();
    render(
      <LanguageProvider>
        <ColorShadePicker color="Jet Black" colorHex="#1E1D1E" onChange={onChange} />
      </LanguageProvider>,
    );

    const textInput = screen.getByLabelText(/Main Color/i);
    fireEvent.change(textInput, { target: { value: 'Emerald Velvet' } });

    expect(onChange).toHaveBeenCalledWith({
      color: 'Emerald Velvet',
      colorHex: undefined,
    });
  });
});
