import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { FeatureGallery } from '../FeatureGallery';

function swipeHorizontally(el: HTMLElement, startX: number, endX: number) {
  fireEvent.touchStart(el, { touches: [{ clientX: startX, clientY: 200 }] });
  fireEvent.touchMove(el, { touches: [{ clientX: endX, clientY: 200 }] });
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: endX, clientY: 200 }] });
}

describe('FeatureGallery (Swipeable First-Time Intro Cards)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('navigates forward and backward via touch swipe gestures and completes on Get Started', () => {
    const onComplete = vi.fn();
    render(
      <LanguageProvider>
        <FeatureGallery onComplete={onComplete} />
      </LanguageProvider>,
    );

    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Your Digital Closet/i })).toHaveAttribute(
      'src',
      '/gallery/slide-1.webp',
    );

    // Swipe left -> Slide 02
    swipeHorizontally(screen.getByTestId('gallery-card'), 260, 120);
    expect(screen.getByText('02')).toBeInTheDocument();

    // Swipe right -> Back to Slide 01
    swipeHorizontally(screen.getByTestId('gallery-card'), 120, 260);
    expect(screen.getByText('01')).toBeInTheDocument();

    // Advance cleanly to Slide 04 via swipes
    swipeHorizontally(screen.getByTestId('gallery-card'), 260, 120);
    swipeHorizontally(screen.getByTestId('gallery-card'), 260, 120);
    swipeHorizontally(screen.getByTestId('gallery-card'), 260, 120);
    expect(screen.getByText('04')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Magic Mirror Try-On/i })).toHaveAttribute(
      'src',
      '/gallery/slide-4.webp',
    );

    fireEvent.click(screen.getByRole('button', { name: /Get Started/i }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('reverses swipe direction cleanly in Arabic RTL and supports dot navigation & Skip', () => {
    const onComplete = vi.fn();
    render(
      <LanguageProvider>
        <FeatureGallery onComplete={onComplete} />
      </LanguageProvider>,
    );

    // Switch to Arabic (RTL)
    fireEvent.click(screen.getByRole('button', { name: /Switch language/i }));
    // In RTL, swiping right (positive deltaX) advances to Slide 02
    swipeHorizontally(screen.getByTestId('gallery-card'), 100, 240);
    expect(screen.getByText('02')).toBeInTheDocument();

    // Dot click jumps directly to Slide 03
    fireEvent.click(screen.getByRole('tab', { name: 'Slide 3' }));
    expect(screen.getByText('03')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /تخطي/i }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
