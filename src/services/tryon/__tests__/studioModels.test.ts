import { describe, expect, it } from 'vitest';
import {
  STUDIO_MODEL_CATALOG,
  selectStudioModel,
} from '../studioModels';

describe('studioModels', () => {
  it('catalog contains 9 unique studio lookbook models with /studio-models/*.webp paths', () => {
    expect(STUDIO_MODEL_CATALOG).toHaveLength(9);
    const ids = new Set(STUDIO_MODEL_CATALOG.map((m) => m.id));
    expect(ids.size).toBe(9);
    for (const model of STUDIO_MODEL_CATALOG) {
      expect(model.assetPath).toMatch(/^\/studio-models\/[a-z-]+\.webp$/);
    }
  });

  it('selects female hijab slim model when BMI < 20.5 and hijab is true', () => {
    const model = selectStudioModel({
      gender: 'female',
      hijab: true,
      heightCm: 165,
      weightKg: 52,
    });
    expect(model.id).toBe('women-hijab-slim');
    expect(model.hijab).toBe(true);
    expect(model.build).toBe('slim');
  });

  it('selects female hair average model when BMI is between 20.5 and 26.5 and hijab is false', () => {
    const model = selectStudioModel({
      gender: 'female',
      hijab: false,
      heightCm: 165,
      weightKg: 62,
    });
    expect(model.id).toBe('women-average');
    expect(model.hijab).toBe(false);
    expect(model.build).toBe('average');
  });

  it('selects female hijab curvy model when BMI > 26.5 and hijab is true', () => {
    const model = selectStudioModel({
      gender: 'female',
      hijab: true,
      heightCm: 160,
      weightKg: 74,
    });
    expect(model.id).toBe('women-hijab-curvy');
    expect(model.build).toBe('curvy');
  });

  it('ignores stale hijab: true when gender is male and selects men-broad for BMI > 26.5', () => {
    const model = selectStudioModel({
      gender: 'male',
      hijab: true,
      heightCm: 180,
      weightKg: 92,
    });
    expect(model.id).toBe('men-broad');
    expect(model.gender).toBe('male');
    expect(model.hijab).toBe(false);
  });

  it('defaults unspecified gender to women-average and ignores stale hijab: true', () => {
    const model = selectStudioModel({
      gender: 'unspecified',
      hijab: true,
    });
    expect(model.id).toBe('women-average');
    expect(model.hijab).toBe(false);
    expect(model.build).toBe('average');
  });

  it('supports manual override for gender, hijab, and build', () => {
    const model = selectStudioModel(
      { gender: 'unspecified' },
      { gender: 'female', hijab: true, build: 'average' },
    );
    expect(model.id).toBe('women-hijab-average');
  });

  it('does not inherit stale prefs.hijab when a non-female user overrides Studio Model to female', () => {
    const model = selectStudioModel(
      { gender: 'male', hijab: true },
      { gender: 'female' },
    );
    expect(model.id).toBe('women-average');
    expect(model.hijab).toBe(false);
  });
});
