import type { ClothingCategory, UserPreferences, WardrobeItem } from '../../../types/domain';
import { applyColorOverrideToDescription, resolveShadePromptPhrase } from '../../../utils/colorShades';

const CATEGORY_PRIORITY: Record<ClothingCategory, number> = {
  dresses: 1,
  abayas: 1,
  sets: 1,
  jackets: 2,
  tops: 3,
  activewear: 3,
  skirts: 4,
  pants: 4,
  shoes: 5,
  bags: 6,
  scarves: 7,
  jewelry: 8,
  accessories: 9,
};

function describeItemFromText(item: WardrobeItem): string {
  const stored = item.visualDescription?.trim();
  if (stored) {
    if (item.colorHex && !stored.toLowerCase().includes(item.colorHex.toLowerCase())) {
      return `${applyColorOverrideToDescription(stored, { color: item.color, colorHex: item.colorHex })} (${item.category})`;
    }
    return `${stored} (${item.category})`;
  }

  const shade = resolveShadePromptPhrase({ color: item.color, colorHex: item.colorHex });
  const name = item.name.trim();
  if (shade && !name.toLowerCase().includes(shade.toLowerCase())) {
    return `${shade} ${name} (${item.category})`;
  }
  const colorPrefix = item.color?.trim() ? `${item.color.trim()} ` : '';
  const base =
    colorPrefix && !name.toLowerCase().startsWith(colorPrefix.trim().toLowerCase())
      ? `${colorPrefix}${name}`
      : name;
  return `${base} (${item.category})`;
}

export function buildFluxTryOnPromptV1(params: {
  baseMode: 'studio' | 'user';
  items: WardrobeItem[];
  preferences?: UserPreferences;
}): string {
  const ordered = [...params.items].sort(
    (a, b) => (CATEGORY_PRIORITY[a.category] ?? 99) - (CATEGORY_PRIORITY[b.category] ?? 99),
  );
  const outfitPhrase = ordered.map((item) => describeItemFromText(item)).join('; ');

  const hasSkirtOrDress = ordered.some(
    (i) => i.category === 'skirts' || i.category === 'dresses' || i.category === 'abayas',
  );
  const hasJacketAndTop =
    ordered.some((i) => i.category === 'jackets') &&
    ordered.some((i) => i.category === 'tops' || i.category === 'activewear');
  const hasShoes = ordered.some((i) => i.category === 'shoes');

  const stylingNotes: string[] = [];
  if (hasJacketAndTop) {
    stylingNotes.push('Layer the jacket naturally open over the top.');
  }
  if (hasSkirtOrDress) {
    stylingNotes.push(
      'Render natural flowing drape and pleats for the skirt, dress, or abaya (never shape a skirt into trousers).',
    );
  }
  if (!hasShoes) {
    stylingNotes.push('Pair with clean minimal neutral footwear matching the outfit.');
  }

  if (params.baseMode === 'user') {
    const bodyNotes: string[] = [];
    if (params.preferences?.gender && params.preferences.gender !== 'unspecified') {
      bodyNotes.push(params.preferences.gender === 'female' ? 'female' : 'male');
    }
    if (params.preferences?.heightCm) {
      bodyNotes.push(`approx ${params.preferences.heightCm}cm tall`);
    }
    if (params.preferences?.weightKg) {
      bodyNotes.push(`approx ${params.preferences.weightKg}kg natural build`);
    }
    const modestNote =
      params.preferences?.gender === 'female' && params.preferences?.hijab
        ? 'Keep modest full-coverage styling and preserve the hijab neatly draped.'
        : '';
    const buildClause = bodyNotes.length > 0 ? ` (${bodyNotes.join(', ')})` : '';

    return [
      `Tightly framed full-length editorial fashion studio photograph filling the vertical frame from head to shoes with minimal top and bottom margin, showing the exact real person whose close-up face portrait is in image 1${buildClause}, wearing this complete outfit: ${outfitPhrase}.`,
      'CRITICAL: Preserve the exact face, facial bone structure, eyes, eyebrows, nose, lips, skin tone, expression, and hair or hijab of the person in image 1 with strict photorealistic likeness.',
      'Shot on an 85mm DSLR portrait lens with crisp high-definition facial focus, authentic natural human skin texture and pores, realistic eyes and natural hair, standing in a relaxed front-facing studio pose matching the exact body proportions against a clean seamless warm off-white studio cyclorama background with soft editorial lighting and realistic fabric folds. Authentic real-life fashion photography, no 3D CGI, no video-game rendering, no plastic or waxy skin.',
      ...stylingNotes,
      modestNote,
    ]
      .filter(Boolean)
      .join(' ');
  }

  const mannequinModestNote =
    params.preferences?.gender === 'female' && params.preferences?.hijab
      ? 'Keep the faceless matte-white hijabi boutique mannequin head wrap and modest full-coverage drape from image 1.'
      : '';

  return [
    `Full-body luxury fashion studio lookbook photograph of the exact faceless matte-white boutique mannequin from image 1 wearing this complete outfit: ${outfitPhrase}.`,
    'Keep the exact smooth matte-white faceless boutique mannequin head, arms, hands, legs, and seamless warm off-white cyclorama studio background from image 1.',
    'Realistic fabric texture, accurate colors, crisp tailoring, natural drape and folds, soft editorial studio lighting.',
    ...stylingNotes,
    mannequinModestNote,
  ]
    .filter(Boolean)
    .join(' ');
}
