import {
  FIGHTER_RADIUS,
  RUN_SPEED,
  SPRINT_SPEED,
  WALK_SPEED,
} from '../core/Constants';
import type {
  AIDebugSnapshot,
  AIDifficultyTier,
  AIPersonalityId,
  AbilitySlot,
  GameMode,
  TrainingDummyMode,
} from '../core/types';
import { AttackManager, type MeleeAttackStartResult } from '../combat/AttackManager';
import { BlockingSystem } from '../combat/BlockingSystem';
import type { CombatFighter } from '../combat/CombatTypes';
import { DodgeSystem } from '../combat/DodgeSystem';
import { StunSystem } from '../combat/StunSystem';
import {
  AI_DIFFICULTY_TUNINGS,
  AI_PERSONALITIES,
  type AIPersonalityProfile,
} from './AIPersonality';

export interface AIUpdateOutput {
  dodged: boolean;
  attackStarted: MeleeAttackStartResult | null;
  requestedAbilitySlot: { slot: AbilitySlot; aimYaw: number } | null;
  feinted: boolean;
  moveX: number;
  moveZ: number;
  moveSpeed: number;
  desiredYaw: number;
  telegraphVisible: boolean;
  telegraphPulse: number;
}

type PlayerActionTag = 'light' | 'heavy' | 'ability' | 'dodge' | 'block';

export class AIController {
  personalityId: AIPersonalityId = 'tactician';
  difficultyTier: AIDifficultyTier = 'fighter';
  trainingDummyMode: TrainingDummyMode = 'stationary';

  private decisionTimer = 0.4;
  private strafeDir = 1;
  private castWindup = 0;
  private pendingSlot: AbilitySlot | null = null;
  private blockTimer = 0;
  private comboStepCount = 0;
  private feintTimer = 0;
  private tricksterClosePhase = false;
  private tricksterPhaseTimer = 2.8;
  private dynamicMode: 'pressure' | 'zone' | 'counter' = 'pressure';
  private dynamicModeTimer = 3.0;

  // Player pattern history for Tactician / Master / Defender adaptation
  private recentPlayerActions: PlayerActionTag[] = [];
  private lastTrackedPlayerAttackId = -1;
  private lastTrackedPlayerCastSlot: AbilitySlot | null = null;
  private lastPlayerDodgeActive = false;

  private currentIntent = 'Observing';
  private adaptationNote = 'Baseline stance';
  private patternDetected = 'None';

  reset(personality: AIPersonalityId = this.personalityId, difficulty: AIDifficultyTier = this.difficultyTier): void {
    this.personalityId = personality;
    this.difficultyTier = difficulty;
    this.decisionTimer = 0.45;
    this.strafeDir = 1;
    this.castWindup = 0;
    this.pendingSlot = null;
    this.blockTimer = 0;
    this.comboStepCount = 0;
    this.feintTimer = 0;
    this.tricksterClosePhase = false;
    this.tricksterPhaseTimer = 2.6;
    this.dynamicMode = 'pressure';
    this.dynamicModeTimer = 3.0;
    this.recentPlayerActions = [];
    this.lastTrackedPlayerAttackId = -1;
    this.lastTrackedPlayerCastSlot = null;
    this.lastPlayerDodgeActive = false;
    this.currentIntent = 'Ready';
    this.adaptationNote = 'Baseline stance';
    this.patternDetected = 'None';
  }

