import { useCallback, useState } from 'react';
import type { MagicMood, TabId, WeekDayKey } from './types/domain';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WardrobeProvider, useWardrobe } from './context/WardrobeContext';
import { AppShell } from './components/layout/AppShell';
import { WelcomeScreen } from './components/auth/WelcomeScreen';
import { UnauthorizedScreen } from './components/auth/UnauthorizedScreen';
import { SplashScreen } from './components/onboarding/SplashScreen';
import { FeatureGallery } from './components/onboarding/FeatureGallery';
import { ProfileSetupFlow } from './components/onboarding/ProfileSetupFlow';
import { HomeScreen } from './components/home/HomeScreen';
import { WardrobeScreen, type WardrobeViewMode } from './components/wardrobe/WardrobeScreen';
import { StylistScreen, type StylistSubMode } from './components/stylist/StylistScreen';
import { WeekPlannerScreen } from './components/week/WeekPlannerScreen';
import { TryOnScreen } from './components/tryon/TryOnScreen';
import { ProfileScreen } from './components/profile/ProfileScreen';
import {
  describeClothingPiecesFromText,
  detectClosetPiecesFromPhoto,
} from './services/ai/geminiClient';
import { usePlaceholderAutoUpgrade } from './hooks/usePlaceholderAutoUpgrade';

const SIGNED_OUT_INTRO_KEY = 'magicora_intro_seen_v2';

