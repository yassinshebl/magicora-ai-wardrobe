import type {
  AvatarRecord,
  DayScheduleRecord,
  NewOutfitRecord,
  NewStyleMemoryEvent,
  NewTryOnLook,
  NewWardrobeItem,
  OutfitRecord,
  PlannedOutfitSlot,
  ScheduleDateKey,
  StyleMemoryEvent,
  TryOnLook,
  UserProfile,
  WardrobeItem,
} from '../../types/domain';

export interface SharedAiConfig {
  geminiApiKey: string | null;
  hfToken: string | null;
  studioCardWorkerUrl: string | null;
  studioCardWorkerKey: string | null;
}

export interface AppRepository {
  getSharedAiConfig(): Promise<SharedAiConfig>;

  getProfile(uid: string): Promise<UserProfile | null>;
  saveProfile(uid: string, profile: UserProfile): Promise<void>;

  getAvatar(uid: string): Promise<AvatarRecord | null>;
  saveAvatar(uid: string, avatar: AvatarRecord): Promise<void>;
  deleteAvatar(uid: string): Promise<void>;

  listWardrobe(uid: string): Promise<WardrobeItem[]>;
  addWardrobeItem(uid: string, item: NewWardrobeItem): Promise<WardrobeItem>;
  updateWardrobeItem(
    uid: string,
    itemId: string,
    patch: Partial<Omit<WardrobeItem, 'id' | 'createdAt'>>,
  ): Promise<void>;
  deleteWardrobeItem(uid: string, itemId: string): Promise<void>;

  listOutfits(uid: string): Promise<OutfitRecord[]>;
  saveOutfit(uid: string, outfit: NewOutfitRecord): Promise<OutfitRecord>;
  toggleOutfitFavorite(uid: string, outfitId: string, isFavorite: boolean): Promise<void>;
  deleteOutfit(uid: string, outfitId: string): Promise<void>;

  listLooks(uid: string): Promise<TryOnLook[]>;
  saveLook(uid: string, look: NewTryOnLook): Promise<TryOnLook>;
  toggleLookFavorite(uid: string, lookId: string, isFavorite: boolean): Promise<void>;
  deleteLook(uid: string, lookId: string): Promise<void>;

  listStyleMemory(uid: string, maxItems?: number): Promise<StyleMemoryEvent[]>;
  addStyleMemory(uid: string, event: NewStyleMemoryEvent): Promise<StyleMemoryEvent>;
  clearStyleMemory(uid: string): Promise<void>;

  listWeekSchedule(uid: string): Promise<DayScheduleRecord[]>;
  saveWeekDaySchedule(
    uid: string,
    dayKey: ScheduleDateKey,
    slots: PlannedOutfitSlot[],
  ): Promise<DayScheduleRecord>;
  clearWeekSchedule(uid: string, dayKeys?: ScheduleDateKey[]): Promise<void>;
}
