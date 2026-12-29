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
import type { AppRepository } from './repository';

interface DemoUserStore {
  profile: UserProfile | null;
  avatar: AvatarRecord | null;
  wardrobe: WardrobeItem[];
  outfits: OutfitRecord[];
  looks: TryOnLook[];
  styleMemory: StyleMemoryEvent[];
  weekSchedule: DayScheduleRecord[];
}

const STORAGE_PREFIX = 'magicora_demo_store_';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function emptyStore(): DemoUserStore {
  return {
    profile: null,
    avatar: null,
    wardrobe: [],
    outfits: [],
    looks: [],
    styleMemory: [],
    weekSchedule: [],
  };
}

export function createLocalDemoRepository(): AppRepository {
  const memoryFallback = new Map<string, DemoUserStore>();

  function readStore(uid: string): DemoUserStore {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
      if (raw) {
        return { ...emptyStore(), ...(JSON.parse(raw) as Partial<DemoUserStore>) };
      }
    } catch {
      // Fallback to in-memory map if localStorage is unavailable.
    }
    return memoryFallback.get(uid) ?? emptyStore();
  }

  function writeStore(uid: string, store: DemoUserStore): void {
    memoryFallback.set(uid, store);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(store));
    } catch {
      // Keep in-memory fallback when localStorage quota is full.
    }
  }

  return {
    async getSharedAiConfig() {
      return {
        geminiApiKey: null,
        hfToken: null,
        studioCardWorkerUrl: null,
        studioCardWorkerKey: null,
      };
    },

    async getProfile(uid) {
      return readStore(uid).profile;
    },

    async saveProfile(uid, profile) {
      const store = readStore(uid);
      store.profile = { ...profile, updatedAt: profile.updatedAt || Date.now() };
      writeStore(uid, store);
    },

    async getAvatar(uid) {
      return readStore(uid).avatar;
    },

    async saveAvatar(uid, avatar) {
      const store = readStore(uid);
      store.avatar = { ...avatar, updatedAt: avatar.updatedAt || Date.now() };
      writeStore(uid, store);
    },

    async deleteAvatar(uid) {
      const store = readStore(uid);
      store.avatar = null;
      writeStore(uid, store);
    },

    async listWardrobe(uid) {
      return [...readStore(uid).wardrobe].sort((a, b) => b.createdAt - a.createdAt);
    },

    async addWardrobeItem(uid, item: NewWardrobeItem) {
      const store = readStore(uid);
      const created: WardrobeItem = {
        ...item,
        id: makeId('item'),
        createdAt: Date.now(),
      };
      store.wardrobe = [created, ...store.wardrobe];
      writeStore(uid, store);
      return created;
    },

    async updateWardrobeItem(uid, itemId, patch) {
      const store = readStore(uid);
      store.wardrobe = store.wardrobe.map((entry) =>
        entry.id === itemId ? { ...entry, ...patch } : entry,
      );
      writeStore(uid, store);
    },

    async deleteWardrobeItem(uid, itemId) {
      const store = readStore(uid);
      store.wardrobe = store.wardrobe.filter((entry) => entry.id !== itemId);
      writeStore(uid, store);
    },

    async listOutfits(uid) {
      return [...readStore(uid).outfits].sort((a, b) => b.createdAt - a.createdAt);
    },

    async saveOutfit(uid, outfit: NewOutfitRecord) {
      const store = readStore(uid);
      const created: OutfitRecord = {
        ...outfit,
        id: makeId('outfit'),
        createdAt: Date.now(),
      };
      store.outfits = [created, ...store.outfits];
      writeStore(uid, store);
      return created;
    },

    async toggleOutfitFavorite(uid, outfitId, isFavorite) {
      const store = readStore(uid);
      store.outfits = store.outfits.map((entry) =>
        entry.id === outfitId ? { ...entry, isFavorite } : entry,
      );
      writeStore(uid, store);
    },

    async deleteOutfit(uid, outfitId) {
      const store = readStore(uid);
      store.outfits = store.outfits.filter((entry) => entry.id !== outfitId);
      writeStore(uid, store);
    },

    async listLooks(uid) {
      return [...readStore(uid).looks].sort((a, b) => b.createdAt - a.createdAt);
    },

    async saveLook(uid, look: NewTryOnLook) {
      const store = readStore(uid);
      const created: TryOnLook = {
        ...look,
        id: makeId('look'),
        createdAt: Date.now(),
      };
      store.looks = [created, ...store.looks];
      writeStore(uid, store);
      return created;
    },

    async toggleLookFavorite(uid, lookId, isFavorite) {
      const store = readStore(uid);
      store.looks = store.looks.map((entry) =>
        entry.id === lookId ? { ...entry, isFavorite } : entry,
      );
      writeStore(uid, store);
    },

    async deleteLook(uid, lookId) {
      const store = readStore(uid);
      store.looks = store.looks.filter((entry) => entry.id !== lookId);
      writeStore(uid, store);
    },

    async listStyleMemory(uid, maxItems = 20) {
      return [...readStore(uid).styleMemory]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, maxItems);
    },

    async addStyleMemory(uid, event: NewStyleMemoryEvent) {
      const store = readStore(uid);
      const created: StyleMemoryEvent = {
        ...event,
        id: makeId('mem'),
        createdAt: Date.now(),
      };
      store.styleMemory = [created, ...store.styleMemory].slice(0, 60);
      writeStore(uid, store);
      return created;
    },

    async clearStyleMemory(uid) {
      const store = readStore(uid);
      store.styleMemory = [];
      writeStore(uid, store);
    },

    async listWeekSchedule(uid) {
      return [...readStore(uid).weekSchedule];
    },

    async saveWeekDaySchedule(uid, dayKey: ScheduleDateKey, slots: PlannedOutfitSlot[]) {
      const store = readStore(uid);
      const record: DayScheduleRecord = {
        dayKey,
        slots: slots.slice(0, 3),
        updatedAt: Date.now(),
      };
      const filtered = store.weekSchedule.filter((d) => d.dayKey !== dayKey);
      store.weekSchedule = record.slots.length > 0 ? [...filtered, record] : filtered;
      writeStore(uid, store);
      return record;
    },

    async clearWeekSchedule(uid, dayKeys?: ScheduleDateKey[]) {
      const store = readStore(uid);
      if (dayKeys && dayKeys.length > 0) {
        const dropSet = new Set(dayKeys);
        store.weekSchedule = store.weekSchedule.filter((d) => !dropSet.has(d.dayKey));
      } else {
        store.weekSchedule = [];
      }
      writeStore(uid, store);
    },
  };
}
