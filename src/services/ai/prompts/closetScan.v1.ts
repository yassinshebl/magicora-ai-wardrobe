import { CLOTHING_CATEGORIES, STYLE_TAGS, type Language } from '../../../types/domain';

export function buildClosetPhotoScanPromptV1(lang: Language, hint?: string): string {
  const langLabel =
    lang === 'ar'
      ? 'Arabic (modern, natural Egyptian/standard fashion terms)'
      : 'English';

  const lines = [
    'You are MAGiCORA, a luxury fashion wardrobe cataloger.',
    'Inspect this photo — it may show a single garment, a full worn outfit, pieces laid flat, or a crowded closet rack/shelf.',
    'Detect every distinct wearable clothing or accessory piece clearly visible (1 piece if only one is shown, or up to 15 distinct pieces).',
    'Prioritize main garments first (dress, abaya, set, jacket, top, pants, skirt, shoes, bag, scarf/hijab, jewelry/accessories).',
    'Return strictly valid JSON with an "items" array.',
    `Write suggestedName and primaryColor in ${langLabel}. Keep suggestedName short (2 to 4 words).`,
    `category MUST be one of: ${CLOTHING_CATEGORIES.join(', ')}.`,
    `styleTags MUST be 1 to 3 values chosen strictly from: ${STYLE_TAGS.join(', ')}.`,
    'visualDescription MUST be rich, accurate English (30 to 50 words, max 400 characters) describing the exact standalone item: exact color shade, silhouette, fit (oversized, tailored, wide-leg, cropped, A-line), neckline/collar, sleeves, length, fabric or frame material, pattern, and visible zippers, buttons, pockets, or pleats. Keep jeans clearly as denim jeans (five-pocket construction, casual uncreased denim legs, NOT formal creased dress trousers). Ignore people, poses, hangers, and backgrounds. Never mention straps or fabric on eyewear, and never add fur, plush, or fuzzy lining unless genuinely visible.',
    'If no wearable clothing pieces are clearly visible, return {"items": []}.',
  ];

  if (hint?.trim()) {
    lines.push(
      `IMPORTANT USER HINT: The user says a piece was missed or specifically wants you to focus on: "${hint.trim().slice(0, 200)}". Locate and describe that piece (or those pieces) carefully.`,
    );
  }

  return lines.join('\n');
}

export function buildTextToClothingPromptV1(userText: string, lang: Language): string {
  const langLabel =
    lang === 'ar'
      ? 'Arabic (modern, natural Egyptian/standard fashion terms)'
      : 'English';

  return [
    'You are MAGiCORA, a luxury fashion wardrobe cataloger.',
    `The user described one or more clothing/accessory pieces in plain text: "${userText.trim().slice(0, 500)}"`,
    'Parse every distinct clothing or accessory piece mentioned (up to 15 pieces) and return strictly valid JSON with an "items" array.',
    `Write suggestedName and primaryColor in ${langLabel}. Keep suggestedName short (2 to 4 words) and ALWAYS preserve the exact garment subtype the user typed (for example: if the user wrote "jeans", suggestedName MUST say "Jeans", NEVER generic "Pants"; if the user wrote "Timberland boots", keep "Timberland Boots" or "Boots").`,
    `category MUST be one of: ${CLOTHING_CATEGORIES.join(', ')}.`,
    `styleTags MUST be 1 to 3 values chosen strictly from: ${STYLE_TAGS.join(', ')}.`,
    'visualDescription MUST be rich, accurate English (30 to 50 words, max 400 characters) expanding the user text into a complete standalone product description: exact color shade, silhouette, fit, neckline/collar, sleeves, hem length, exact fabric or leather/nubuck/denim material, and realistic construction details. CRITICAL RULES: (1) If the user says jeans/denim, describe heavyweight cotton denim jeans with five-pocket construction, belt loops, contrast topstitching, and smooth casual uncreased denim legs (never formal tailored dress trousers or front center creases). (2) If the user mentions an iconic footwear model (sneakers like Air Force 1, Jordan, Stan Smith, Samba, Converse; or boots like Timberland 6-inch wheat/beige nubuck leather lace-up work boots with padded collar, hexagonal brass eyelets, contrast welt stitching, and thick lug rubber outsole, Dr. Martens, Chelsea boots), describe its exact real-world upper material, collar, laces/eyelets, silhouette, and sole profile accurately. (3) NEVER invent fur, faux fur, shearling, plush, fleece, or fuzzy slippers/trim unless the user explicitly asked for fur or fuzzy footwear. Never mention people.',
    'If no wearable item is described, return {"items": []}.',
  ].join('\n');
}

export const CLOSET_SCAN_RESPONSE_SCHEMA_V1 = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          suggestedName: { type: 'string' },
          category: { type: 'string', enum: [...CLOTHING_CATEGORIES] },
          primaryColor: { type: 'string' },
          styleTags: {
            type: 'array',
            items: { type: 'string', enum: [...STYLE_TAGS] },
          },
          visualDescription: { type: 'string' },
        },
        required: ['suggestedName', 'category', 'primaryColor', 'styleTags', 'visualDescription'],
      },
    },
  },
  required: ['items'],
};