  private trackPlayerPatterns(player: CombatFighter, profile: AIPersonalityProfile): void {
    if (player.activeAttack && player.activeAttack.attackInstanceId !== this.lastTrackedPlayerAttackId) {
      this.lastTrackedPlayerAttackId = player.activeAttack.attackInstanceId;
      this.pushPattern(player.activeAttack.config.kind === 'heavy' ? 'heavy' : 'light');
    }
    if (player.castingSlot && player.castingSlot !== this.lastTrackedPlayerCastSlot) {
      this.lastTrackedPlayerCastSlot = player.castingSlot;
      this.pushPattern('ability');
    } else if (!player.castingSlot) {
      this.lastTrackedPlayerCastSlot = null;
    }
    const dodging = player.dodgeTimer > 0;
    if (dodging && !this.lastPlayerDodgeActive) {
      this.pushPattern('dodge');
    }
    this.lastPlayerDodgeActive = dodging;

    if (!profile.adaptsToPatterns || this.recentPlayerActions.length < 3) {
      this.patternDetected = 'Gathering data';
      return;
    }

    const counts: Record<PlayerActionTag, number> = {
      light: 0,
      heavy: 0,
      ability: 0,
      dodge: 0,
      block: 0,
    };
    for (const tag of this.recentPlayerActions) counts[tag] += 1;

    if (counts.light >= 4) {
      this.patternDetected = 'Light Attack Spam';
      this.adaptationNote = 'Tightening guard & counter timing';
    } else if (counts.heavy >= 3) {
      this.patternDetected = 'Heavy Strike Bias';
      this.adaptationNote = 'Prioritizing evade & interrupt punish';
    } else if (counts.ability >= 3) {
      this.patternDetected = 'Ranged Ability Pressure';
      this.adaptationNote = 'Using barrier/dodge & closing gap';
    } else if (counts.dodge >= 3) {
      this.patternDetected = 'Frequent Dodging';
      this.adaptationNote = 'Staggering strike cadence';
    } else {
      this.patternDetected = 'Mixed Offense';
      this.adaptationNote = 'Balanced adaptive spacing';
    }
  }

  private pushPattern(tag: PlayerActionTag): void {
    this.recentPlayerActions.push(tag);
    if (this.recentPlayerActions.length > 8) {
      this.recentPlayerActions.shift();
    }
  }

