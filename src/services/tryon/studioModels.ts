import type { UserPreferences } from '../../types/domain';

export type StudioModelGender = 'female' | 'male';
export type StudioModelBuild = 'slim' | 'average' | 'curvy' | 'broad';

export interface StudioModelSpec {
  id: string;
  gender: StudioModelGender;
  hijab: boolean;
  build: StudioModelBuild;
  assetPath: string;
  labelKey: string;
}

export const STUDIO_MODEL_CATALOG: readonly StudioModelSpec[] = [
  {
    id: 'women-slim',
    gender: 'female',
    hijab: false,
    build: 'slim',
    assetPath: '/studio-models/women-slim.webp',
    labelKey: 'tryon.modelWomenSlim',
  },
  {
    id: 'women-average',
    gender: 'female',
    hijab: false,
    build: 'average',
    assetPath: '/studio-models/women-average.webp',
    labelKey: 'tryon.modelWomenAverage',
  },
  {
    id: 'women-curvy',
    gender: 'female',
    hijab: false,
    build: 'curvy',
    assetPath: '/studio-models/women-curvy.webp',
    labelKey: 'tryon.modelWomenCurvy',
  },
  {
    id: 'women-hijab-slim',
    gender: 'female',
    hijab: true,
    build: 'slim',
    assetPath: '/studio-models/women-hijab-slim.webp',
    labelKey: 'tryon.modelWomenHijabSlim',
  },
  {
    id: 'women-hijab-average',
    gender: 'female',
    hijab: true,
    build: 'average',
    assetPath: '/studio-models/women-hijab-average.webp',
    labelKey: 'tryon.modelWomenHijabAverage',
  },
  {
    id: 'women-hijab-curvy',
    gender: 'female',
    hijab: true,
    build: 'curvy',
    assetPath: '/studio-models/women-hijab-curvy.webp',
    labelKey: 'tryon.modelWomenHijabCurvy',
  },
  {
    id: 'men-slim',
    gender: 'male',
    hijab: false,
    build: 'slim',
    assetPath: '/studio-models/men-slim.webp',
    labelKey: 'tryon.modelMenSlim',
  },
  {
    id: 'men-average',
    gender: 'male',
    hijab: false,
    build: 'average',
    assetPath: '/studio-models/men-average.webp',
    labelKey: 'tryon.modelMenAverage',
  },
  {
    id: 'men-broad',
    gender: 'male',
    hijab: false,
    build: 'broad',
    assetPath: '/studio-models/men-broad.webp',
    labelKey: 'tryon.modelMenBroad',
  },
] as const;

export function computeBmiBuild(
  gender: StudioModelGender,
  heightCm?: number,
  weightKg?: number,
): StudioModelBuild {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) {
    return 'average';
  }
  const heightMeters = heightCm / 100;
  const bmi = weightKg / (heightMeters * heightMeters);
  if (bmi < 20.5) return 'slim';
  if (bmi > 26.5) return gender === 'male' ? 'broad' : 'curvy';
  return 'average';
}

export function selectStudioModel(
  prefs?: Partial<UserPreferences>,
  override?: {
    gender?: StudioModelGender;
    hijab?: boolean;
    build?: StudioModelBuild;
  },
): StudioModelSpec {
  const effectiveGender: StudioModelGender =
    override?.gender ?? (prefs?.gender === 'male' ? 'male' : 'female');

  // Hijab only inherits prefs.hijab when the saved profile gender is explicitly female.
  const isExplicitFemale =
    override?.gender === 'female' || (override?.gender === undefined && prefs?.gender === 'female');
  const savedFemaleHijab = prefs?.gender === 'female' ? Boolean(prefs?.hijab) : false;
  const effectiveHijab =
    effectiveGender === 'female' && isExplicitFemale
      ? override?.hijab !== undefined
        ? Boolean(override.hijab)
        : savedFemaleHijab
      : false;

  const rawBuild =
    override?.build ?? computeBmiBuild(effectiveGender, prefs?.heightCm, prefs?.weightKg);
  const normalizedBuild: StudioModelBuild =
    effectiveGender === 'male'
      ? rawBuild === 'curvy'
        ? 'broad'
        : rawBuild
      : rawBuild === 'broad'
        ? 'curvy'
        : rawBuild;

  const found = STUDIO_MODEL_CATALOG.find(
    (m) =>
      m.gender === effectiveGender &&
      m.hijab === effectiveHijab &&
      m.build === normalizedBuild,
  );
  return found ?? STUDIO_MODEL_CATALOG[1];
}

export async function loadStudioModelAsDataUrl(assetPath: string): Promise<string> {
  const response = await fetch(assetPath);
  if (!response.ok) {
    throw new Error(`Failed to load studio model image (HTTP ${response.status}).`);
  }
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read studio model image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read studio model image.'));
    reader.readAsDataURL(blob);
  });
}
