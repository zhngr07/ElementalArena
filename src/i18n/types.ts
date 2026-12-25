import type {
  AIDifficultyTier,
  AIPersonalityId,
  AbilityId,
  CosmeticCategory,
  ElementId,
  GameMode,
  RarityTier,
} from '../core/types.ts';
import type { MultiplayerArenaId } from '../../shared/ArenaConfigs.ts';

export type LanguageCode = 'ru' | 'en';

export interface LocalizedPair {
  title: string;
  description: string;
}

export interface TranslationDictionary {
  langName: string;
  common: {
    back: string;
    backToMenu: string;
    mainMenu: string;
    done: string;
    applyClose: string;
    cancel: string;
    save: string;
    set: string;
    reset: string;
    resetDefaults: string;
    on: string;
    off: string;
    active: string;
    select: string;
    locked: string;
    unlocked: string;
    equipped: string;
    equip: string;
    unequip: string;
    owned: string;
    buy: string;
    preview: string;
    close: string;
    loading: string;
    connected: string;
    connecting: string;
    disconnected: string;
    unstable: string;
    reconnecting: string;
    you: string;
    yes: string;
    no: string;
    all: string;
    none: string;
    recommended: string;
    useRecommended: string;
    levelShort: string;
    secondsShort: string;
    energyShort: string;
    cooldownShort: string;
  };
  menu: {
    activeStance: string;
    passShort: string;
    elementsBalance: string;
    addElm: string;
    getElm: string;
    play: string;
    playSub: string;
    online: string;
    onlineSub: string;
    training: string;
    trainingSub: string;
    elements: string;
    store: string;
    inventory: string;
    battlePass: string;
    settings: string;
    settingsSub: string;
    hub: string;
    ranked: string;
    tournaments: string;
    bossMode: string;
    clans: string;
    season: string;
    profile: string;
    leaderboards: string;
    exit: string;
    controlHintDesktop: string;
    controlHintTouch: string;
    arenaClosedTitle: string;
    arenaClosedBody: string;
    returnToMainMenu: string;
  };
  elements: Record<
    ElementId,
    {
      name: string;
      title: string;
      discipline: string;
      summary: string;
    }
  >;
  elementRoles: Record<AbilityId, { name: string; role: string; description: string }>;
  elementsScreen: {
    title: string;
    subtitle: string;
    combosTitle: string;
    stats: {
      offense: string;
      defense: string;
      mobility: string;
      control: string;
    };
    enterArenaWith: string;
    previewAbility: string;
  };
  arenas: Record<MultiplayerArenaId, { name: string; subtitle: string; biomeTag: string }>;
  modes: Record<
    GameMode,
    { label: string; shortTag: string; description: string; objective: string | null }
  >;
  personalities: Record<
    AIPersonalityId,
    { name: string; title: string; description: string }
  >;
  tiers: Record<
    AIDifficultyTier,
    { label: string; subtitle: string; unlockHint: string }
  >;
  briefing: {
    headingPrefix: string;
    disciplineLabel: string;
    stepMode: string;
    stepArena: string;
    stepPersonality: string;
    stepTier: string;
    controlsFooter: string;
    enterArena: string;
    ctrlMove: string;
    ctrlAttack: string;
    ctrlBlock: string;
    ctrlDodge: string;
    ctrlAbilities: string;
    ctrlJumpPause: string;
  };
  settings: {
    title: string;
    tabs: {
      general: string;
      graphics: string;
      audio: string;
      controls: string;
      mobile: string;
      language: string;
      accessibility: string;
    };
    general: {
      deviceDetected: string;
      recommendedPreset: string;
      adaptiveResolution: string;
      adaptiveResolutionHint: string;
      hudScale: string;
      damageNumbers: string;
      screenEffects: string;
      aiDebugMode: string;
    };
    graphics: {
      qualityLabel: string;
      low: string;
      lowDesc: string;
      medium: string;
      mediumDesc: string;
      high: string;
      highDesc: string;
      ultra: string;
      ultraDesc: string;
      vfxQuality: string;
      vfxStandard: string;
      vfxHigh: string;
      vfxUltra: string;
      resolutionScale: string;
      res75: string;
      res100: string;
      res125: string;
      res150: string;
      particleDensity: string;
      cameraShake: string;
    };
    audio: {
      masterVolume: string;
      sfxVolume: string;
      musicVolume: string;
      envVolume: string;
      uiVolume: string;
      haptics: string;
      hapticsDesc: string;
      quickMute: string;
      muted: string;
      unmuted: string;
    };
    controls: {
      mouseSensitivity: string;
      invertCameraX: string;
      invertCameraY: string;
      gamepadDetected: string;
      gamepadNotDetected: string;
      keybindingsTitle: string;
      keybindingsHint: string;
      pressKeyPrompt: string;
      conflictWarning: string;
      resetBindings: string;
      actions: {
        forward: string;
        backward: string;
        left: string;
        right: string;
        jump: string;
        dodge: string;
        sprint: string;
        block: string;
        heavyAttack: string;
        abilityQ: string;
        abilityE: string;
        abilityR: string;
        abilityF: string;
        trap: string;
        decoy: string;
        awakening: string;
        ultimate: string;
        pause: string;
      };
    };
    mobile: {
      modeLabel: string;
      modeAuto: string;
      modeAlways: string;
      modeOff: string;
      buttonSize: string;
      buttonOpacity: string;
      cameraSens: string;
      openEditor: string;
      resetLayout: string;
      visibleButtons: string;
      editorTitle: string;
      editorHint: string;
      editorSave: string;
      editorReset: string;
      editorCancel: string;
      safeAreaNote: string;
    };
    language: {
      heading: string;
      subtitle: string;
      ruLabel: string;
      ruDesc: string;
      enLabel: string;
      enDesc: string;
      instantNote: string;
    };
    accessibility: {
      reducedMotion: string;
      reducedMotionHint: string;
      highContrastHud: string;
      highContrastHudHint: string;
      largerText: string;
      largerTextHint: string;
      screenFlashes: string;
      screenFlashesHint: string;
    };
  };
  touch: {
    jump: string;
    dash: string;
    block: string;
    heavy: string;
    attack: string;
    trap: string;
    decoy: string;
    awakening: string;
    ultimate: string;
    joystick: string;
    lookArea: string;
  };
  hud: {
    practiceArena: string;
    trainingTitle: string;
    onlineDuel: string;
    roundShort: string;
    pause: string;
    mute: string;
    unmute: string;
    stunned: string;
    slowed: string;
    imprisoned: string;
    shielded: string;
    blocking: string;
    counterReady: string;
    comboChain: string;
    clickToLock: string;
    controlsLine: string;
    trainingPanel: string;
    trainingPanelShort: string;
    tabDummy: string;
    tabTutorials: string;
    tabAbilities: string;
    dummyStationary: string;
    dummyMoving: string;
    dummyDefensive: string;
    dummySparring: string;
    liveDps: string;
    lastHit: string;
    ping: string;
    jitter: string;
    opponentReconnecting: string;
    skipIntro: string;
    dodge: string;
    perfectBlock: string;
    perfectDodge: string;
    counter: string;
    blocked: string;
    castBanner: string;
    states: Record<string, string>;
    aiDebugTitle: string;
    aiPersonality: string;
    aiTier: string;
    aiIntent: string;
    aiDistance: string;
    aiPattern: string;
  };
  training: {
    tabs: {
      movement: string;
      combat: string;
      abilities: string;
      combos: string;
    };
    summaries: {
      movement: string;
      combat: string;
      abilities: string;
      combos: string;
    };
    steps: Record<string, { title: string; description: string }>;
  };
  pause: {
    title: string;
    onlineTitle: string;
    resume: string;
    restart: string;
    settings: string;
    leaveOnline: string;
    returnMenu: string;
  };
  gameOver: {
    victory: string;
    defeat: string;
    draw: string;
    newTierUnlocked: string;
    duration: string;
    damageDealt: string;
    damageTaken: string;
    maxCombo: string;
    perfectGuardDodge: string;
    countersCombos: string;
    battlePassXp: string;
    propsBroken: string;
    roundsCleared: string;
    playAgain: string;
    reasons: {
      challenge_complete: string;
      challenge_failed: string;
      trial_complete: string;
      ko_win: string;
      ko_loss: string;
      timeout: string;
      forfeit: string;
      disconnect_timeout: string;
    };
  };
  online: {
    title: string;
    subtitle: string;
    identity: string;
    displayName: string;
    schoolTag: string;
    schoolPlaceholder: string;
    elementalAffinity: string;
    tabs: {
      queue: string;
      private: string;
      rankings: string;
      community: string;
      profile: string;
      history: string;
    };
    matchmakingTitle: string;
    matchmakingSubtitle: string;
    casual: string;
    rankedMmr: string;
    preferredArena: string;
    findCasual: string;
    findRanked: string;
    cancelQueue: string;
    searchingOpponent: string;
    playersInQueue: string;
    privateRoomTitle: string;
    createRoom: string;
    joinRoomPlaceholder: string;
    joinRoom: string;
    roomCode: string;
    leaveRoom: string;
    ready: string;
    notReady: string;
    startMatch: string;
    waitingHost: string;
    waitingPlayers: string;
    retryConnect: string;
    noHistory: string;
    noRankings: string;
    connectForRankings: string;
    rankClaimHint: string;
    globalBoard: string;
    schoolBoardSuffix: string;
    colRank: string;
    colDuelist: string;
    colTier: string;
    colMmr: string;
    colWL: string;
    colWinPct: string;
    communityTitleSuffix: string;
    communityNote: string;
    syncCommunity: string;
    tournaments: string;
    tournamentNamePlaceholder: string;
    players4: string;
    players8: string;
    create: string;
    noTournaments: string;
    joinBracket: string;
    startTournament: string;
    champion: string;
    announcements: string;
    announcementTitlePlaceholder: string;
    announcementBodyPlaceholder: string;
    post: string;
    noAnnouncements: string;
    catCommunity: string;
    catTournament: string;
    catUpdate: string;
    catMaintenance: string;
    friends: string;
    friendIdPlaceholder: string;
    add: string;
    reportBlock: string;
    accountId: string;
    briefReason: string;
    submitReport: string;
    block: string;
    blockedCount: string;
    reasonHarassment: string;
    reasonCheating: string;
    reasonGriefing: string;
    reasonName: string;
    reasonOther: string;
    profileServerSynced: string;
    profileOfflinePreview: string;
    peakMmr: string;
    rankProgress: string;
    accountLevel: string;
    noPayToWin: string;
    elementStats: string;
    achievements: string;
    matchesCount: string;
    dmgDealtShort: string;
    results: {
      hpRemaining: string;
      damageDealt: string;
      damageReceived: string;
      hitsLanded: string;
      blocksPerfect: string;
      dodgesPerfect: string;
      abilitiesCast: string;
      maxCombo: string;
      rematch: string;
      rematchVoted: string;
      onlineLobby: string;
      safetyToolsFor: string;
      reportSubmitted: string;
      playerBlocked: string;
      achievementUnlocked: string;
      winner: string;
      loser: string;
      queueRanked: string;
      queuePrivate: string;
      queueCasual: string;
    };
  };
  store: {
    storeTitle: string;
    storeSubtitle: string;
    inventoryTitle: string;
    inventorySubtitle: string;
    visitStore: string;
    elementFilter: string;
    raritySortHigh: string;
    raritySortLow: string;
    emptyInventory: string;
    confirmPurchase: string;
    insufficientElm: string;
    topUpTitle: string;
    topUpSubtitle: string;
    simulatedNotice: string;
    battlePassTitle: string;
    battlePassSubtitle: string;
    freeTrack: string;
    premiumTrack: string;
    unlockPremium: string;
    premiumUnlocked: string;
    claim: string;
    claimed: string;
    dailyChallenges: string;
    simulateProgress: string;
    categories: Record<CosmeticCategory, string>;
    rarities: Record<RarityTier, string>;
  };
  achievements: Record<string, LocalizedPair>;
  rankTiers: Record<string, string>;
  platformNames: Record<string, string>;
}
