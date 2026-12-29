export interface FashionColorShade {
  id: string;
  hex: string;
  en: string;
  ar: string;
  promptName: string;
}

export const FASHION_COLOR_SHADES: readonly FashionColorShade[] = [
  { id: 'pure-white', hex: '#FFFFFF', en: 'Pure White', ar: 'أبيض ناصع', promptName: 'crisp pure white' },
  { id: 'ivory', hex: '#F9F5F0', en: 'Warm Ivory', ar: 'عاجي دافئ', promptName: 'warm ivory cream' },
  { id: 'cream', hex: '#EFE6D5', en: 'Soft Cream', ar: 'كريمي ناعم', promptName: 'soft cream beige' },
  { id: 'warm-beige', hex: '#DECBB7', en: 'Warm Beige', ar: 'بيج دافئ', promptName: 'warm sand beige' },
  { id: 'taupe', hex: '#A89787', en: 'Taupe', ar: 'رمادي مائل للبيج', promptName: 'muted warm taupe' },
  { id: 'camel', hex: '#B9895B', en: 'Warm Camel', ar: 'جملي دافئ', promptName: 'warm camel tan' },
  { id: 'mocha', hex: '#7B5B47', en: 'Mocha Brown', ar: 'موكا بني', promptName: 'rich mocha brown' },
  { id: 'chocolate', hex: '#4A2F24', en: 'Chocolate Brown', ar: 'بني شوكولاتة', promptName: 'deep dark chocolate brown' },
  { id: 'light-grey', hex: '#C6C8CC', en: 'Light Grey', ar: 'رمادي فاتح', promptName: 'soft light heather grey' },
  { id: 'charcoal', hex: '#4A4D52', en: 'Charcoal Grey', ar: 'رمادي فحمي', promptName: 'deep charcoal grey' },
  { id: 'black', hex: '#1E1D1E', en: 'Jet Black', ar: 'أسود داكن', promptName: 'deep jet black' },
  { id: 'deep-burgundy', hex: '#631722', en: 'Deep Burgundy', ar: 'عنابي داكن', promptName: 'deep burgundy wine red' },
  { id: 'crimson', hex: '#A82430', en: 'Crimson Red', ar: 'أحمر قرمزي', promptName: 'rich crimson red' },
  { id: 'terracotta', hex: '#B85D43', en: 'Terracotta', ar: 'تيراكوتا', promptName: 'warm earthy terracotta rust' },
  { id: 'dusty-rose', hex: '#C99297', en: 'Dusty Rose', ar: 'وردي مطفي', promptName: 'muted dusty rose pink' },
  { id: 'blush-pink', hex: '#E8C5C8', en: 'Blush Pink', ar: 'وردي فاتح', promptName: 'soft pale blush pink' },
  { id: 'mustard', hex: '#C79B3B', en: 'Mustard Gold', ar: 'خردلي ذهبي', promptName: 'warm mustard ochre gold' },
  { id: 'sage-olive', hex: '#6F7F5C', en: 'Sage Olive', ar: 'زيتي هادئ', promptName: 'muted sage olive green' },
  { id: 'forest-green', hex: '#284B3B', en: 'Forest Green', ar: 'أخضر غامق', promptName: 'deep forest emerald green' },
  { id: 'mint', hex: '#A8CFC0', en: 'Soft Mint', ar: 'نعناعي فاتح', promptName: 'soft pastel mint green' },
  { id: 'baby-blue', hex: '#9DC2DE', en: 'Baby Blue', ar: 'أزرق سماوي', promptName: 'soft powder baby blue' },
  { id: 'light-denim', hex: '#6F92B8', en: 'Light Wash Denim', ar: 'جينز فاتح', promptName: 'light-wash medium denim blue' },
  { id: 'navy-blue', hex: '#223354', en: 'Navy Blue', ar: 'كحلي داكن', promptName: 'deep classic navy blue' },
  { id: 'lavender', hex: '#B5A3CC', en: 'Soft Lavender', ar: 'لافندر ناعم', promptName: 'soft muted lavender lilac' },
] as const;

const ARABIC_REGEX = /[\u0600-\u06FF]/;

export function normalizeHex(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((c) => `${c}${c}`)
      .join('')
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return { h, s, l };
}

export function findPresetShadeByHex(hex: string | null | undefined): FashionColorShade | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  return FASHION_COLOR_SHADES.find((shade) => shade.hex.toUpperCase() === normalized) ?? null;
}

