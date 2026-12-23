import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS } from './core/Constants';
import type {
  AIDifficultyTier,
  AIPersonalityId,
  AbilityId,
  CosmeticItem,
  EconomyState,
  ElementId,
  GameMode,
  GameScreen,
  GameSettings,
  MatchHUDState,
  MatchResultStats,
  ProgressionState,
} from './core/types';
import { GameEngine } from './engine/GameEngine';
import { MainMenu } from './menus/MainMenu';
import { ElementsMenu } from './menus/ElementsMenu';
import { StoreMenu } from './menus/StoreMenu';
import { InventoryMenu } from './menus/InventoryMenu';
import { BattlePassMenu } from './menus/BattlePassMenu';
import { SettingsMenu } from './menus/SettingsMenu';
import { PauseModal } from './menus/PauseModal';
import { GameOverModal } from './menus/GameOverModal';
import { OnlineMenu } from './menus/OnlineMenu';
import { OnlineMatchResultsModal } from './menus/OnlineMatchResultsModal';
import { ControlGuideModal } from './UI/ControlGuideModal';
import { GameHUD } from './UI/GameHUD';
import { TouchControlsOverlay } from './UI/TouchControlsOverlay';
import { MobileControlEditor } from './UI/MobileControlEditor';
import { I18nProvider, detectInitialLanguage, useI18n, type LanguageCode } from './i18n/i18n';
import { detectPlatform, shouldShowTouchControls } from './platform/PlatformDetector';
import { OnlineClient, type OnlineSessionState } from './multiplayer/OnlineClient';
import {
  appendOnlineMatchHistory,
  loadOnlineMatchHistory,
  loadOnlineProfile,
  saveOnlineProfile,
} from './multiplayer/OnlineStore';
import type { LocalOnlineMatchHistoryEntry } from '../shared/multiplayerProtocol';
import { normalizeArenaId, type MultiplayerArenaId } from '../shared/ArenaConfigs';
import {
  advanceSimulatedChallengeProgress,
  applyMatchProgression,
  claimBattlePassReward,
  claimDailyChallenge,
  equipCosmeticItem,
  getBattlePassLevel,
  loadEconomyState,
  purchaseCosmeticItem,
  purchaseSimulatedCurrencyPackage,
  saveEconomyState,
  unequipCosmeticItem,
  unlockPremiumBattlePass,
} from './store/EconomyStore';
import {
  loadProgressionState,
  recordMatchProgression,
  saveProgressionState,
} from './store/ProgressionStore';

const SETTINGS_STORAGE_KEY = 'elemental_arena_settings_v1';
const ELEMENT_STORAGE_KEY = 'elemental_arena_element_v1';

function loadSavedSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function loadSavedElement(): ElementId {
  try {
    const raw = localStorage.getItem(ELEMENT_STORAGE_KEY) as ElementId | null;
    if (raw === 'fire' || raw === 'water' || raw === 'earth' || raw === 'air') return raw;
  } catch {
    // ignore
  }
  return 'fire';
}

