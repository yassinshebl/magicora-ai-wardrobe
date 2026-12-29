import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Firestore,
  type UpdateData,
} from 'firebase/firestore';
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

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

function readConfigField(
  data: Record<string, unknown>,
  preferredKey: string,
  aliases: string[] = [],
): string | null {
  const direct = data[preferredKey];
  if (typeof direct === 'string' && direct.trim()) {
    return direct.trim();
  }
  const wanted = new Set([preferredKey, ...aliases].map((k) => k.toLowerCase()));
  for (const [key, val] of Object.entries(data)) {
    if (wanted.has(key.trim().toLowerCase()) && typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

export function createFirebaseRepository(db: Firestore): AppRepository {
  return {
    async getSharedAiConfig() {
      try {
        const snap = await getDoc(doc(db, 'appConfig', 'ai'));
        if (!snap.exists()) {
          return {
            geminiApiKey: null,
            hfToken: null,
            studioCardWorkerUrl: null,
            studioCardWorkerKey: null,
          };
        }
        const data = snap.data() as Record<string, unknown>;
        const geminiApiKey = readConfigField(data, 'geminiApiKey');
        const hfToken = readConfigField(data, 'hfToken');
        const rawWorkerUrl = readConfigField(data, 'studioCardWorkerUrl', ['workerUrl']);
        const studioCardWorkerUrl = rawWorkerUrl
          ? (/^https?:\/\//i.test(rawWorkerUrl)
              ? rawWorkerUrl
              : `https://${rawWorkerUrl}`
            ).replace(/\/+$/, '')
          : null;
        const studioCardWorkerKey = readConfigField(data, 'studioCardWorkerKey', ['workerKey']);
        return { geminiApiKey, hfToken, studioCardWorkerUrl, studioCardWorkerKey };
      } catch {
        return {
          geminiApiKey: null,
          hfToken: null,
          studioCardWorkerUrl: null,
          studioCardWorkerKey: null,
        };
      }
    },

    async getProfile(uid) {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) return null;
      return snap.data() as UserProfile;
    },

    async saveProfile(uid, profile) {
      await setDoc(
        doc(db, 'users', uid),
        stripUndefined({
          uid,
          firstName: profile.firstName?.trim() || undefined,
          lastName: profile.lastName?.trim() || undefined,
          displayName: profile.displayName,
          email: profile.email,
          language: profile.language,
          onboardingCompleted: profile.onboardingCompleted,
          preferences: stripUndefined(profile.preferences as unknown as Record<string, unknown>),
          updatedAt: profile.updatedAt || Date.now(),
        }),
      );
    },

    async getAvatar(uid) {
      const snap = await getDoc(doc(db, 'users', uid, 'avatars', 'primary'));
      if (!snap.exists()) return null;
      return snap.data() as AvatarRecord;
    },

    async saveAvatar(uid, avatar) {
      await setDoc(doc(db, 'users', uid, 'avatars', 'primary'), {
        imageDataUrl: avatar.imageDataUrl,
        byteSize: avatar.byteSize,
        consentAcceptedAt: avatar.consentAcceptedAt ?? null,
        updatedAt: avatar.updatedAt || Date.now(),
      });
    },

    async deleteAvatar(uid) {
      await deleteDoc(doc(db, 'users', uid, 'avatars', 'primary'));
    },

    async listWardrobe(uid) {
      const q = query(collection(db, 'users', uid, 'wardrobe'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ ...(d.data() as Omit<WardrobeItem, 'id'>), id: d.id }));
    },

    async addWardrobeItem(uid, item: NewWardrobeItem) {
      const payload = stripUndefined({
        ...item,
        createdAt: Date.now(),
      });
      const ref = await addDoc(collection(db, 'users', uid, 'wardrobe'), payload);
      return { ...(payload as Omit<WardrobeItem, 'id'>), id: ref.id };
    },

    async updateWardrobeItem(uid, itemId, patch) {
      const updatePayload: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(patch)) {
        if (val === undefined) {
          updatePayload[key] = deleteField();
        } else {
          updatePayload[key] = val;
        }
      }
      await updateDoc(
        doc(db, 'users', uid, 'wardrobe', itemId),
        updatePayload as UpdateData<DocumentData>,
      );
    },

    async deleteWardrobeItem(uid, itemId) {
      await deleteDoc(doc(db, 'users', uid, 'wardrobe', itemId));
    },

    async listOutfits(uid) {
      const q = query(collection(db, 'users', uid, 'outfits'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ ...(d.data() as Omit<OutfitRecord, 'id'>), id: d.id }));
    },

    async saveOutfit(uid, outfit: NewOutfitRecord) {
      const payload = stripUndefined({
        ...outfit,
        createdAt: Date.now(),
      });
      const ref = await addDoc(collection(db, 'users', uid, 'outfits'), payload);
      return { ...(payload as Omit<OutfitRecord, 'id'>), id: ref.id };
    },

    async toggleOutfitFavorite(uid, outfitId, isFavorite) {
      await updateDoc(doc(db, 'users', uid, 'outfits', outfitId), { isFavorite });
    },

    async deleteOutfit(uid, outfitId) {
      await deleteDoc(doc(db, 'users', uid, 'outfits', outfitId));
    },

    async listLooks(uid) {
      const q = query(collection(db, 'users', uid, 'looks'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ ...(d.data() as Omit<TryOnLook, 'id'>), id: d.id }));
    },

    async saveLook(uid, look: NewTryOnLook) {
      const payload = stripUndefined({
        ...look,
        createdAt: Date.now(),
      });
      const ref = await addDoc(collection(db, 'users', uid, 'looks'), payload);
      return { ...(payload as Omit<TryOnLook, 'id'>), id: ref.id };
    },

    async toggleLookFavorite(uid, lookId, isFavorite) {
      await updateDoc(doc(db, 'users', uid, 'looks', lookId), { isFavorite });
    },

    async deleteLook(uid, lookId) {
      await deleteDoc(doc(db, 'users', uid, 'looks', lookId));
    },

    async listStyleMemory(uid, maxItems = 20) {
      const q = query(
        collection(db, 'users', uid, 'styleMemory'),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ ...(d.data() as Omit<StyleMemoryEvent, 'id'>), id: d.id }));
    },

    async addStyleMemory(uid, event: NewStyleMemoryEvent) {
      const payload = stripUndefined({
        ...event,
        createdAt: Date.now(),
      });
      const ref = await addDoc(collection(db, 'users', uid, 'styleMemory'), payload);
      return { ...(payload as Omit<StyleMemoryEvent, 'id'>), id: ref.id };
    },

    async clearStyleMemory(uid) {
      const snap = await getDocs(collection(db, 'users', uid, 'styleMemory'));
      if (snap.empty) return;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    },

    async listWeekSchedule(uid) {
      const snap = await getDocs(collection(db, 'users', uid, 'weekSchedule'));
      return snap.docs.map((d) => d.data() as DayScheduleRecord);
    },

    async saveWeekDaySchedule(uid, dayKey: ScheduleDateKey, slots: PlannedOutfitSlot[]) {
      const cleanedSlots: PlannedOutfitSlot[] = slots.slice(0, 3).map((slot) => ({
        id: slot.id.slice(0, 60),
        outfitName: slot.outfitName.trim().slice(0, 120) || 'Planned Look',
        itemIds: slot.itemIds.slice(0, 15),
        ...(slot.outfitId?.trim() ? { outfitId: slot.outfitId.trim().slice(0, 120) } : {}),
        ...(slot.occasion?.trim() ? { occasion: slot.occasion.trim().slice(0, 40) } : {}),
      }));
      const record: DayScheduleRecord = {
        dayKey,
        slots: cleanedSlots,
        updatedAt: Date.now(),
      };
      if (cleanedSlots.length === 0) {
        await deleteDoc(doc(db, 'users', uid, 'weekSchedule', dayKey));
      } else {
        await setDoc(doc(db, 'users', uid, 'weekSchedule', dayKey), record);
      }
      return record;
    },

    async clearWeekSchedule(uid, dayKeys?: ScheduleDateKey[]) {
      if (dayKeys && dayKeys.length > 0) {
        const batch = writeBatch(db);
        dayKeys.forEach((key) => {
          batch.delete(doc(db, 'users', uid, 'weekSchedule', key));
        });
        await batch.commit();
        return;
      }
      const snap = await getDocs(collection(db, 'users', uid, 'weekSchedule'));
      if (snap.empty) return;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    },
  };
}