export function findPresetShadeByName(colorName: string | null | undefined): FashionColorShade | null {
  const needle = colorName?.trim().toLowerCase();
  if (!needle) return null;
  return (
    FASHION_COLOR_SHADES.find(
      (shade) => shade.en.toLowerCase() === needle || shade.ar.toLowerCase() === needle,
    ) ?? null
  );
}

/**
 * Deterministically maps any #RRGGBB hex color to clean, human-readable English
 * and Arabic shade names (never containing raw # hex codes) plus a rich prompt descriptor.
 */
export function describeHexShade(rawHex: string): { en: string; ar: string; promptName: string } {
  const normalized = normalizeHex(rawHex);
  if (!normalized) {
    return { en: 'Neutral', ar: 'محايد', promptName: 'neutral tone' };
  }

  const exact = findPresetShadeByHex(normalized);
  if (exact) {
    return { en: exact.en, ar: exact.ar, promptName: exact.promptName };
  }

  const { r, g, b } = hexToRgb(normalized);
  const { h, s, l } = rgbToHsl(r, g, b);

  // Near-achromatic colors
  if (s < 0.12) {
    if (l >= 0.94) return { en: 'Pure White', ar: 'أبيض ناصع', promptName: 'crisp pure white' };
    if (l >= 0.84) return { en: 'Warm Ivory', ar: 'عاجي فاتح', promptName: 'soft off-white ivory' };
    if (l >= 0.65) return { en: 'Light Grey', ar: 'رمادي فاتح', promptName: 'light silver grey' };
    if (l >= 0.4) return { en: 'Medium Grey', ar: 'رمادي متوسط', promptName: 'medium slate grey' };
    if (l >= 0.18) return { en: 'Charcoal Grey', ar: 'رمادي فحمي', promptName: 'dark charcoal grey' };
    return { en: 'Jet Black', ar: 'أسود داكن', promptName: 'deep jet black' };
  }

  // Lightness and saturation tone modifiers
  const isMuted = s < 0.42;
  const isDeep = l < 0.34;
  const isLight = l > 0.7;

  // Hue bucket classification tuned for fashion terminology
  if (h < 15 || h >= 345) {
    if (isDeep) return { en: 'Deep Burgundy', ar: 'عنابي داكن', promptName: 'deep burgundy wine red' };
    if (isLight) return { en: 'Blush Pink', ar: 'وردي فاتح', promptName: 'soft pale blush pink' };
    if (isMuted) return { en: 'Dusty Rose', ar: 'وردي مطفي', promptName: 'muted dusty rose pink' };
    return { en: 'Rich Red', ar: 'أحمر غني', promptName: 'rich crimson red' };
  }
  if (h < 40) {
    if (isDeep) return { en: 'Chocolate Brown', ar: 'بني داكن', promptName: 'deep chocolate brown' };
    if (isLight && isMuted) return { en: 'Warm Beige', ar: 'بيج دافئ', promptName: 'warm sandy beige' };
    if (isMuted) return { en: 'Warm Camel', ar: 'جملي دافئ', promptName: 'warm camel tan brown' };
    if (isLight) return { en: 'Soft Peach', ar: 'خوخي فاتح', promptName: 'soft warm peach coral' };
    return { en: 'Terracotta', ar: 'تيراكوتا', promptName: 'warm earthy terracotta rust' };
  }
  if (h < 65) {
    if (isLight) return { en: 'Soft Cream', ar: 'كريمي فاتح', promptName: 'soft warm butter cream' };
    if (isDeep) return { en: 'Olive Brown', ar: 'بني زيتوني', promptName: 'deep olive brown' };
    return { en: 'Mustard Gold', ar: 'خردلي ذهبي', promptName: 'warm mustard golden ochre' };
  }
  if (h < 155) {
    if (isDeep) return { en: 'Forest Green', ar: 'أخضر غامق', promptName: 'deep forest olive green' };
    if (isMuted) return { en: 'Sage Olive', ar: 'زيتي هادئ', promptName: 'muted sage olive green' };
    if (isLight) return { en: 'Soft Mint', ar: 'أخضر نعناعي', promptName: 'soft pastel mint green' };
    return { en: 'Emerald Green', ar: 'أخضر زمردي', promptName: 'rich emerald green' };
  }
  if (h < 200) {
    if (isDeep) return { en: 'Deep Teal', ar: 'تركواز داكن', promptName: 'deep petrol teal blue-green' };
    if (isLight) return { en: 'Ice Blue', ar: 'أزرق ثلجي', promptName: 'pale ice aqua blue' };
    return { en: 'Teal Blue', ar: 'أزرق تركواز', promptName: 'muted teal cyan blue' };
  }
  if (h < 250) {
    if (isDeep) return { en: 'Navy Blue', ar: 'كحلي داكن', promptName: 'deep classic navy blue' };
    if (isLight) return { en: 'Baby Blue', ar: 'أزرق سماوي', promptName: 'soft powder baby blue' };
    if (isMuted) return { en: 'Denim Blue', ar: 'أزرق جينز', promptName: 'slate medium denim blue' };
    return { en: 'Royal Blue', ar: 'أزرق ملكي', promptName: 'vibrant cobalt royal blue' };
  }
  if (h < 305) {
    if (isDeep) return { en: 'Deep Plum', ar: 'برقوقي داكن', promptName: 'deep eggplant plum purple' };
    if (isLight || isMuted) return { en: 'Soft Lavender', ar: 'لافندر ناعم', promptName: 'soft muted lavender lilac' };
    return { en: 'Rich Violet', ar: 'بنفسجي غني', promptName: 'rich royal violet purple' };
  }
  // 305..345 (mauve / rose / magenta)
  if (isDeep) return { en: 'Wine Mauve', ar: 'موف عنابي', promptName: 'deep berry wine mauve' };
  if (isMuted) return { en: 'Dusty Rose', ar: 'وردي مطفي', promptName: 'muted dusty rose mauve pink' };
  if (isLight) return { en: 'Blush Pink', ar: 'وردي فاتح', promptName: 'soft pastel blush pink' };
  return { en: 'Berry Pink', ar: 'وردي توتي', promptName: 'vibrant rose berry pink' };
}

