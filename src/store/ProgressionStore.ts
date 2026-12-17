import type { AIDifficultyTier, AIPersonalityId, MatchResultStats, ProgressionState } from '../core/types';

const PROGRESSION_STORAGE_KEY = 'elemental_arena_progression_v1';

export const TIER_ORDER: AIDifficultyTier[] = [
  'beginner',
  'fighter',
  'elite',
  'champion',
  'elemental_master',
];

export const TIER_METADATA: Record<
  AIDifficultyTier,
  {
    id: AIDifficultyTier;
    label: string;
    subtitle: string;
    unlockHint: string;
  }
> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    subtitle: 'Measured pace · forgiving openings',
    unlockHint: 'Unlocked by default',
  },
  fighter: {
    id: 'fighter',
    label: 'Fighter',
    subtitle: 'Balanced combos · active guard & dodge',
    unlockHint: 'Unlocked by default',
  },
  elite: {
    id: 'elite',
    label: 'Elite',
    subtitle: 'Tactical spacing · counters & ability chains',
    unlockHint: 'Defeat Fighter tier or complete a Duel',
  },
  champion: {
    id: 'champion',
    label: 'Champion',
    subtitle: 'High awareness · punishes habits & feints',
    unlockHint: 'Defeat Elite tier',
  },
  elemental_master: {
    id: 'elemental_master',
    label: 'Elemental Master',
    subtitle: 'Grandmaster adaptive AI · full synergy & counters',
    unlockHint: 'Defeat Champion tier',
  },
};

export function createInitialProgressionState(): ProgressionState {
  return {
    unlockedTiers: ['beginner', 'fighter'],
    winsByTier: {
      beginner: 0,
      fighter: 0,
      elite: 0,
      champion: 0,
      elemental_master: 0,
    },
    winsByPersonality: {
      aggressor: 0,
      defender: 0,
      tactician: 0,
      trickster: 0,
      master: 0,
    },
    bestSurvivalStreak: 0,
    challengesCompleted: 0,
    trialsCompleted: 0,
    bestEnduranceWave: 0,
  };
}

export function loadProgressionState(): ProgressionState {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return createInitialProgressionState();
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    const defaults = createInitialProgressionState();
    const unlockedSet = new Set<AIDifficultyTier>(defaults.unlockedTiers);
    if (Array.isArray(parsed.unlockedTiers)) {
      for (const t of parsed.unlockedTiers) {
        if (TIER_ORDER.includes(t as AIDifficultyTier)) {
          unlockedSet.add(t as AIDifficultyTier);
        }
      }
    }
    return {
      unlockedTiers: TIER_ORDER.filter((t) => unlockedSet.has(t)),
      winsByTier: { ...defaults.winsByTier, ...(parsed.winsByTier ?? {}) },
      winsByPersonality: { ...defaults.winsByPersonality, ...(parsed.winsByPersonality ?? {}) },
      bestSurvivalStreak: Number(parsed.bestSurvivalStreak) || 0,
      challengesCompleted: Number(parsed.challengesCompleted) || 0,
      trialsCompleted: Number(parsed.trialsCompleted) || 0,
      bestEnduranceWave: Number(parsed.bestEnduranceWave) || 0,
    };
  } catch {
    return createInitialProgressionState();
  }
}

export function saveProgressionState(state: ProgressionState): void {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage failures
  }
}

export function isTierUnlocked(state: ProgressionState, tier: AIDifficultyTier): boolean {
  return state.unlockedTiers.includes(tier);
}

export function recordMatchProgression(
  state: ProgressionState,
  result: MatchResultStats,
): { nextState: ProgressionState; newlyUnlockedTier: AIDifficultyTier | null } {
  const mode = result.mode ?? 'duel';
  if (mode === 'training') {
    return { nextState: state, newlyUnlockedTier: null };
  }

  const tier: AIDifficultyTier = result.aiDifficulty ?? 'fighter';
  const personality: AIPersonalityId = result.aiPersonality ?? 'tactician';
  const unlocked = new Set<AIDifficultyTier>(state.unlockedTiers);
  let newlyUnlockedTier: AIDifficultyTier | null = null;

  const winsByTier = { ...state.winsByTier };
  const winsByPersonality = { ...state.winsByPersonality };

  let bestSurvivalStreak = state.bestSurvivalStreak;
  let challengesCompleted = state.challengesCompleted;
  let trialsCompleted = state.trialsCompleted;
  let bestEnduranceWave = state.bestEnduranceWave;

  if (mode === 'survival') {
    const cleared = result.roundsCleared ?? (result.victory ? 1 : 0);
    if (cleared > bestSurvivalStreak) bestSurvivalStreak = cleared;
  } else if (mode === 'endurance') {
    const wave = result.roundsCleared ?? (result.victory ? 1 : 0);
    if (wave > bestEnduranceWave) bestEnduranceWave = wave;
  }

  if (result.victory) {
    winsByTier[tier] = (winsByTier[tier] ?? 0) + 1;
    winsByPersonality[personality] = (winsByPersonality[personality] ?? 0) + 1;

    if (mode === 'challenge') challengesCompleted += 1;
    if (mode === 'elemental_trial') trialsCompleted += 1;

    // Unlock the next tier upon victory at the current highest or matching tier
    const idx = TIER_ORDER.indexOf(tier);
    if (idx >= 0 && idx + 1 < TIER_ORDER.length) {
      const candidate = TIER_ORDER[idx + 1];
      if (!unlocked.has(candidate)) {
        unlocked.add(candidate);
        newlyUnlockedTier = candidate;
      }
    }
    // Also ensure winning a Trial or Challenge unlocks at least Elite
    if ((mode === 'elemental_trial' || mode === 'challenge') && !unlocked.has('elite')) {
      unlocked.add('elite');
      newlyUnlockedTier = newlyUnlockedTier ?? 'elite';
    }
  }

  const nextState: ProgressionState = {
    unlockedTiers: TIER_ORDER.filter((t) => unlocked.has(t)),
    winsByTier,
    winsByPersonality,
    bestSurvivalStreak,
    challengesCompleted,
    trialsCompleted,
    bestEnduranceWave,
  };

  return { nextState, newlyUnlockedTier };
}