  step(
    dt: number,
    elapsed: number,
    self: CombatFighter,
    player: CombatFighter,
    mode: GameMode,
    rng: () => number = Math.random,
  ): AIUpdateOutput {
    const dx = player.x - self.x;
    const dz = player.z - self.z;
    const dist = Math.hypot(dx, dz) || 0.01;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const targetYaw = Math.atan2(dirX, dirZ);

    const out: AIUpdateOutput = {
      dodged: false,
      attackStarted: null,
      requestedAbilitySlot: null,
      feinted: false,
      moveX: 0,
      moveZ: 0,
      moveSpeed: 0,
      desiredYaw: targetYaw,
      telegraphVisible: false,
      telegraphPulse: 1,
    };

    if (self.hp <= 0) {
      this.castWindup = 0;
      this.pendingSlot = null;
      this.feintTimer = 0;
      this.currentIntent = 'Defeated';
      return out;
    }

    // Handle Training Mode Dummy behaviors cleanly
    if (mode === 'training') {
      return this.stepTrainingDummy(dt, elapsed, self, player, dirX, dirZ, dist, targetYaw, out, rng);
    }

    const profile = AI_PERSONALITIES[this.personalityId];
    const tuning = AI_DIFFICULTY_TUNINGS[this.difficultyTier];
    this.trackPlayerPatterns(player, profile);

    if (!StunSystem.canAct(self)) {
      this.castWindup = 0;
      this.pendingSlot = null;
      this.feintTimer = 0;
      this.currentIntent = self.stunTimer > 0 ? 'Stunned' : 'Recovering';
      return out;
    }

    // Handle Trickster alternating range windows & Master dynamic strategy shifts
    if (profile.id === 'trickster') {
      this.tricksterPhaseTimer -= dt;
      if (this.tricksterPhaseTimer <= 0) {
        this.tricksterClosePhase = !this.tricksterClosePhase;
        this.tricksterPhaseTimer = 1.8 + rng() * 1.8;
        this.strafeDir *= -1;
      }
    } else if (profile.id === 'master') {
      this.dynamicModeTimer -= dt;
      if (this.dynamicModeTimer <= 0) {
        this.dynamicModeTimer = 2.2 + rng() * 1.4;
        const hpLead = self.hp - player.hp;
        if (player.hp < 280 || hpLead < -150) {
          this.dynamicMode = self.energy >= 35 ? 'pressure' : 'counter';
        } else if (self.energy < 25) {
          this.dynamicMode = 'counter';
        } else if (dist > 8.5) {
          this.dynamicMode = 'zone';
        } else {
          this.dynamicMode = rng() < 0.55 ? 'pressure' : 'zone';
        }
      }
    }

    // Active Feint execution (Trickster / Master)
    if (this.feintTimer > 0) {
      this.feintTimer -= dt;
      out.telegraphVisible = true;
      out.telegraphPulse = 1 + Math.sin(elapsed * 26) * 0.1;
      this.currentIntent = 'Feinting Strike';
      if (this.feintTimer <= 0) {
        out.feinted = true;
        // Cancel into lateral dodge or quick light jab!
        const strafeX = -dirZ * this.strafeDir;
        const strafeZ = dirX * this.strafeDir;
        if (rng() < 0.55 && DodgeSystem.triggerDodge(self, strafeX, strafeZ)) {
          out.dodged = true;
          out.desiredYaw = self.yaw;
          this.currentIntent = 'Feint Sidestep';
          return out;
        }
      } else {
        return out;
      }
    }

    // Active Ability Windup
    if (this.castWindup > 0) {
      this.castWindup -= dt;
      out.telegraphVisible = true;
      out.telegraphPulse = 1 + Math.sin(elapsed * 22) * 0.08;
      this.currentIntent = `Casting ${this.pendingSlot ?? 'Ability'}`;
      if (this.castWindup <= 0 && this.pendingSlot) {
        const slot = this.pendingSlot;
        this.pendingSlot = null;
        out.telegraphVisible = false;
        out.requestedAbilitySlot = { slot, aimYaw: targetYaw };
      }
      return out;
    }

    // Immediate Counterattack punish if Perfect Block or Perfect Dodge opened a Counter window!
    if (
      self.counterWindowTimer > 0 &&
      dist < 4.1 &&
      player.hp > 0 &&
      AttackManager.canStartMeleeAttack(self) &&
      rng() < tuning.counterExecutionChance
    ) {
      self.yaw = targetYaw;
      out.desiredYaw = targetYaw;
      const res = AttackManager.startHeavyAttack(self);
      if (res.started) {
        out.attackStarted = res;
        this.currentIntent = 'Counterstrike!';
        return out;
      }
    }

    // Active Guard decay
    if (this.blockTimer > 0) {
      this.blockTimer = Math.max(0, this.blockTimer - dt);
      BlockingSystem.setBlocking(self, this.blockTimer > 0);
    } else {
      BlockingSystem.setBlocking(self, false);
    }

    const abilities = self.cooldowns.abilities;
    const playerThreatening =
      Boolean(player.activeAttack && player.activeAttack.phase !== 'recovery') ||
      player.castingTimer > 0 ||
      player.castTimer > 0;
    const playerInRecovery =
      player.activeAttack?.phase === 'recovery' ||
      player.abilityRecoveryTimer > 0 ||
      player.stunTimer > 0;

    // Periodic Tactical Decision Step
    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      const baseInterval = profile.id === 'trickster' ? 0.22 + rng() * 0.48 : 0.28 + rng() * 0.34;
      this.decisionTimer = baseInterval * tuning.decisionIntervalScale;
      if (rng() < profile.strafeSwitchChance * 0.55) {
        this.strafeDir *= -1;
      }

      if (player.hp > 0 && self.castingSlot === null) {
        // Adaptation bonus to defense if player spams light/heavy attacks
        const lightSpamAdapt =
          this.patternDetected === 'Light Attack Spam' ? 0.22 * tuning.patternMemoryWeight : 0;
        const heavyBiasAdapt =
          this.patternDetected === 'Heavy Strike Bias' ? 0.24 * tuning.patternMemoryWeight : 0;

        // 1. Defensive Reaction (Block / Dodge / Interrupt)
        if (dist < 4.8 && playerThreatening) {
          // Aggressor tries to interrupt slow casts instead of blocking
          if (
            (player.castingTimer > 0 || player.activeAttack?.phase === 'windup') &&
            dist < 3.4 &&
            rng() < profile.interruptBias * tuning.reactionChanceScale &&
            AttackManager.canStartMeleeAttack(self)
          ) {
            self.yaw = targetYaw;
            out.desiredYaw = targetYaw;
            const res = AttackManager.startLightAttack(self);
            if (res.started) {
              out.attackStarted = res;
              this.currentIntent = 'Interrupting Player';
              return out;
            }
          }

          const dodgeRoll = (profile.dodgeBias + heavyBiasAdapt) * tuning.reactionChanceScale * 0.72;
          const blockRoll = (profile.defenseBias + lightSpamAdapt) * tuning.reactionChanceScale * 0.78;

          if (rng() < dodgeRoll && DodgeSystem.canDodge(self)) {
            const awayX = profile.id === 'aggressor' ? -dirZ * this.strafeDir : -dirX * 0.7 - dirZ * this.strafeDir * 0.6;
            const awayZ = profile.id === 'aggressor' ? dirX * this.strafeDir : -dirZ * 0.7 + dirX * this.strafeDir * 0.6;
            if (DodgeSystem.triggerDodge(self, awayX, awayZ)) {
              out.dodged = true;
              out.desiredYaw = self.yaw;
              this.currentIntent = 'Evading Threat';
              return out;
            }
          } else if (rng() < blockRoll && BlockingSystem.canBlock(self)) {
            this.blockTimer = profile.id === 'defender' ? 0.72 : 0.45;
            BlockingSystem.setBlocking(self, true);
            this.currentIntent = 'Raising Guard';
            return out;
          }
        }

        // 2. Feint trigger (Trickster / Master)
        if (
          dist > 2.6 &&
          dist < 6.0 &&
          rng() < profile.feintChance * tuning.reactionChanceScale &&
          self.energy >= 24
        ) {
          this.feintTimer = 0.22;
          this.currentIntent = 'Feinting';
          return out;
        }

        // 3. Strategic Elemental Ability Selection (Respecting energyReserveMin)
        const spareEnergy = self.energy - profile.energyReserveMin;
        const abilityTriggerChance = profile.abilityBias * tuning.abilityUsageScale;
        if (spareEnergy > 0 || self.energy >= 45) {
          if (
            (playerThreatening || this.patternDetected === 'Ranged Ability Pressure') &&
            abilities.R <= 0 &&
            self.energy >= 32 &&
            rng() < (profile.defenseBias * 0.7 + 0.2) * tuning.abilityUsageScale
          ) {
            this.pendingSlot = 'R';
            this.castWindup = 0.26 * tuning.decisionIntervalScale;
            this.currentIntent = 'Deploying Defensive Skill (R)';
          } else if (
            dist > 6.2 &&
            dist < 25 &&
            abilities.Q <= 0 &&
            self.energy >= 24 &&
            rng() < abilityTriggerChance
          ) {
            this.pendingSlot = 'Q';
            this.castWindup = 0.3 * tuning.decisionIntervalScale;
            this.currentIntent = 'Firing Ranged Projectile (Q)';
          } else if (
            dist < 8.5 &&
            abilities.E <= 0 &&
            self.energy >= 30 &&
            rng() < abilityTriggerChance * 0.75
          ) {
            this.pendingSlot = 'E';
            this.castWindup = 0.34 * tuning.decisionIntervalScale;
            this.currentIntent = 'Casting Elemental Control (E)';
          } else if (
            dist < 5.6 &&
            abilities.F <= 0 &&
            self.energy >= 45 &&
            rng() < abilityTriggerChance * (playerInRecovery ? 0.85 : 0.48)
          ) {
            this.pendingSlot = 'F';
            this.castWindup = 0.38 * tuning.decisionIntervalScale;
            this.currentIntent = 'Unleashing Signature Power (F)';
          }
        }
      }
    }

