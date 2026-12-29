import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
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
  WardrobeItem,
} from '../types/domain';
import { useAuth } from './AuthContext';

interface WardrobeContextValue {
  items: WardrobeItem[];
  avatar: AvatarRecord | null;
  outfits: OutfitRecord[];
  looks: TryOnLook[];
  styleMemory: StyleMemoryEvent[];
  weekSchedule: DayScheduleRecord[];
  loading: boolean;
  addItem: (item: NewWardrobeItem) => Promise<WardrobeItem>;
  updateItem: (itemId: string, patch: Partial<Omit<WardrobeItem, 'id' | 'createdAt'>>) => Promise<void>;
  deleteItem: (itemId: string) => Promise<void>;
  toggleItemFavorite: (itemId: string) => Promise<void>;
  saveAvatar: (avatar: AvatarRecord) => Promise<void>;
  deleteAvatar: () => Promise<void>;
  saveOutfit: (outfit: NewOutfitRecord) => Promise<OutfitRecord>;
  toggleOutfitFavorite: (outfitId: string) => Promise<void>;
  deleteOutfit: (outfitId: string) => Promise<void>;
  saveLook: (look: NewTryOnLook) => Promise<TryOnLook>;
  toggleLookFavorite: (lookId: string) => Promise<void>;
  deleteLook: (lookId: string) => Promise<void>;
  recordStyleMemory: (event: NewStyleMemoryEvent) => Promise<void>;
  resetStyleMemory: () => Promise<void>;
  saveDaySchedule: (dayKey: ScheduleDateKey, slots: PlannedOutfitSlot[]) => Promise<void>;
  clearWeekSchedule: (dayKeys?: ScheduleDateKey[]) => Promise<void>;
  reloadAll: () => Promise<void>;
}

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const { user, status, repository } = useAuth();
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [avatar, setAvatar] = useState<AvatarRecord | null>(null);
  const [outfits, setOutfits] = useState<OutfitRecord[]>([]);
  const [looks, setLooks] = useState<TryOnLook[]>([]);
  const [styleMemory, setStyleMemory] = useState<StyleMemoryEvent[]>([]);
  const [weekSchedule, setWeekSchedule] = useState<DayScheduleRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const reloadAll = useCallback(async () => {
    if (!user || status !== 'ready') {
      setItems([]);
      setAvatar(null);
      setOutfits([]);
      setLooks([]);
      setStyleMemory([]);
      setWeekSchedule([]);
      return;
    }

    setLoading(true);
    try {
      const [w, a, o, l, m, ws] = await Promise.all([
        repository.listWardrobe(user.uid),
        repository.getAvatar(user.uid),
        repository.listOutfits(user.uid),
        repository.listLooks(user.uid),
        repository.listStyleMemory(user.uid, 20),
        repository.listWeekSchedule(user.uid).catch(() => []),
      ]);
      setItems(w);
      setAvatar(a);
      setOutfits(o);
      setLooks(l);
      setStyleMemory(m);
      setWeekSchedule(ws);
    } catch {
      // Keep existing state safely on transient network or permission failure.
    } finally {
      setLoading(false);
    }
  }, [repository, status, user]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const addItem = useCallback(
    async (item: NewWardrobeItem) => {
      if (!user) throw new Error('User not signed in.');
      const created = await repository.addWardrobeItem(user.uid, item);
      setItems((prev) => [created, ...prev]);
      return created;
    },
    [repository, user],
  );

  const updateItem = useCallback(
    async (itemId: string, patch: Partial<Omit<WardrobeItem, 'id' | 'createdAt'>>) => {
      if (!user) return;
      await repository.updateWardrobeItem(user.uid, itemId, patch);
      setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
    },
    [repository, user],
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      if (!user) return;
      await repository.deleteWardrobeItem(user.uid, itemId);
      setItems((prev) => prev.filter((it) => it.id !== itemId));
    },
    [repository, user],
  );

  const toggleItemFavorite = useCallback(
    async (itemId: string) => {
      const target = items.find((i) => i.id === itemId);
      if (!target) return;
      await updateItem(itemId, { isFavorite: !target.isFavorite });
    },
    [items, updateItem],
  );

  const saveAvatar = useCallback(
    async (next: AvatarRecord) => {
      if (!user) return;
      const stamped = { ...next, updatedAt: Date.now() };
      await repository.saveAvatar(user.uid, stamped);
      setAvatar(stamped);
    },
    [repository, user],
  );

  const deleteAvatar = useCallback(async () => {
    if (!user) return;
    await repository.deleteAvatar(user.uid);
    setAvatar(null);
  }, [repository, user]);

  const saveOutfit = useCallback(
    async (outfit: NewOutfitRecord) => {
      if (!user) throw new Error('User not signed in.');
      const created = await repository.saveOutfit(user.uid, outfit);
      setOutfits((prev) => [created, ...prev]);
      return created;
    },
    [repository, user],
  );

  const toggleOutfitFavorite = useCallback(
    async (outfitId: string) => {
      if (!user) return;
      const target = outfits.find((o) => o.id === outfitId);
      if (!target) return;
      const nextFav = !target.isFavorite;
      await repository.toggleOutfitFavorite(user.uid, outfitId, nextFav);
      setOutfits((prev) => prev.map((o) => (o.id === outfitId ? { ...o, isFavorite: nextFav } : o)));
    },
    [outfits, repository, user],
  );

  const deleteOutfit = useCallback(
    async (outfitId: string) => {
      if (!user) return;
      await repository.deleteOutfit(user.uid, outfitId);
      setOutfits((prev) => prev.filter((o) => o.id !== outfitId));
    },
    [repository, user],
  );

  const saveLook = useCallback(
    async (look: NewTryOnLook) => {
      if (!user) throw new Error('User not signed in.');
      const created = await repository.saveLook(user.uid, look);
      setLooks((prev) => [created, ...prev]);
      return created;
    },
    [repository, user],
  );

  const toggleLookFavorite = useCallback(
    async (lookId: string) => {
      if (!user) return;
      const target = looks.find((l) => l.id === lookId);
      if (!target) return;
      const nextFav = !target.isFavorite;
      await repository.toggleLookFavorite(user.uid, lookId, nextFav);
      setLooks((prev) => prev.map((l) => (l.id === lookId ? { ...l, isFavorite: nextFav } : l)));
    },
    [looks, repository, user],
  );

  const deleteLook = useCallback(
    async (lookId: string) => {
      if (!user) return;
      await repository.deleteLook(user.uid, lookId);
      setLooks((prev) => prev.filter((l) => l.id !== lookId));
    },
    [repository, user],
  );

  const recordStyleMemory = useCallback(
    async (event: NewStyleMemoryEvent) => {
      if (!user) return;
      const created = await repository.addStyleMemory(user.uid, event);
      setStyleMemory((prev) => [created, ...prev].slice(0, 20));
    },
    [repository, user],
  );

  const resetStyleMemory = useCallback(async () => {
    if (!user) return;
    await repository.clearStyleMemory(user.uid);
    setStyleMemory([]);
  }, [repository, user]);

  const saveDaySchedule = useCallback(
    async (dayKey: ScheduleDateKey, slots: PlannedOutfitSlot[]) => {
      if (!user) return;
      const saved = await repository.saveWeekDaySchedule(user.uid, dayKey, slots);
      setWeekSchedule((prev) => {
        const without = prev.filter((d) => d.dayKey !== dayKey);
        return saved.slots.length > 0 ? [...without, saved] : without;
      });
    },
    [repository, user],
  );

  const clearWeekSchedule = useCallback(
    async (dayKeys?: ScheduleDateKey[]) => {
      if (!user) return;
      await repository.clearWeekSchedule(user.uid, dayKeys);
      if (dayKeys && dayKeys.length > 0) {
        const dropSet = new Set(dayKeys);
        setWeekSchedule((prev) => prev.filter((d) => !dropSet.has(d.dayKey)));
      } else {
        setWeekSchedule([]);
      }
    },
    [repository, user],
  );

  const value = useMemo(
    () => ({
      items,
      avatar,
      outfits,
      looks,
      styleMemory,
      weekSchedule,
      loading,
      addItem,
      updateItem,
      deleteItem,
      toggleItemFavorite,
      saveAvatar,
      deleteAvatar,
      saveOutfit,
      toggleOutfitFavorite,
      deleteOutfit,
      saveLook,
      toggleLookFavorite,
      deleteLook,
      recordStyleMemory,
      resetStyleMemory,
      saveDaySchedule,
      clearWeekSchedule,
      reloadAll,
    }),
    [
      items,
      avatar,
      outfits,
      looks,
      styleMemory,
      weekSchedule,
      loading,
      addItem,
      updateItem,
      deleteItem,
      toggleItemFavorite,
      saveAvatar,
      deleteAvatar,
      saveOutfit,
      toggleOutfitFavorite,
      deleteOutfit,
      saveLook,
      toggleLookFavorite,
      deleteLook,
      recordStyleMemory,
      resetStyleMemory,
      saveDaySchedule,
      clearWeekSchedule,
      reloadAll,
    ],
  );

  return <WardrobeContext.Provider value={value}>{children}</WardrobeContext.Provider>;
}

export function useWardrobe(): WardrobeContextValue {
  const ctx = useContext(WardrobeContext);
  if (!ctx) {
    throw new Error('useWardrobe must be used within a WardrobeProvider');
  }
  return ctx;
}