/**
 * Builds an accurate English color phrase for backend AI image prompts,
 * keeping exact hex precision without leaking Arabic words into FLUX prompts.
 */
export function resolveShadePromptPhrase(params: { color?: string; colorHex?: string }): string {
  const normalizedHex = normalizeHex(params.colorHex);
  const rawColor = params.color?.trim() ?? '';

  if (normalizedHex) {
    const described = describeHexShade(normalizedHex);
    const hasCustomEnglishName =
      rawColor.length > 0 &&
      !ARABIC_REGEX.test(rawColor) &&
      !rawColor.includes('#') &&
      rawColor.toLowerCase() !== described.en.toLowerCase();
    const label = hasCustomEnglishName ? `${rawColor} (${described.promptName})` : described.promptName;
    return `${label} (exact shade ${normalizedHex})`;
  }

  if (rawColor) {
    const preset = findPresetShadeByName(rawColor);
    if (preset) {
      return `${preset.promptName} (exact shade ${preset.hex})`;
    }
    if (!ARABIC_REGEX.test(rawColor)) {
      return rawColor;
    }
  }

  return '';
}

const COLOR_MODIFIERS =
  '(?:deep|dark|light|muted|pale|washed|jet|crisp|warm|soft|rich|bright|pastel|dusty|vibrant|classic|earthy|pure|off-white|light-wash|medium-wash|dark-wash)';
const COLOR_WORDS =
  '(?:black|white|ivory|cream|beige|taupe|camel|tan|mocha|chocolate|brown|grey|gray|charcoal|burgundy|wine|maroon|crimson|red|terracotta|rust|rose|pink|blush|mustard|ochre|gold|golden|yellow|olive|sage|forest|emerald|mint|green|teal|cyan|aqua|navy|cobalt|royal|baby\\s+blue|sky\\s+blue|blue|plum|eggplant|lavender|lilac|violet|purple|mauve|berry|orange|peach|coral|khaki|sand|wheat|silver|brass)';
const HARDWARE_FOLLOWERS =
  '(?!\\s+(?:zipper|zippers|zip|button|buttons|buckle|buckles|eyelet|eyelets|clasp|chain|hardware|stud|studs|rivet|rivets|trim|stitching|topstitching|sole|outsole|midsole|laces|lace|logo|frame|lenses))';