    // Close-Range Melee Engagement & Combo Execution
    const meleeChance =
      (playerInRecovery ? 0.28 : 0.08 + profile.aggression * 0.14) * tuning.comboCommitScale;
    if (
      dist < 3.05 + FIGHTER_RADIUS * 0.45 &&
      player.hp > 0 &&
      !self.isBlocking &&
      self.castingSlot === null &&
      AttackManager.canStartMeleeAttack(self) &&
      (this.comboStepCount > 0 || rng() < meleeChance)
    ) {
      self.yaw = targetYaw;
      out.desiredYaw = targetYaw;
      const shouldCommitCombo = rng() < profile.comboFollowupChance * tuning.comboCommitScale;
      const shouldHeavyFinish =
        this.comboStepCount >= 2 ||
        (this.comboStepCount === 1 && player.isBlocking && rng() < 0.5) || // Breaker combo vs blocking!
        (self.energy >= 28 && playerInRecovery && rng() < 0.32);

      if (shouldHeavyFinish && self.energy >= 14) {
        const res = AttackManager.startHeavyAttack(self);
        if (res.started) {
          out.attackStarted = res;
          this.comboStepCount = 0;
          this.currentIntent = res.isBreaker ? 'Breaker Combo!' : 'Heavy Finisher';
          return out;
        }
      } else {
        const res = AttackManager.startLightAttack(self);
        if (res.started) {
          out.attackStarted = res;
          this.comboStepCount = res.isFinisher || !shouldCommitCombo ? 0 : res.stage;
          this.currentIntent = `Combo Stage ${res.stage}`;
          return out;
        }
      }
    }