function ExitedScreen({ onReturn }: { onReturn: () => void }) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#07090e]/94 ea-fade-in">
      <div className="max-w-md w-full bg-[#0d1119] border border-[#d99b43]/35 p-8 text-center flex flex-col gap-4">
        <h1 className="font-display text-2xl font-bold tracking-widest text-[#f3f0ea]">
          {t.menu.arenaClosedTitle}
        </h1>
        <p className="text-sm text-[#9aa4b4]">{t.menu.arenaClosedBody}</p>
        <button
          type="button"
          onClick={onReturn}
          className="mt-2 py-3 font-display text-sm font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer"
        >
          {t.menu.returnToMainMenu}
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('title');
  const [returnScreenFromSettings, setReturnScreenFromSettings] = useState<'title' | 'paused'>('title');
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [selectedElement, setSelectedElement] = useState<ElementId>(loadSavedElement);
  const [pendingMode, setPendingMode] = useState<GameMode>('duel');
  const [selectedPersonality, setSelectedPersonality] = useState<AIPersonalityId>('tactician');
  const [selectedDifficulty, setSelectedDifficulty] = useState<AIDifficultyTier>('fighter');
  const [progression, setProgression] = useState<ProgressionState>(loadProgressionState);
  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSavedSettings();
    return {
      ...loaded,
      language: loaded.language ?? detectInitialLanguage(),
    };
  });
  const [economy, setEconomy] = useState<EconomyState>(loadEconomyState);
  const [storeInitialTopUp, setStoreInitialTopUp] = useState(false);
  const [hudState, setHudState] = useState<MatchHUDState | null>(null);
  const [matchResult, setMatchResult] = useState<MatchResultStats | null>(null);
  const [muted, setMuted] = useState(false);

  const activeLanguage: LanguageCode = settings.language ?? detectInitialLanguage();

  useEffect(() => {
    document.documentElement.lang = activeLanguage;
    document.documentElement.classList.toggle('ea-reduced-motion', Boolean(settings.reducedMotion));
    document.documentElement.classList.toggle('ea-high-contrast', Boolean(settings.highContrastHud));
    document.documentElement.classList.toggle('ea-large-text', Boolean(settings.largerText));
  }, [activeLanguage, settings.reducedMotion, settings.highContrastHud, settings.largerText]);

  const onlineClientRef = useRef<OnlineClient | null>(null);
  if (!onlineClientRef.current) {
    onlineClientRef.current = new OnlineClient();
  }
  const [onlineState, setOnlineState] = useState<OnlineSessionState>(() =>
    onlineClientRef.current!.getState(),
  );
  const [onlineProfile, setOnlineProfile] = useState(() => loadOnlineProfile());
  const onlineDisplayName = onlineProfile.displayName;
  const onlineSchoolAffiliation = onlineProfile.schoolAffiliation;
  const [platformInfo, setPlatformInfo] = useState(() => detectPlatform());
  const [onlineHistory, setOnlineHistory] = useState<LocalOnlineMatchHistoryEntry[]>(
    loadOnlineMatchHistory,
  );
  const onlineResultTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setPlatformInfo(detectPlatform());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const economyRef = useRef(economy);
  economyRef.current = economy;
  const progressionRef = useRef(progression);
  progressionRef.current = progression;

  const commitEconomy = useCallback((next: EconomyState) => {
    economyRef.current = next;
    setEconomy(next);
    saveEconomyState(next);
    engineRef.current?.applyCosmeticLoadout(next.equipped);
  }, []);

  // Sync game state machine to document.body.dataset.state & showcase camera mode
  useEffect(() => {
    const mapped =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused' || (screen === 'settings' && returnScreenFromSettings === 'paused')
          ? 'paused'
          : screen === 'gameover' || screen === 'online_results'
            ? 'gameover'
            : 'title';
    document.body.dataset.state = mapped;

    if (screen === 'elements' || screen === 'store' || screen === 'inventory') {
      engineRef.current?.setMenuMode('showcase');
    } else if (
      screen === 'title' ||
      screen === 'battle_pass' ||
      screen === 'settings' ||
      screen === 'control_guide' ||
      screen === 'online'
    ) {
      engineRef.current?.setMenuMode('title');
    }
  }, [screen, returnScreenFromSettings]);

  const startGameplay = useCallback(
    (
      el: ElementId,
      mode: GameMode,
      personality: AIPersonalityId = selectedPersonality,
      difficulty: AIDifficultyTier = selectedDifficulty,
      skipIntro = false,
    ) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setMatchResult(null);
      setPendingMode(mode);
      setScreen('playing');
      engineRef.current?.applyCosmeticLoadout(economyRef.current.equipped);
      engineRef.current?.startMatch(el, mode, personality, difficulty, skipIntro);
    },
    [selectedPersonality, selectedDifficulty],
  );

  // Mount WebGLRenderer & Three.js GameEngine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudUpdate: (hud) => {
        setHudState(hud);
      },
      onPauseRequest: () => {
        if (screenRef.current === 'playing') {
          engine.setPaused(true);
          setScreen('paused');
        }
      },
      onMatchEnd: (result) => {
        const { nextState, xpEarned } = applyMatchProgression(economyRef.current, result);
        economyRef.current = nextState;
        setEconomy(nextState);
        saveEconomyState(nextState);

        const progOut = recordMatchProgression(progressionRef.current, result);
        progressionRef.current = progOut.nextState;
        setProgression(progOut.nextState);
        saveProgressionState(progOut.nextState);

        setMatchResult({
          ...result,
          xpEarned,
          newlyUnlockedTier: progOut.newlyUnlockedTier,
        });
        setScreen('gameover');
      },
    });

    engine.applySettings(settings);
    engine.applyCosmeticLoadout(economyRef.current.equipped);
    engine.previewPlayerElement(selectedElement);
    engineRef.current = engine;

    // Support ?autostart=1 (& optional ?element=fire|water|earth|air) for instant arena entry
    const params = new URLSearchParams(window.location.search);
    const paramEl = params.get('element');
    const autostartEl: ElementId =
      paramEl === 'fire' || paramEl === 'water' || paramEl === 'earth' || paramEl === 'air'
        ? paramEl
        : selectedElement;
    const paramModeRaw = params.get('mode');
    const paramMode: GameMode =
      paramModeRaw === 'training' ||
      paramModeRaw === 'survival' ||
      paramModeRaw === 'challenge' ||
      paramModeRaw === 'elemental_trial' ||
      paramModeRaw === 'endurance'
        ? paramModeRaw
        : 'duel';
    if (params.get('autostart') === '1') {
      setSelectedElement(autostartEl);
      setPendingMode(paramMode);
      setScreen('playing');
      engine.startMatch(autostartEl, paramMode, selectedPersonality, selectedDifficulty, true);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to OnlineClient session state & server lifecycle events (match_start / match_result)
  useEffect(() => {
    const client = onlineClientRef.current;
    if (!client) return;

    const unsubState = client.subscribeState((next) => {
      setOnlineState(next);
    });

    const unsubMsgs = client.subscribeMessages((msg) => {
      if (msg.type === 'match_start') {
        if (onlineResultTimerRef.current !== null) {
          window.clearTimeout(onlineResultTimerRef.current);
          onlineResultTimerRef.current = null;
        }
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        setMatchResult(null);
        setPendingMode('online');
        setScreen('playing');
        engineRef.current?.applyCosmeticLoadout(economyRef.current.equipped);
        engineRef.current?.startOnlineMatch(msg, client);
      } else if (msg.type === 'match_result') {
        if (!client.getState().activeMatch || (screenRef.current !== 'playing' && screenRef.current !== 'paused')) {
          return;
        }
        const myId = client.getState().playerId;
        const localPlayer = msg.result.players.find((p) => p.playerId === myId);
        const oppPlayer = msg.result.players.find((p) => p.playerId !== myId);
        if (localPlayer && oppPlayer) {
          const nextHist = appendOnlineMatchHistory({
            matchId: msg.result.matchId,
            playedAt: new Date().toISOString(),
            arenaId: msg.result.arenaId,
            localPlayerName: localPlayer.displayName,
            opponentName: oppPlayer.displayName,
            localElement: localPlayer.element,
            opponentElement: oppPlayer.element,
            won: msg.result.winnerId === myId,
            reason: msg.result.reason,
            damageDealt: localPlayer.damageDealt,
            damageTaken: localPlayer.damageTaken,
            durationSeconds: msg.result.durationSeconds,
          });
          setOnlineHistory(nextHist);
        }
        if (onlineResultTimerRef.current !== null) {
          window.clearTimeout(onlineResultTimerRef.current);
        }
        onlineResultTimerRef.current = window.setTimeout(() => {
          onlineResultTimerRef.current = null;
          setScreen('online_results');
        }, 900);
      }
    });

    return () => {
      if (onlineResultTimerRef.current !== null) {
        window.clearTimeout(onlineResultTimerRef.current);
        onlineResultTimerRef.current = null;
      }
      unsubMsgs();
      unsubState();
      client.disconnect();
    };
  }, []);

  // Keyboard shortcuts for Title/ControlGuide start (Enter/Space) and global Mute (M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        const nextMuted = !muted;
        setMuted(nextMuted);
        engineRef.current?.audio.setMuted(nextMuted);
        return;
      }

      if ((e.code === 'Enter' || e.code === 'Space') && screen === 'title') {
        e.preventDefault();
        engineRef.current?.audio.playMenuClick();
        setPendingMode('duel');
        setScreen('control_guide');
      } else if ((e.code === 'Enter' || e.code === 'Space') && screen === 'control_guide') {
        e.preventDefault();
        engineRef.current?.audio.playMenuClick();
        startGameplay(selectedElement, pendingMode);
      } else if ((e.code === 'Enter' || e.code === 'Space') && screen === 'playing' && hudState?.introActive) {
        e.preventDefault();
        engineRef.current?.skipIntro();
      } else if ((e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyP') && screen === 'paused') {
        e.preventDefault();
        engineRef.current?.setPaused(false);
        setScreen('playing');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, muted, selectedElement, pendingMode, startGameplay, hudState?.introActive]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const connectOnlineClient = useCallback(
    (nameOverride?: string, elementOverride?: ElementId, schoolOverride?: string) => {
      const client = onlineClientRef.current;
      if (!client) return;
      client.connect({
        accountId: onlineProfile.accountId,
        displayName: nameOverride ?? onlineDisplayName,
        element: elementOverride ?? selectedElement,
        level: getBattlePassLevel(economyRef.current.battlePassXp),
        characterSkinId: economyRef.current.equipped.characterSkinId,
        auraId: economyRef.current.equipped.auraId,
        abilitySkinId: economyRef.current.equipped.abilitySkinId,
        schoolAffiliation: (schoolOverride ?? onlineSchoolAffiliation) || null,
        platform:
          platformInfo.platform === 'desktop' ||
          platformInfo.platform === 'android' ||
          platformInfo.platform === 'ios'
            ? platformInfo.platform
            : 'android',
      });
    },
    [onlineProfile.accountId, onlineDisplayName, onlineSchoolAffiliation, selectedElement, platformInfo.platform],
  );

  const handleSaveOnlineDisplayName = useCallback(
    (rawName: string) => {
      const trimmed = rawName.trim().slice(0, 18);
      if (trimmed.length >= 2) {
        const next = { ...onlineProfile, displayName: trimmed };
        setOnlineProfile(next);
        saveOnlineProfile(next);
      }
      // Always forward to server so server-side validation returns clear error if invalid
      onlineClientRef.current?.updateProfile({ displayName: rawName });
    },
    [onlineProfile],
  );

  const handleSaveSchoolAffiliation = useCallback(
    (rawSchool: string) => {
      const trimmed = rawSchool.trim().slice(0, 24);
      const next = { ...onlineProfile, schoolAffiliation: trimmed };
      setOnlineProfile(next);
      saveOnlineProfile(next);
      onlineClientRef.current?.updateProfile({ schoolAffiliation: trimmed || null });
    },
    [onlineProfile],
  );

  const showTouchHud = shouldShowTouchControls(settings.touchControls?.mode, platformInfo);

  const handleSelectElement = useCallback((el: ElementId) => {
    engineRef.current?.audio.playMenuClick();
    setSelectedElement(el);
    engineRef.current?.previewPlayerElement(el);
    onlineClientRef.current?.updateProfile({ element: el });
    try {
      localStorage.setItem(ELEMENT_STORAGE_KEY, el);
    } catch {
      // ignore
    }
  }, []);

  const handlePreviewAbility = useCallback((el: ElementId, abilityId: AbilityId) => {
    engineRef.current?.audio.playMenuClick();
    setSelectedElement(el);
    engineRef.current?.previewShowcaseAbility(el, abilityId);
  }, []);

  const handlePreviewCosmetic = useCallback((item: CosmeticItem) => {
    engineRef.current?.audio.playMenuClick();
    if (item.element !== 'all') {
      setSelectedElement(item.element);
      engineRef.current?.previewPlayerElement(item.element);
    }
    engineRef.current?.previewCosmeticItem(item.appearance, item.category);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.audio.setMuted(next);
      return next;
    });
  }, []);

  const handleLanguageChange = useCallback(
    (lang: LanguageCode) => {
      handleSettingsChange({ ...settings, language: lang });
    },
    [settings, handleSettingsChange],
  );

  return (
    <I18nProvider language={activeLanguage} onChangeLanguage={handleLanguageChange}>
    <main className="relative w-screen h-screen overflow-hidden bg-[#090b0f]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {screen === 'title' && (
        <MainMenu
          selectedElement={selectedElement}
          economy={economy}
          onPlay={() => {
            engineRef.current?.audio.playMenuClick();
            setPendingMode('duel');
            setScreen('control_guide');
          }}
          onOnline={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.clearServerError();
            setScreen('online');
            connectOnlineClient();
          }}
          onTraining={() => {
            engineRef.current?.audio.playMenuClick();
            setPendingMode('training');
            setScreen('control_guide');
          }}
          onElements={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen('elements');
          }}
          onStore={() => {
            engineRef.current?.audio.playMenuClick();
            setStoreInitialTopUp(false);
            setScreen('store');
          }}
          onInventory={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen('inventory');
          }}
          onBattlePass={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen('battle_pass');
          }}
          onOpenTopUp={() => {
            engineRef.current?.audio.playMenuClick();
            setStoreInitialTopUp(true);
            setScreen('store');
          }}
          onSettings={() => {
            engineRef.current?.audio.playMenuClick();
            setReturnScreenFromSettings('title');
            setScreen('settings');
          }}
          onExit={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen('exited');
          }}
        />
      )}

      {screen === 'elements' && (
        <ElementsMenu
          selectedElement={selectedElement}
          onSelectElement={handleSelectElement}
          onPreviewAbility={handlePreviewAbility}
          onBack={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen('title');
          }}
          onConfirmPlay={() => {
            engineRef.current?.audio.playMenuClick();
            setPendingMode('duel');
            setScreen('control_guide');
          }}
        />
      )}

      {screen === 'store' && (
        <StoreMenu
          economy={economy}
          initialShowTopUp={storeInitialTopUp}
          onPurchaseItem={(itemId) => {
            engineRef.current?.audio.playMenuClick();
            const res = purchaseCosmeticItem(economyRef.current, itemId);
            if (res.ok) commitEconomy(res.nextState);
            return { ok: res.ok, error: res.error };
          }}
          onEquipItem={(itemId) => {
            engineRef.current?.audio.playMenuClick();
            commitEconomy(equipCosmeticItem(economyRef.current, itemId));
          }}
          onPreviewItem={handlePreviewCosmetic}
          onPurchaseCurrency={(pkgId) => {
            engineRef.current?.audio.playMenuClick();
            commitEconomy(purchaseSimulatedCurrencyPackage(economyRef.current, pkgId));
          }}
          onBack={() => {
            engineRef.current?.audio.playMenuClick();
            engineRef.current?.previewCosmeticItem();
            setStoreInitialTopUp(false);
            setScreen('title');
          }}
        />
      )}

      {screen === 'inventory' && (
        <InventoryMenu
          economy={economy}
          onEquipItem={(itemId) => {
            engineRef.current?.audio.playMenuClick();
            commitEconomy(equipCosmeticItem(economyRef.current, itemId));
          }}
          onUnequipItem={(itemId) => {
            engineRef.current?.audio.playMenuClick();
            commitEconomy(unequipCosmeticItem(economyRef.current, itemId));
          }}
          onPreviewItem={handlePreviewCosmetic}
          onOpenStore={() => {
            engineRef.current?.audio.playMenuClick();
            engineRef.current?.previewCosmeticItem();
            setStoreInitialTopUp(false);
            setScreen('store');
          }}
          onBack={() => {
            engineRef.current?.audio.playMenuClick();
            engineRef.current?.previewCosmeticItem();
            setScreen('title');
          }}
        />
      )}

      {screen === 'battle_pass' && (
        <BattlePassMenu
          economy={economy}
          onUnlockPremium={() => {
            engineRef.current?.audio.playMenuClick();
            const res = unlockPremiumBattlePass(economyRef.current);
            if (res.ok) commitEconomy(res.nextState);
            return { ok: res.ok, error: res.error };
          }}
          onClaimReward={(level, track) => {
            engineRef.current?.audio.playMenuClick();
            const res = claimBattlePassReward(economyRef.current, level, track);
            if (res.ok) commitEconomy(res.nextState);
            return { ok: res.ok, error: res.error };
          }}
          onClaimChallenge={(challengeId) => {
            engineRef.current?.audio.playMenuClick();
            const res = claimDailyChallenge(economyRef.current, challengeId);
            if (res.ok) commitEconomy(res.nextState);
            return { ok: res.ok };
          }}
          onSimulateChallenge={(challengeId) => {
            engineRef.current?.audio.playMenuClick();
            commitEconomy(advanceSimulatedChallengeProgress(economyRef.current, challengeId));
          }}
          onOpenTopUp={() => {
            engineRef.current?.audio.playMenuClick();
            setStoreInitialTopUp(true);
            setScreen('store');
          }}
          onBack={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen('title');
          }}
        />
      )}

      {screen === 'online' && (
        <OnlineMenu
          onlineState={onlineState}
          displayName={onlineDisplayName}
          schoolAffiliation={onlineSchoolAffiliation}
          selectedElement={selectedElement}
          playerLevel={getBattlePassLevel(economy.battlePassXp)}
          matchHistory={onlineHistory}
          onRetryConnect={() => {
            engineRef.current?.audio.playMenuClick();
            connectOnlineClient();
          }}
          onSaveDisplayName={(name) => {
            engineRef.current?.audio.playMenuClick();
            handleSaveOnlineDisplayName(name);
          }}
          onSaveSchoolAffiliation={(school) => {
            engineRef.current?.audio.playMenuClick();
            handleSaveSchoolAffiliation(school);
          }}
          onSelectElement={handleSelectElement}
          onJoinQueue={(queueMode, arenaId) => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.joinQueue(queueMode, arenaId);
          }}
          onLeaveQueue={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.leaveQueue();
          }}
          onCreateRoom={(arenaId: MultiplayerArenaId, durationSeconds: number) => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.createPrivateRoom({ arenaId, durationSeconds });
          }}
          onJoinRoom={(roomCode: string) => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.joinPrivateRoom(roomCode);
          }}
          onUpdateRoomConfig={(arenaId: MultiplayerArenaId, durationSeconds: number) => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.updateRoomConfig({ arenaId, durationSeconds });
          }}
          onSetRoomReady={(ready: boolean) => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.setRoomReady(ready);
          }}
          onStartRoomMatch={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.startPrivateMatch();
          }}
          onLeaveRoom={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.leavePrivateRoom();
          }}
          onRequestLeaderboard={(schoolTag) => {
            onlineClientRef.current?.requestLeaderboard(schoolTag);
          }}
          onRequestCommunityState={() => {
            onlineClientRef.current?.requestCommunityState();
          }}
          onCreateAnnouncement={(args) => {
            onlineClientRef.current?.createAnnouncement(args);
          }}
          onCreateTournament={(args) => {
            onlineClientRef.current?.createTournament(args);
          }}
          onJoinTournament={(tournamentId) => {
            onlineClientRef.current?.joinTournament(tournamentId);
          }}
          onStartTournament={(tournamentId) => {
            onlineClientRef.current?.startTournament(tournamentId);
          }}
          onAddFriend={(accountId) => {
            onlineClientRef.current?.addFriend(accountId);
          }}
          onBlockPlayer={(accountId) => {
            onlineClientRef.current?.blockPlayer(accountId);
          }}
          onReportPlayer={(args) => {
            onlineClientRef.current?.reportPlayer(args);
          }}
          onBackToMainMenu={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.leaveQueue();
            onlineClientRef.current?.leavePrivateRoom();
            setScreen('title');
          }}
        />
      )}

      {screen === 'control_guide' && (
        <ControlGuideModal
          element={selectedElement}
          mode={pendingMode}
          personality={selectedPersonality}
          difficulty={selectedDifficulty}
          progression={progression}
          selectedArenaId={normalizeArenaId(settings.selectedArenaId)}
          onChangeArena={(arenaId) => {
            engineRef.current?.audio.playMenuClick();
            handleSettingsChange({ ...settings, selectedArenaId: arenaId });
            engineRef.current?.setArena(arenaId);
          }}
          onChangeMode={setPendingMode}
          onChangePersonality={setSelectedPersonality}
          onChangeDifficulty={setSelectedDifficulty}
          onEnterArena={() => {
            engineRef.current?.audio.playMenuClick();
            startGameplay(selectedElement, pendingMode, selectedPersonality, selectedDifficulty);
          }}
          onBack={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen('title');
          }}
        />
      )}

      {screen === 'settings' && !mobileEditorOpen && (
        <SettingsMenu
          settings={settings}
          onChange={handleSettingsChange}
          onOpenMobileEditor={() => setMobileEditorOpen(true)}
          onBack={() => {
            engineRef.current?.audio.playMenuClick();
            setScreen(returnScreenFromSettings);
          }}
        />
      )}

      {mobileEditorOpen && (
        <MobileControlEditor
          element={selectedElement}
          initialSettings={settings.touchControls ?? DEFAULT_SETTINGS.touchControls!}
          onCancel={() => setMobileEditorOpen(false)}
          onSave={(nextTouch) => {
            handleSettingsChange({ ...settings, touchControls: nextTouch });
            setMobileEditorOpen(false);
          }}
        />
      )}

      {(screen === 'playing' || screen === 'paused') && hudState && (
        <GameHUD
          hud={hudState}
          muted={muted}
          hideBottomDockForTouch={showTouchHud}
          hudScale={settings.hudScale ?? 1.0}
          highContrast={Boolean(settings.highContrastHud)}
          onToggleMute={handleToggleMute}
          onPause={() => {
            engineRef.current?.setPaused(true);
            setScreen('paused');
          }}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
          onSkipIntro={() => engineRef.current?.skipIntro()}
          onChangeDummyMode={(dm) => engineRef.current?.setTrainingDummyMode(dm)}
          onResetTraining={() => engineRef.current?.resetTrainingArena()}
        />
      )}

      {screen === 'playing' && hudState && showTouchHud && !mobileEditorOpen && engineRef.current && (
        <TouchControlsOverlay
          touch={engineRef.current.input.touch}
          element={hudState.player.element}
          abilities={hudState.player.abilities}
          player={hudState.player}
          settings={settings.touchControls ?? DEFAULT_SETTINGS.touchControls!}
          disabled={Boolean(hudState.introActive)}
          highContrast={Boolean(settings.highContrastHud)}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          isOnline={pendingMode === 'online'}
          onResume={() => {
            engineRef.current?.audio.playMenuClick();
            engineRef.current?.setPaused(false);
            setScreen('playing');
          }}
          onRestart={() => {
            engineRef.current?.audio.playMenuClick();
            startGameplay(selectedElement, pendingMode);
          }}
          onOpenSettings={() => {
            engineRef.current?.audio.playMenuClick();
            setReturnScreenFromSettings('paused');
            setScreen('settings');
          }}
          onMainMenu={() => {
            engineRef.current?.audio.playMenuClick();
            if (pendingMode === 'online') {
              onlineClientRef.current?.leaveActiveMatch();
              engineRef.current?.returnToTitle();
              setPendingMode('duel');
              setScreen('online');
            } else {
              engineRef.current?.returnToTitle();
              setScreen('title');
            }
          }}
        />
      )}

      {screen === 'gameover' && matchResult && (
        <GameOverModal
          stats={matchResult}
          onPlayAgain={() => {
            engineRef.current?.audio.playMenuClick();
            startGameplay(selectedElement, pendingMode);
          }}
          onMainMenu={() => {
            engineRef.current?.audio.playMenuClick();
            engineRef.current?.returnToTitle();
            setScreen('title');
          }}
        />
      )}

      {screen === 'online_results' && onlineState.matchResult && onlineState.playerId && (
        <OnlineMatchResultsModal
          result={onlineState.matchResult}
          localPlayerId={onlineState.playerId}
          rematchVotes={onlineState.rematchVotes}
          onVoteRematch={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.voteRematch();
          }}
          onReturnToOnline={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.clearMatchState();
            engineRef.current?.returnToTitle();
            setPendingMode('duel');
            setScreen('online');
          }}
          onMainMenu={() => {
            engineRef.current?.audio.playMenuClick();
            onlineClientRef.current?.clearMatchState();
            engineRef.current?.returnToTitle();
            setPendingMode('duel');
            setScreen('title');
          }}
          onReportOpponent={(args) => {
            onlineClientRef.current?.reportPlayer(args);
          }}
          onBlockOpponent={(accountId) => {
            onlineClientRef.current?.blockPlayer(accountId);
          }}
        />
      )}

      {screen === 'exited' && <ExitedScreen onReturn={() => setScreen('title')} />}
    </main>
    </I18nProvider>
  );
}
