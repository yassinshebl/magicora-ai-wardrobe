import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import type { UserProfile } from '../types/domain';
import { getFirebaseServices, isFirebaseConfigured } from '../services/firebase/config';
import type { AppRepository } from '../services/data/repository';
import { createFirebaseRepository } from '../services/data/firebaseRepository';
import { createLocalDemoRepository } from '../services/data/localDemoRepository';
import { useLanguage } from '../i18n/LanguageContext';
import {
  setRuntimeHfToken,
  setRuntimeSharedApiKey,
  setRuntimeStudioCardWorker,
} from '../services/settings/settingsStorage';

export interface AuthUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

type AuthStatus = 'loading' | 'signed-out' | 'unauthorized' | 'ready';

interface AuthContextValue {
  user: AuthUser | null;
  profile: UserProfile | null;
  status: AuthStatus;
  mode: 'firebase' | 'demo';
  repository: AppRepository;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfileState: (next: UserProfile) => Promise<void>;
}

const DEMO_SIGNED_IN_KEY = 'magicora_demo_signed_in';
const DEMO_USER: AuthUser = {
  uid: 'demo-user-magicora',
  displayName: 'Yassin',
  email: 'demo@magicora.local',
};

const AuthContext = createContext<AuthContextValue | null>(null);

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code ?? '');
  const message = String((err as { message?: unknown }).message ?? '');
  return (
    code.includes('permission-denied') ||
    message.toLowerCase().includes('missing or insufficient permissions')
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { lang, setLang } = useLanguage();
  const firebaseEnabled = useMemo(() => isFirebaseConfigured(), []);
  const mode: 'firebase' | 'demo' = firebaseEnabled ? 'firebase' : 'demo';

  const repository = useMemo<AppRepository>(() => {
    if (firebaseEnabled) {
      return createFirebaseRepository(getFirebaseServices().db);
    }
    return createLocalDemoRepository();
  }, [firebaseEnabled]);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [authError, setAuthError] = useState<string | null>(null);

  const langRef = useRef(lang);
  langRef.current = lang;

  const hydrateUserProfile = useCallback(
    async (authUser: AuthUser) => {
      try {
        let existing = await repository.getProfile(authUser.uid);
        if (!existing) {
          const initial: UserProfile = {
            uid: authUser.uid,
            displayName: authUser.displayName || authUser.email.split('@')[0] || 'Guest',
            email: authUser.email,
            language: langRef.current,
            onboardingCompleted: false,
            preferences: {
              favoriteColors: ['Burgundy', 'Beige'],
              preferredStyles: ['classic'],
              preferredFit: 'balanced',
            },
            updatedAt: Date.now(),
          };
          await repository.saveProfile(authUser.uid, initial);
          existing = initial;
        } else if (existing.language === 'ar' || existing.language === 'en') {
          setLang(existing.language);
        }
        setProfile(existing);
        const sharedConfig = await repository.getSharedAiConfig();
        setRuntimeSharedApiKey(sharedConfig.geminiApiKey);
        setRuntimeHfToken(sharedConfig.hfToken);
        setRuntimeStudioCardWorker({
          url: sharedConfig.studioCardWorkerUrl,
          key: sharedConfig.studioCardWorkerKey,
        });
        setStatus('ready');
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          setProfile(null);
          setStatus('unauthorized');
          return;
        }
        setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
        setStatus('signed-out');
      }
    },
    [repository, setLang],
  );

  // Sync user-initiated language switches back to their stored profile while signed in
  useEffect(() => {
    if (status !== 'ready' || !user || !profile || profile.language === lang) return;
    const updated: UserProfile = { ...profile, language: lang, updatedAt: Date.now() };
    setProfile(updated);
    void repository.saveProfile(user.uid, updated).catch(() => {
      // Ignore transient save failures; language remains active locally
    });
  }, [lang, profile, repository, status, user]);

  useEffect(() => {
    if (mode === 'demo') {
      const wasSignedIn = localStorage.getItem(DEMO_SIGNED_IN_KEY) === '1';
      if (wasSignedIn) {
        setUser(DEMO_USER);
        void hydrateUserProfile(DEMO_USER);
      } else {
        setStatus('signed-out');
      }
      return;
    }

    const { auth } = getFirebaseServices();
    void getRedirectResult(auth).catch((err) => {
      setAuthError(err instanceof Error ? err.message : 'Sign-in redirect failed.');
    });

    const unsub = onAuthStateChanged(auth, (fbUser: User | null) => {
      setAuthError(null);
      if (!fbUser || !fbUser.email) {
        setRuntimeSharedApiKey(null);
        setRuntimeHfToken(null);
        setRuntimeStudioCardWorker({ url: null, key: null });
        setUser(null);
        setProfile(null);
        setStatus('signed-out');
        return;
      }
      const mapped: AuthUser = {
        uid: fbUser.uid,
        displayName: fbUser.displayName || fbUser.email.split('@')[0],
        email: fbUser.email,
        photoURL: fbUser.photoURL ?? undefined,
      };
      setUser(mapped);
      void hydrateUserProfile(mapped);
    });

    return () => unsub();
  }, [hydrateUserProfile, mode]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (mode === 'demo') {
      localStorage.setItem(DEMO_SIGNED_IN_KEY, '1');
      setUser(DEMO_USER);
      setStatus('loading');
      await hydrateUserProfile(DEMO_USER);
      return;
    }

    const { auth, googleProvider } = getFirebaseServices();
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = String((err as { code?: unknown })?.code ?? '');
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, googleProvider);
        } catch (redirectErr) {
          setAuthError(redirectErr instanceof Error ? redirectErr.message : 'Sign-in redirect failed.');
        }
        return;
      }
      if (code !== 'auth/popup-closed-by-user') {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    }
  }, [hydrateUserProfile, mode]);

  const signInDemo = useCallback(async () => {
    localStorage.setItem(DEMO_SIGNED_IN_KEY, '1');
    setUser(DEMO_USER);
    setStatus('loading');
    await hydrateUserProfile(DEMO_USER);
  }, [hydrateUserProfile]);

  const signOut = useCallback(async () => {
    setRuntimeSharedApiKey(null);
    setRuntimeHfToken(null);
    setRuntimeStudioCardWorker({ url: null, key: null });
    if (mode === 'demo') {
      localStorage.removeItem(DEMO_SIGNED_IN_KEY);
      setUser(null);
      setProfile(null);
      setStatus('signed-out');
      return;
    }
    const { auth } = getFirebaseServices();
    await firebaseSignOut(auth);
  }, [mode]);

  const updateProfileState = useCallback(
    async (next: UserProfile) => {
      if (!user) return;
      const stamped: UserProfile = { ...next, updatedAt: Date.now() };
      await repository.saveProfile(user.uid, stamped);
      setProfile(stamped);
    },
    [repository, user],
  );

  const value = useMemo(
    () => ({
      user,
      profile,
      status,
      mode,
      repository,
      authError,
      signInWithGoogle,
      signInDemo,
      signOut,
      updateProfileState,
    }),
    [
      user,
      profile,
      status,
      mode,
      repository,
      authError,
      signInWithGoogle,
      signInDemo,
      signOut,
      updateProfileState,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
