export type Language = 'en' | 'ar';

export type TabId = 'home' | 'wardrobe' | 'stylist' | 'week' | 'profile';

export const WEEK_DAY_KEYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'] as const;

export type WeekDayKey = (typeof WEEK_DAY_KEYS)[number];

/** ISO local calendar date key ("YYYY-MM-DD") or legacy WeekDayKey. */
export type ScheduleDateKey = string;

export const CLOTHING_CATEGORIES = [
  'tops',
  'jackets',
  'pants',
  'skirts',
  'dresses',
  'abayas',
  'sets',
  'activewear',
  'shoes',
  'bags',
  'scarves',
  'jewelry',
  'accessories',
] as const;

export type ClothingCategory = (typeof CLOTHING_CATEGORIES)[number];

export const STYLE_TAGS = [
  'classic',
  'casual',
  'smart-casual',
  'quiet-luxury',
  'modest',
  'chic',
  'vintage',
  'streetwear',
  'sport-chic',
  'boho',
  'preppy',
  'formal',
  'evening',
  'minimal',
] as const;

export type StyleTag = (typeof STYLE_TAGS)[number];

export const MAGIC_MOODS = [
  'confident',
  'feminine',
  'elegant',
  'relaxed',
  'bold',
  'playful',
  'comfortable',
] as const;

export type MagicMood = (typeof MAGIC_MOODS)[number];

export const PREFERRED_FITS = [
  'tailored',
  'relaxed',
  'oversized',
  'balanced',
] as const;

export type PreferredFit = (typeof PREFERRED_FITS)[number];

export const GENDER_OPTIONS = ['female', 'male', 'unspecified'] as const;

export type GenderOption = (typeof GENDER_OPTIONS)[number];

export interface UserPreferences {
  favoriteColors: string[];
  preferredStyles: string[];
  preferredFit: string;
  gender?: GenderOption;
  hijab?: boolean;
  heightCm?: number;
  weightKg?: number;
  weekStartDay?: WeekDayKey;
}

export interface UserProfile {
  uid: string;
  firstName?: string;
  lastName?: string;
  displayName: string;
  email: string;
  language: Language;
  onboardingCompleted: boolean;
  preferences: UserPreferences;
  updatedAt: number;
}

export interface AvatarRecord {
  imageDataUrl: string;
  byteSize: number;
  consentAcceptedAt: number | null;
  updatedAt: number;
}

export interface WardrobeItem {
  id: string;
  name: string;
  category: ClothingCategory;
  color: string;
  colorHex?: string;
  visualDescription?: string;
  styleTags: string[];
  imageDataUrl: string;
  byteSize: number;
  isFavorite: boolean;
  createdAt: number;
}

export type NewWardrobeItem = Omit<WardrobeItem, 'id' | 'createdAt'>;

export type OutfitSource = 'manual' | 'magic-mood' | 'recreate';

export interface OutfitRecord {
  id: string;
  name: string;
  itemIds: string[];
  source: OutfitSource;
  mood?: string;
  style?: string;
  occasion?: string;
  explanation?: string;
  isFavorite: boolean;
  createdAt: number;
}

export type NewOutfitRecord = Omit<OutfitRecord, 'id' | 'createdAt'>;

export interface TryOnLook {
  id: string;
  outfitId?: string;
  itemIds: string[];
  resultImageDataUrl: string;
  byteSize: number;
  modelUsed: string;
  isFavorite: boolean;
  createdAt: number;
}

export type NewTryOnLook = Omit<TryOnLook, 'id' | 'createdAt'>;

export type StyleMemoryAction = 'love' | 'dislike' | 'swap' | 'save';

export interface StyleMemoryEvent {
  id: string;
  action: StyleMemoryAction;
  itemIds: string[];
  mood?: string;
  style?: string;
  note?: string;
  createdAt: number;
}

export type NewStyleMemoryEvent = Omit<StyleMemoryEvent, 'id' | 'createdAt'>;

export interface PlannedOutfitSlot {
  id: string;
  outfitName: string;
  itemIds: string[];
  outfitId?: string;
  occasion?: string;
}

export interface DayScheduleRecord {
  dayKey: ScheduleDateKey;
  slots: PlannedOutfitSlot[];
  updatedAt: number;
}