const CONFLICTING_COLOR_REGEX = new RegExp(
  `\\b(?:${COLOR_MODIFIERS}\\s+){0,2}${COLOR_WORDS}${HARDWARE_FOLLOWERS}\\b`,
  'gi',
);

function stripConflictingColorWords(description: string): string {
  return description
    .replace(CONFLICTING_COLOR_REGEX, ' ')
    .replace(/\b(?:in|of)\s+(?:a\s+)?(?:shade|tone|color)?\s*(?=,|\.|with|and|$)/gi, ' ')
    .replace(/\s+([,.;])/g, '$1')
    .replace(/,\s*,+/g, ',')
    .replace(/^\s*[,.\-]+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)), false);
  return out;
}

function encodeSolidPngFallback(r: number, g: number, b: number, size = 16): string {
  const rowBytes = 1 + size * 3;
  const raw = new Uint8Array(rowBytes * size);
  for (let y = 0; y < size; y++) {
    const offset = y * rowBytes;
    raw[offset] = 0; // filter type 0 (None)
    for (let x = 0; x < size; x++) {
      const p = offset + 1 + x * 3;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
    }
  }

  // Minimal valid zlib stream with a single uncompressed stored deflate block
  const zlib = new Uint8Array(2 + 5 + raw.length + 4);
  zlib[0] = 0x78;
  zlib[1] = 0x01;
  zlib[2] = 0x01; // final stored block
  zlib[3] = raw.length & 0xff;
  zlib[4] = (raw.length >>> 8) & 0xff;
  const nlen = ~raw.length & 0xffff;
  zlib[5] = nlen & 0xff;
  zlib[6] = (nlen >>> 8) & 0xff;
  zlib.set(raw, 7);
  new DataView(zlib.buffer).setUint32(7 + raw.length, adler32(raw), false);

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, size, false);
  ihdrView.setUint32(4, size, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = makePngChunk('IHDR', ihdr);
  const c2 = makePngChunk('IDAT', zlib);
  const c3 = makePngChunk('IEND', new Uint8Array(0));
  const full = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let pos = 0;
  for (const part of [sig, c1, c2, c3]) {
    full.set(part, pos);
    pos += part.length;
  }

  let bin = '';
  for (let i = 0; i < full.length; i++) {
    bin += String.fromCharCode(full[i]);
  }
  return `data:image/png;base64,${btoa(bin)}`;
}

/**
 * Creates a lightweight solid-color PNG swatch ("paint sample card") filled
 * with the exact chosen #RRGGBB hex color for visual color conditioning.
 */
export function createSolidColorSwatchDataUrl(rawHex: string, size = 256): string | null {
  const normalized = normalizeHex(rawHex);
  if (!normalized) return null;

  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = normalized;
        ctx.fillRect(0, 0, size, size);
        const url = canvas.toDataURL('image/png');
        if (url.startsWith('data:image/png;base64,')) {
          return url;
        }
      }
    } catch {
      // Fall back to pure-JS PNG encoder below.
    }
  }

  const { r, g, b } = hexToRgb(normalized);
  return encodeSolidPngFallback(r, g, b, 16);
}

/**
 * Preserves Gemini's rich 30 to 50 word garment silhouette/fabric description
 * while stripping conflicting old garment colors and applying the exact chosen shade.
 */
export function applyColorOverrideToDescription(
  baseDescription: string,
  params: { color?: string; colorHex?: string },
): string {
  const withoutPrefix = baseDescription
    .trim()
    .replace(/^Exact color:\s*[^.]*(?:\.\s*|$)/i, '')
    .trim();
  const shadePhrase = resolveShadePromptPhrase(params);
  if (!shadePhrase) return withoutPrefix.slice(0, 400);
  const cleanedBase = stripConflictingColorWords(withoutPrefix);
  if (!cleanedBase) return `Exact color: ${shadePhrase}`.slice(0, 400);
  return `Exact color: ${shadePhrase}. ${cleanedBase}`.slice(0, 400);
}

/**
 * Returns only the user's first name for friendly personal greetings.
 */
export function getFirstName(
  profile?: { firstName?: string; displayName?: string } | null,
  fallbackName?: string | null,
): string {
  const explicit = profile?.firstName?.trim();
  if (explicit) return explicit.split(/\s+/)[0];
  const full = profile?.displayName?.trim() || fallbackName?.trim() || '';
  if (!full) return 'Guest';
  return full.split(/\s+/)[0] || 'Guest';
}