function hasSeenSignedOutIntro(): boolean {
  try {
    return localStorage.getItem(SIGNED_OUT_INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

function markSignedOutIntroSeen(): void {
  try {
    localStorage.setItem(SIGNED_OUT_INTRO_KEY, '1');
  } catch {
    // Ignore storage errors.
  }
}

function MainAppContent({
  onReplayTour,
  tourCompletedThisSession,
  onCompleteOnboardingTour,
}: {
  onReplayTour: () => void;
  tourCompletedThisSession: boolean;
  onCompleteOnboardingTour: () => void;
}) {
  const { profile, mode, signOut, updateProfileState } = useAuth();
  const {
    items,
    avatar,
    outfits,
    looks,
    styleMemory,
    weekSchedule,
    addItem,
    updateItem,
    deleteItem,
    toggleItemFavorite,
    saveAvatar,
    saveOutfit,
    saveLook,
    toggleLookFavorite,
    deleteLook,
    recordStyleMemory,
    saveDaySchedule,
    clearWeekSchedule,
  } = useWardrobe();
  const { lang } = useLanguage();

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [wardrobeView, setWardrobeView] = useState<WardrobeViewMode>('pieces');
  const [wardrobeViewToken, setWardrobeViewToken] = useState<number | undefined>(undefined);
  const [stylistSubMode, setStylistSubMode] = useState<StylistSubMode>('manual');
  const [selectedMood, setSelectedMood] = useState<MagicMood>('confident');
  const [moodAutoRunToken, setMoodAutoRunToken] = useState<number | undefined>(undefined);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [tryOnReturnTab, setTryOnReturnTab] = useState<TabId>('stylist');
  const [tryOnDraftIds, setTryOnDraftIds] = useState<string[]>([]);
  const [tryOnOutfitId, setTryOnOutfitId] = useState<string | undefined>(undefined);

  // Silently upgrade any saved category placeholder cards in the background when the app opens
  usePlaceholderAutoUpgrade({
    enabled: Boolean(profile?.onboardingCompleted),
    items,
    onUpdateItem: updateItem,
  });

  const handleSelectTab = (tab: TabId) => {
    setTryOnOpen(false);
    setActiveTab(tab);
  };

  const handleSendToTryOn = (itemIds: string[], outfitId?: string) => {
    setTryOnReturnTab(activeTab);
    setTryOnDraftIds(itemIds);
    setTryOnOutfitId(outfitId);
    setTryOnOpen(true);
  };

  const handleChangeWeekStartDay = async (day: WeekDayKey) => {
    if (!profile) return;
    await updateProfileState({
      ...profile,
      preferences: {
        ...profile.preferences,
        weekStartDay: day,
      },
      updatedAt: Date.now(),
    });
  };

  // Firebase-driven trigger: any user with onboardingCompleted === false (brand new or deleted doc)
  // sees the Welcome Tour first, then goes straight into the Profile & Style DNA setup.
  if (profile && !profile.onboardingCompleted) {
    if (!tourCompletedThisSession) {
      return <FeatureGallery onComplete={onCompleteOnboardingTour} />;
    }
    return (
      <ProfileSetupFlow
        profile={profile}
        avatar={avatar}
        onSaveAvatar={saveAvatar}
        onComplete={updateProfileState}
      />
    );
  }

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      demoMode={mode === 'demo'}
    >
      {tryOnOpen && (
        <TryOnScreen
          avatar={avatar}
          items={items}
          outfits={outfits}
          preferences={profile?.preferences}
          preselectedItemIds={tryOnDraftIds}
          preselectedOutfitId={tryOnOutfitId}
          onBack={() => {
            setTryOnOpen(false);
            setActiveTab(tryOnReturnTab);
          }}
          onNavigateTab={handleSelectTab}
          onAcceptConsent={async () => {
            if (!avatar) return;
            await saveAvatar({ ...avatar, consentAcceptedAt: Date.now() });
          }}
          onSaveLook={saveLook}
          onToggleLookFavorite={toggleLookFavorite}
        />
      )}

      <div className={tryOnOpen ? 'hidden' : undefined} aria-hidden={tryOnOpen || undefined}>
        {activeTab === 'home' && (
          <HomeScreen
            onNavigateTab={handleSelectTab}
            onOpenPieces={() => {
              setWardrobeView('pieces');
              setWardrobeViewToken((prev) => (prev ?? 0) + 1);
              setTryOnOpen(false);
              setActiveTab('wardrobe');
            }}
            onOpenSavedLooks={() => {
              setWardrobeView('looks');
              setWardrobeViewToken((prev) => (prev ?? 0) + 1);
              setTryOnOpen(false);
              setActiveTab('wardrobe');
            }}
            onStartMood={(mood) => {
              setSelectedMood(mood);
              setStylistSubMode('mood');
              setMoodAutoRunToken((prev) => (prev ?? 0) + 1);
              setActiveTab('stylist');
            }}
            onTryOnOutfit={(itemIds, outfitId) => handleSendToTryOn(itemIds, outfitId)}
          />
        )}

        {activeTab === 'wardrobe' && (
          <WardrobeScreen
            items={items}
            looks={looks}
            initialView={wardrobeView}
            viewSwitchToken={wardrobeViewToken}
            onAddItem={addItem}
            onUpdateItem={updateItem}
            onDeleteItem={deleteItem}
            onToggleFavorite={toggleItemFavorite}
            onToggleLookFavorite={toggleLookFavorite}
            onDeleteLook={deleteLook}
            onDetectFromPhoto={(dataUrl, opts) => detectClosetPiecesFromPhoto(dataUrl, lang, opts)}
            onDescribeFromText={(text) => describeClothingPiecesFromText(text, lang)}
          />
        )}

        {activeTab === 'stylist' && (
          <StylistScreen
            initialSubMode={stylistSubMode}
            initialMood={selectedMood}
            autoRunToken={moodAutoRunToken}
            onConsumeAutoRunToken={() => setMoodAutoRunToken(undefined)}
            items={items}
            preferences={
              profile?.preferences ?? {
                favoriteColors: ['Burgundy', 'Beige'],
                preferredStyles: ['classic'],
                preferredFit: 'balanced',
              }
            }
            styleMemory={styleMemory}
            onSaveOutfit={async (outfit) => {
              await saveOutfit(outfit);
            }}
            onRecordMemory={recordStyleMemory}
            onSendToTryOn={(itemIds) => handleSendToTryOn(itemIds)}
          />
        )}

        {activeTab === 'week' && (
          <WeekPlannerScreen
            items={items}
            outfits={outfits}
            looks={looks}
            weekSchedule={weekSchedule}
            weekStartDay={profile?.preferences.weekStartDay ?? 'sat'}
            onChangeWeekStartDay={handleChangeWeekStartDay}
            onSaveDaySchedule={saveDaySchedule}
            onClearWeek={clearWeekSchedule}
            onTryOnOutfit={(itemIds, outfitId) => handleSendToTryOn(itemIds, outfitId)}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileScreen
            onTryOnOutfit={(itemIds, outfitId) => handleSendToTryOn(itemIds, outfitId)}
            onSignOut={() => void signOut()}
            onReplayTour={onReplayTour}
          />
        )}
      </div>
    </AppShell>
  );
}

function AuthenticatedApp() {
  const { user, status, mode, authError, signInWithGoogle, signInDemo, signOut } = useAuth();
  const { t } = useLanguage();

  const [splashDone, setSplashDone] = useState(false);
  const [manualTourOpen, setManualTourOpen] = useState(false);
  const [tourSeenThisSession, setTourSeenThisSession] = useState(false);
  const [signedOutTourDismissed, setSignedOutTourDismissed] = useState(() => hasSeenSignedOutIntro());

  const handleSplashDone = useCallback(() => {
    setSplashDone(true);
  }, []);

  const handleCompleteTour = useCallback(() => {
    markSignedOutIntroSeen();
    setSignedOutTourDismissed(true);
    setTourSeenThisSession(true);
    setManualTourOpen(false);
  }, []);

  const handleReplayTour = useCallback(() => {
    setManualTourOpen(true);
  }, []);

  if (!splashDone) {
    return <SplashScreen onDone={handleSplashDone} />;
  }

  if (manualTourOpen) {
    return <FeatureGallery onComplete={handleCompleteTour} />;
  }

  if (status === 'loading') {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: 'var(--color-ivory)', color: 'var(--color-burgundy)' }}
      >
        <p className="font-editorial text-xl font-semibold">{t('common.loading')}</p>
      </div>
    );
  }

  if (status === 'signed-out') {
    if (!signedOutTourDismissed) {
      return <FeatureGallery onComplete={handleCompleteTour} />;
    }
    return (
      <WelcomeScreen
        mode={mode}
        authError={authError}
        onContinueGoogle={() => void signInWithGoogle()}
        onEnterDemo={() => void signInDemo()}
        onReplayTour={handleReplayTour}
      />
    );
  }

  if (status === 'unauthorized') {
    return <UnauthorizedScreen email={user?.email} onSignOut={() => void signOut()} />;
  }

  return (
    <WardrobeProvider>
      <MainAppContent
        onReplayTour={handleReplayTour}
        tourCompletedThisSession={tourSeenThisSession}
        onCompleteOnboardingTour={handleCompleteTour}
      />
    </WardrobeProvider>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </LanguageProvider>
  );
}