    // Locomotion & Preferred Spacing
    if (
      StunSystem.canAct(self) &&
      !self.isBlocking &&
      !self.activeAttack &&
      self.castingSlot === null &&
      self.abilityRecoveryTimer <= 0 &&
      player.hp > 0
    ) {
      const strafeX = -dirZ * this.strafeDir;
      const strafeZ = dirX * this.strafeDir;

      let minRange = profile.preferredMinRange;
      let maxRange = profile.preferredMaxRange;

      if (profile.id === 'trickster') {
        minRange = this.tricksterClosePhase ? 1.8 : 7.5;
        maxRange = this.tricksterClosePhase ? 3.4 : 11.5;
      } else if (profile.id === 'master') {
        if (this.dynamicMode === 'pressure') {
          minRange = 1.9;
          maxRange = 3.3;
        } else if (this.dynamicMode === 'zone') {
          minRange = 6.5;
          maxRange = 10.5;
        } else {
          minRange = 4.0;
          maxRange = 6.2;
        }
      }

      const hpRatio = self.hp / Math.max(1, self.maxHp);
      const shouldRetreat = hpRatio <= profile.retreatHpThreshold && dist < 5.5;

      let moveX = 0;
      let moveZ = 0;
      let moveSpeed = 0;

      if (shouldRetreat) {
        moveX = -dirX * 0.8 + strafeX * 0.55;
        moveZ = -dirZ * 0.8 + strafeZ * 0.55;
        moveSpeed = RUN_SPEED * 0.92;
        this.currentIntent = 'Tactical Retreat';
      } else if (dist > maxRange + 5) {
        moveX = dirX * 0.92 + strafeX * 0.24;
        moveZ = dirZ * 0.92 + strafeZ * 0.24;
        moveSpeed = SPRINT_SPEED * (0.86 + profile.aggression * 0.12);
        this.currentIntent = 'Closing Distance';
      } else if (dist > maxRange) {
        moveX = dirX * 0.78 + strafeX * 0.48;
        moveZ = dirZ * 0.78 + strafeZ * 0.48;
        moveSpeed = RUN_SPEED * 0.92;
        this.currentIntent = 'Advancing';
      } else if (dist < minRange) {
        moveX = -dirX * 0.55 + strafeX * 0.82;
        moveZ = -dirZ * 0.55 + strafeZ * 0.82;
        moveSpeed = WALK_SPEED * 0.95;
        this.currentIntent = 'Creating Space';
      } else {
        // Optimal spacing band: circle & probe
        moveX = strafeX * 0.92 + dirX * (profile.aggression > 0.7 ? 0.25 : 0.05);
        moveZ = strafeZ * 0.92 + dirZ * (profile.aggression > 0.7 ? 0.25 : 0.05);
        moveSpeed = profile.id === 'trickster' ? RUN_SPEED * 0.88 : WALK_SPEED * 0.95;
        this.currentIntent = 'Circling & Probing';
      }

      const len = Math.hypot(moveX, moveZ) || 1;
      out.moveX = moveX / len;
      out.moveZ = moveZ / len;
      out.moveSpeed = moveSpeed;
    }

    return out;
  }

  private stepTrainingDummy(
    dt: number,
    _elapsed: number,
    self: CombatFighter,
    player: CombatFighter,
    dirX: number,
    dirZ: number,
    dist: number,
    targetYaw: number,
    out: AIUpdateOutput,
    rng: () => number,
  ): AIUpdateOutput {
    if (this.trainingDummyMode === 'stationary') {
      BlockingSystem.setBlocking(self, false);
      this.currentIntent = 'Training: Stationary';
      return out;
    }

    if (this.trainingDummyMode === 'moving') {
      BlockingSystem.setBlocking(self, false);
      this.decisionTimer -= dt;
      if (this.decisionTimer <= 0) {
        this.decisionTimer = 1.4;
        this.strafeDir *= -1;
      }
      const strafeX = -dirZ * this.strafeDir;
      const strafeZ = dirX * this.strafeDir;
      out.moveX = strafeX * 0.85 + (dist > 8 ? dirX * 0.4 : dist < 4 ? -dirX * 0.3 : 0);
      out.moveZ = strafeZ * 0.85 + (dist > 8 ? dirZ * 0.4 : dist < 4 ? -dirZ * 0.3 : 0);
      const len = Math.hypot(out.moveX, out.moveZ) || 1;
      out.moveX /= len;
      out.moveZ /= len;
      out.moveSpeed = WALK_SPEED * 0.95;
      this.currentIntent = 'Training: Moving Target';
      return out;
    }

    if (this.trainingDummyMode === 'defensive') {
      const threat = Boolean(player.activeAttack) || player.castingTimer > 0;
      if (threat && dist < 4.2 && rng() < 0.08 && DodgeSystem.triggerDodge(self, -dirX, -dirZ)) {
        out.dodged = true;
        out.desiredYaw = self.yaw;
        this.currentIntent = 'Training: Evasive Guard';
        return out;
      }
      BlockingSystem.setBlocking(self, dist < 9 || threat);
      this.currentIntent = 'Training: Guard Drill';
      return out;
    }

    // 'sparring': Delegate to live sparring AI (fighter tier)
    const savedTier = this.difficultyTier;
    this.difficultyTier = 'fighter';
    const res = this.step(dt, _elapsed, self, player, 'duel', rng);
    this.difficultyTier = savedTier;
    this.currentIntent = `Sparring: ${this.currentIntent}`;
    return res;
  }

  getDebugSnapshot(self: CombatFighter, player: CombatFighter): AIDebugSnapshot {
    const profile = AI_PERSONALITIES[this.personalityId];
    return {
      personality: this.personalityId,
      difficulty: this.difficultyTier,
      currentIntent: this.currentIntent,
      preferredRange: `${profile.preferredMinRange.toFixed(1)}m - ${profile.preferredMaxRange.toFixed(1)}m`,
      distanceToPlayer: Number(Math.hypot(player.x - self.x, player.z - self.z).toFixed(1)),
      energyReserve: Math.round(self.energy),
      feinting: this.feintTimer > 0,
      adaptationNote: this.adaptationNote,
      patternDetected: this.patternDetected,
    };
  }
}
