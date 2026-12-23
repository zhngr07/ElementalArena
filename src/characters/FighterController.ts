import {
  JUMP_VELOCITY,
  RUN_SPEED,
  SPRINT_SPEED,
  WALK_SPEED,
} from '../core/Constants';
import type {
  AIDebugSnapshot,
  AIDifficultyTier,
  AIPersonalityId,
  AbilitySlot,
  ElementId,
  FighterSnapshot,
  GameMode,
  TrainingDummyMode,
} from '../core/types';
import type { NetworkFighterSync } from '../../shared/multiplayerProtocol';
import {
  AttackManager,
  type MeleeAttackStartResult,
} from '../combat/AttackManager';
import { BlockingSystem } from '../combat/BlockingSystem';
import { createCombatFighter } from '../combat/CombatManager';
import type { CombatFighter } from '../combat/CombatTypes';
import { DodgeSystem } from '../combat/DodgeSystem';
import { KnockbackSystem } from '../combat/KnockbackSystem';
import { StunSystem } from '../combat/StunSystem';
import { getAbilityForSlot, getAbilitySnapshots } from '../abilities/AbilityRegistry';
import { EVOLUTION_CONFIG } from '../combat/EvolutionConfig';
import { AIController } from '../ai/AIController';
import type { FighterRig } from './FighterBuilder';
import { FighterAnimator } from './FighterAnimator';
import { CombatAnimationController } from './CombatAnimationController';
import { ElementalAnimationController } from './ElementalAnimationController';
import type { FighterPhysicsBody } from '../physics/PhysicsWorld';
import type { InputSnapshot } from '../controls/InputManager';
import { damp, dampAngle } from '../utils/math';

export interface FighterActionResult {
  jumped: boolean;
  landed: boolean;
  dodged: boolean;
  attackStarted: MeleeAttackStartResult | null;
  requestedAbilitySlot: { slot: AbilitySlot; aimYaw: number } | null;
}

export class FighterController {
  readonly combat: CombatFighter;
  readonly animator: FighterAnimator;
  readonly animController: CombatAnimationController;
  readonly elementalAnim: ElementalAnimationController;
  readonly ai = new AIController();
  yaw = 0;
  private wasGrounded = true;
  private moveHoldDuration = 0;
  private smoothedSpeed = 0;
  private victoryMode = false;

  constructor(
    readonly id: string,
    name: string,
    element: ElementId,
    readonly rig: FighterRig,
    readonly body: FighterPhysicsBody,
    readonly isPlayer: boolean,
  ) {
    this.combat = createCombatFighter(id, isPlayer ? 'team_a' : 'team_b', name, element);
    this.animator = new FighterAnimator(rig, element);
    this.animController = new CombatAnimationController(this.animator);
    this.elementalAnim = new ElementalAnimationController(this.animator);
  }

  reset(element: ElementId, x: number, z: number, facingYaw: number): void {
    this.combat.element = element;
    this.combat.x = x;
    this.combat.y = 0;
    this.combat.z = z;
    this.combat.yaw = facingYaw;
    this.combat.grounded = true;
    this.combat.hp = this.combat.maxHp;
    this.combat.energy = this.combat.maxEnergy;
    this.combat.energyRegenDelay = 0;
    this.combat.actionState = 'idle';
    this.combat.lastHitReaction = null;
    this.combat.isBlocking = false;
    this.combat.isInvulnerable = false;
    this.combat.iframeTimer = 0;
    this.combat.dodgeTimer = 0;
    this.combat.dodgeRecoveryTimer = 0;
    this.combat.perfectDodgeTimer = 0;
    this.combat.perfectBlockTimer = 0;
    this.combat.perfectBlockCooldown = 0;
    this.combat.counterWindowTimer = 0;
    this.combat.abilityRecoveryTimer = 0;
    this.combat.stunTimer = 0;
    this.combat.stunRecoveryTimer = 0;
    this.combat.hitReactionTimer = 0;
    this.combat.knockbackTimer = 0;
    this.combat.landTimer = 0;
    this.combat.castTimer = 0;
    this.combat.shieldTimer = 0;
    this.combat.shieldAmount = 0;
    this.combat.castingSlot = null;
    this.combat.castingAbilityId = null;
    this.combat.castingTimer = 0;
    this.combat.castingTotal = 0;
    this.combat.castAimYaw = facingYaw;
    this.combat.castInterruptedTimer = 0;
    this.combat.moveSpeedScale = 1;
    this.combat.slowTimer = 0;
    this.combat.prisonTimer = 0;
    this.combat.mistTimer = 0;
    this.combat.knockbackVx = 0;
    this.combat.knockbackVy = 0;
    this.combat.knockbackVz = 0;
    this.combat.cooldowns.attack = 0;
    this.combat.cooldowns.dodge = 0;
    this.combat.cooldowns.abilities = { Q: 0, E: 0, R: 0, F: 0 };
    this.combat.combo = {
      stage: 0,
      windowTimer: 0,
      totalHits: 0,
      maxCombo: 0,
      lastFinisherElement: null,
      finisherFlashTimer: 0,
      routeLabel: null,
      routeTimer: 0,
    };
    this.combat.activeAttack = null;
    this.combat.damageDealt = 0;
    this.combat.damageTaken = 0;
    this.combat.abilitiesCast = 0;
    this.combat.hitsLanded = 0;
    this.combat.perfectBlocks = 0;
    this.combat.perfectDodges = 0;
    this.combat.countersLanded = 0;

    this.rig.setElement(element);
    this.rig.setHitFlash(false);
    this.rig.telegraphRing.visible = false;
    this.animController.setElement(element);
    this.elementalAnim.clearStyle();
    this.animator.setState('idle', 1, true);

    this.body.x = x;
    this.body.y = 0;
    this.body.z = z;
    this.body.vx = 0;
    this.body.vy = 0;
    this.body.vz = 0;
    this.body.grounded = true;
    this.wasGrounded = true;
    this.moveHoldDuration = 0;
    this.smoothedSpeed = 0;
    this.victoryMode = false;

    this.yaw = facingYaw;
    this.ai.reset();

    this.syncVisualTransform();
  }

  configureAI(personality: AIPersonalityId, difficulty: AIDifficultyTier, dummyMode?: TrainingDummyMode): void {
    this.ai.reset(personality, difficulty);
    if (dummyMode) {
      this.ai.trainingDummyMode = dummyMode;
    }
  }

  setVictory(): void {
    if (this.combat.hp > 0) {
      this.victoryMode = true;
      this.combat.actionState = 'victory';
      this.animator.setState('victory', 1);
      this.rig.telegraphRing.visible = false;
    }
  }

  syncCombatKinematics(): void {
    this.combat.x = this.body.x;
    this.combat.y = this.body.y;
    this.combat.z = this.body.z;
    this.combat.yaw = this.yaw;
    this.combat.grounded = this.body.grounded;
  }

  updatePlayer(
    dt: number,
    input: InputSnapshot,
    cameraYaw: number,
    opponent: FighterController,
  ): FighterActionResult {
    const out: FighterActionResult = {
      jumped: false,
      landed: false,
      dodged: false,
      attackStarted: null,
      requestedAbilitySlot: null,
    };

    this.syncCombatKinematics();

    if (this.combat.hp <= 0) {
      this.body.vx = this.combat.knockbackVx;
      this.body.vz = this.combat.knockbackVz;
      this.rig.telegraphRing.visible = false;
      this.smoothedSpeed = 0;
      return out;
    }

    if (this.body.grounded && !this.wasGrounded) {
      this.combat.landTimer = 0.2;
      this.animController.triggerLandSquash();
      out.landed = true;
    }
    this.wasGrounded = this.body.grounded;

    const fwdX = Math.sin(cameraYaw);
    const fwdZ = Math.cos(cameraYaw);
    const rightX = -Math.cos(cameraYaw);
    const rightZ = Math.sin(cameraYaw);

    let wishX = fwdX * -input.moveZ + rightX * input.moveX;
    let wishZ = fwdZ * -input.moveZ + rightZ * input.moveX;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const isCasting = this.combat.castingSlot !== null && this.combat.castingTimer > 0;

    // Dodge (Shift)
    if (input.dodgeBuffered && !isCasting) {
      const dirX = wishLen > 0.1 ? wishX : Math.sin(this.yaw);
      const dirZ = wishLen > 0.1 ? wishZ : Math.cos(this.yaw);
      if (DodgeSystem.triggerDodge(this.combat, dirX, dirZ)) {
        this.yaw = this.combat.yaw;
        out.dodged = true;
      }
    }

    // Jump (Space)
    if (
      input.jumpBuffered &&
      this.body.grounded &&
      StunSystem.canAct(this.combat) &&
      !isCasting &&
      this.combat.abilityRecoveryTimer <= 0
    ) {
      this.body.vy = JUMP_VELOCITY;
      this.body.grounded = false;
      this.animController.triggerJumpSquash();
      out.jumped = true;
    }

    // Blocking (RMB / B)
    BlockingSystem.setBlocking(this.combat, !isCasting && input.blockHeld);

    // Elemental Ability Cast Request (Q, E, R, F) -> dispatched to ElementalAbilityManager
    if (input.abilityBuffered && this.combat.abilityRecoveryTimer <= 0) {
      const toOppX = opponent.body.x - this.body.x;
      const toOppZ = opponent.body.z - this.body.z;
      const dist = Math.hypot(toOppX, toOppZ);
      const aimYaw = dist < 26 ? Math.atan2(toOppX, toOppZ) : cameraYaw;
      out.requestedAbilitySlot = { slot: input.abilityBuffered, aimYaw };
    }

    // Melee attacks (cannot interrupt active ability cast windup)
    if (!out.requestedAbilitySlot && !isCasting && input.heavyAttackBuffered) {
      this.faceTargetOrMovement(opponent, wishX, wishZ, wishLen, cameraYaw);
      this.combat.yaw = this.yaw;
      const res = AttackManager.startHeavyAttack(this.combat);
      if (res.started) out.attackStarted = res;
    } else if (!out.requestedAbilitySlot && !isCasting && input.lightAttackBuffered) {
      this.faceTargetOrMovement(opponent, wishX, wishZ, wishLen, cameraYaw);
      this.combat.yaw = this.yaw;
      const res = AttackManager.startLightAttack(this.combat);
      if (res.started) out.attackStarted = res;
    }

    // Smooth locomotion ramp respecting elemental slow, ice prison, and attack/ability recovery
    let targetSpeed = 0;
    const lockedByCombat =
      !StunSystem.canAct(this.combat) ||
      this.combat.dodgeRecoveryTimer > 0 ||
      this.combat.stunRecoveryTimer > 0;

    if (lockedByCombat) {
      targetSpeed = 0;
      this.moveHoldDuration = 0;
    } else if (wishLen > 0.05) {
      this.moveHoldDuration += dt;
      if (isCasting || this.combat.abilityRecoveryTimer > 0) {
        targetSpeed = WALK_SPEED * 0.4;
      } else if (this.combat.activeAttack) {
        targetSpeed = WALK_SPEED * (this.combat.activeAttack.phase === 'recovery' ? 0.42 : 0.35);
      } else if (this.combat.isBlocking || input.walkHeld) {
        targetSpeed = WALK_SPEED * (this.combat.isBlocking ? 0.52 : 0.92);
        this.moveHoldDuration = 0;
      } else if (input.sprintHeld || this.moveHoldDuration > 1.0) {
        targetSpeed = SPRINT_SPEED;
      } else if (this.moveHoldDuration > 0.16) {
        targetSpeed = RUN_SPEED;
      } else {
        targetSpeed = WALK_SPEED;
      }

      if (!this.combat.activeAttack && this.combat.castTimer <= 0 && !this.combat.isBlocking) {
        const targetYaw = Math.atan2(wishX, wishZ);
        this.yaw = dampAngle(this.yaw, targetYaw, 14, dt);
      } else if (this.combat.isBlocking) {
        const toOppX = opponent.body.x - this.body.x;
        const toOppZ = opponent.body.z - this.body.z;
        this.yaw = dampAngle(this.yaw, Math.atan2(toOppX, toOppZ), 12, dt);
      }
    } else {
      this.moveHoldDuration = 0;
      if (this.combat.isBlocking) {
        const toOppX = opponent.body.x - this.body.x;
        const toOppZ = opponent.body.z - this.body.z;
        this.yaw = dampAngle(this.yaw, Math.atan2(toOppX, toOppZ), 12, dt);
      }
    }

    targetSpeed *= this.combat.moveSpeedScale;
    this.smoothedSpeed = damp(this.smoothedSpeed, targetSpeed, 14, dt);
    this.body.vx = wishX * this.smoothedSpeed + this.combat.knockbackVx;
    this.body.vz = wishZ * this.smoothedSpeed + this.combat.knockbackVz;

    this.rig.telegraphRing.visible =
      Boolean(this.combat.activeAttack?.config.kind === 'heavy' && this.combat.activeAttack.phase === 'windup');
    this.syncCombatKinematics();
    return out;
  }

  private faceTargetOrMovement(
    opponent: FighterController,
    wishX: number,
    wishZ: number,
    wishLen: number,
    cameraYaw: number,
  ): void {
    const toOppX = opponent.body.x - this.body.x;
    const toOppZ = opponent.body.z - this.body.z;
    const dist = Math.hypot(toOppX, toOppZ);
    if (dist < 6.8) {
      this.yaw = Math.atan2(toOppX, toOppZ);
    } else if (wishLen > 0.1) {
      this.yaw = Math.atan2(wishX, wishZ);
    } else {
      this.yaw = cameraYaw;
    }
  }

  updateAI(
    dt: number,
    elapsed: number,
    player: FighterController,
    mode: GameMode,
  ): FighterActionResult {
    const out: FighterActionResult = {
      jumped: false,
      landed: false,
      dodged: false,
      attackStarted: null,
      requestedAbilitySlot: null,
    };

    this.syncCombatKinematics();

    if (this.combat.hp <= 0) {
      this.body.vx = this.combat.knockbackVx;
      this.body.vz = this.combat.knockbackVz;
      this.rig.telegraphRing.visible = false;
      this.smoothedSpeed = 0;
      return out;
    }

    if (this.body.grounded && !this.wasGrounded) {
      this.combat.landTimer = 0.2;
      this.animController.triggerLandSquash();
      out.landed = true;
    }
    this.wasGrounded = this.body.grounded;

    const aiRes = this.ai.step(dt, elapsed, this.combat, player.combat, mode);
    out.dodged = aiRes.dodged;
    out.attackStarted = aiRes.attackStarted;
    out.requestedAbilitySlot = aiRes.requestedAbilitySlot;

    this.rig.telegraphRing.visible = aiRes.telegraphVisible;
    if (aiRes.telegraphVisible) {
      this.rig.telegraphRing.scale.set(aiRes.telegraphPulse, 1, aiRes.telegraphPulse);
    }

    this.yaw = dampAngle(this.yaw, aiRes.desiredYaw, 10, dt);
    this.combat.yaw = this.yaw;

    const scaledSpeed = aiRes.moveSpeed * this.combat.moveSpeedScale;
    this.smoothedSpeed = damp(this.smoothedSpeed, scaledSpeed, 14, dt);
    this.body.vx = aiRes.moveX * this.smoothedSpeed + this.combat.knockbackVx;
    this.body.vz = aiRes.moveZ * this.smoothedSpeed + this.combat.knockbackVz;

    this.syncCombatKinematics();
    return out;
  }

  getAIDebugSnapshot(player: FighterController): AIDebugSnapshot {
    return this.ai.getDebugSnapshot(this.combat, player.combat);
  }

  /**
   * Reconciles local player state with authoritative server snapshot while preserving smooth local prediction.
   * When reconciledTarget is provided (after replaying unacknowledged inputs), drift against running/dashing
   * is virtually eliminated.
   */
  applyAuthoritativeLocalState(
    sync: NetworkFighterSync,
    reconciledTarget?: { x: number; z: number },
  ): void {
    this.combat.hp = sync.hp;
    this.combat.maxHp = sync.maxHp;
    this.combat.energy = sync.energy;
    this.combat.maxEnergy = sync.maxEnergy;
    this.combat.actionState = sync.actionState;
    this.combat.isBlocking = sync.isBlocking;
    this.combat.isInvulnerable = sync.isInvulnerable;
    this.combat.shieldTimer = sync.isShielded ? Math.max(0.1, this.combat.shieldTimer) : 0;
    this.combat.stunTimer = sync.isStunned ? Math.max(0.1, this.combat.stunTimer) : 0;
    this.combat.slowTimer = sync.isSlowed ? Math.max(0.1, this.combat.slowTimer) : 0;
    this.combat.prisonTimer = sync.isImprisoned ? Math.max(0.1, this.combat.prisonTimer) : 0;
    this.combat.perfectBlockTimer = sync.perfectGuardActive ? 0.1 : 0;
    this.combat.counterWindowTimer = sync.counterWindowActive ? 0.1 : 0;
    this.combat.castingSlot = sync.castingSlot;
    this.combat.castingAbilityId = sync.castingAbilityId;
    this.combat.combo.stage = sync.comboStage;
    this.combat.combo.totalHits = sync.comboHits;
    this.combat.combo.routeLabel = sync.comboRouteLabel;
    this.combat.cooldowns.attack = sync.cooldowns.attack;
    this.combat.cooldowns.dodge = Math.min(this.combat.cooldowns.dodge, sync.cooldowns.dodge + 0.08);
    this.combat.cooldowns.abilities = { ...sync.cooldowns.abilities };
    if (sync.awakeningMeter !== undefined) this.combat.awakeningMeter = sync.awakeningMeter;
    if (sync.awakenedActive !== undefined) this.combat.awakenedActive = sync.awakenedActive;
    if (sync.awakenedRemaining !== undefined) this.combat.awakenedTimer = sync.awakenedRemaining;
    if (sync.ultimateMeter !== undefined) this.combat.ultimateMeter = sync.ultimateMeter;
    if (sync.ultimatePhase !== undefined) this.combat.ultimatePhase = sync.ultimatePhase;
    if (sync.trapCooldown !== undefined) this.combat.trapCooldown = sync.trapCooldown;
    if (sync.decoyCooldown !== undefined) this.combat.decoyCooldown = sync.decoyCooldown;

    // If server stunned/hit/knocked us back, cancel local predicted dash cleanly
    if (sync.isStunned || sync.actionState === 'knockback' || sync.actionState === 'ko') {
      this.combat.dodgeTimer = 0;
      this.combat.knockbackVx = sync.vx;
      this.combat.knockbackVz = sync.vz;
    }

    const targetX = reconciledTarget?.x ?? sync.x;
    const targetZ = reconciledTarget?.z ?? sync.z;

    // Smooth positional reconciliation if client prediction drifts from replayed authoritative state
    const errDist = Math.hypot(targetX - this.body.x, targetZ - this.body.z);
    if (errDist > 2.2) {
      this.body.x = targetX;
      this.body.y = sync.y;
      this.body.z = targetZ;
    } else if (errDist > 0.18) {
      const blend = Math.min(0.36, errDist * 0.28);
      this.body.x += (targetX - this.body.x) * blend;
      this.body.z += (targetZ - this.body.z) * blend;
      this.body.y += (sync.y - this.body.y) * 0.35;
    }
    this.syncCombatKinematics();
  }

  /**
   * Drives local player predictive locomotion and immediate dash/dodge impulse without mutating authoritative HP.
   */
  predictOnlineLocalMovement(
    dt: number,
    input: InputSnapshot,
    cameraYaw: number,
    opponent: FighterController,
  ): { wishX: number; wishZ: number; aimYaw: number; predictedDodge: boolean } {
    const fwdX = Math.sin(cameraYaw);
    const fwdZ = Math.cos(cameraYaw);
    const rightX = -Math.cos(cameraYaw);
    const rightZ = Math.sin(cameraYaw);

    let wishX = fwdX * -input.moveZ + rightX * input.moveX;
    let wishZ = fwdZ * -input.moveZ + rightZ * input.moveX;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const toOppX = opponent.body.x - this.body.x;
    const toOppZ = opponent.body.z - this.body.z;
    const oppDist = Math.hypot(toOppX, toOppZ);
    const aimYaw = oppDist < 26 ? Math.atan2(toOppX, toOppZ) : cameraYaw;

    // Tick local dodge & knockback decay using the exact same formulas as the authoritative server
    DodgeSystem.tick(this.combat, dt);
    KnockbackSystem.tick(this.combat, dt);
    if (this.combat.cooldowns.dodge > 0) {
      this.combat.cooldowns.dodge = Math.max(0, this.combat.cooldowns.dodge - dt);
    }

    if (this.combat.hp <= 0 || this.combat.stunTimer > 0) {
      this.body.vx = 0;
      this.body.vz = 0;
      this.smoothedSpeed = 0;
      return { wishX, wishZ, aimYaw, predictedDodge: false };
    }

    // Immediate local dash/dodge prediction (eliminates Shift RTT lag)
    let predictedDodge = false;
    if (
      input.dodgeBuffered &&
      !this.combat.castingSlot &&
      this.combat.cooldowns.dodge <= 0 &&
      this.combat.dodgeTimer <= 0 &&
      this.combat.energy >= 18
    ) {
      const dirX = wishLen > 0.1 ? wishX : Math.sin(this.yaw);
      const dirZ = wishLen > 0.1 ? wishZ : Math.cos(this.yaw);
      if (DodgeSystem.triggerDodge(this.combat, dirX, dirZ)) {
        this.yaw = this.combat.yaw;
        predictedDodge = true;
      }
    }

    if (input.jumpBuffered && this.body.grounded && !this.combat.castingSlot) {
      this.body.vy = JUMP_VELOCITY;
      this.body.grounded = false;
      this.animController.triggerJumpSquash();
    }

    if (this.combat.dodgeTimer > 0) {
      this.body.vx = this.combat.knockbackVx;
      this.body.vz = this.combat.knockbackVz;
      this.syncCombatKinematics();
      return { wishX, wishZ, aimYaw, predictedDodge };
    }

    let targetSpeed = 0;
    if (wishLen > 0.05) {
      this.moveHoldDuration += dt;
      if (this.combat.castingSlot) {
        targetSpeed = WALK_SPEED * 0.4;
      } else if (input.blockHeld || input.walkHeld) {
        targetSpeed = WALK_SPEED * (input.blockHeld ? 0.52 : 0.92);
        this.moveHoldDuration = 0;
      } else if (input.sprintHeld || this.moveHoldDuration > 1.0) {
        targetSpeed = SPRINT_SPEED;
      } else if (this.moveHoldDuration > 0.16) {
        targetSpeed = RUN_SPEED;
      } else {
        targetSpeed = WALK_SPEED;
      }

      if (!input.blockHeld) {
        this.yaw = dampAngle(this.yaw, Math.atan2(wishX, wishZ), 14, dt);
      } else {
        this.yaw = dampAngle(this.yaw, Math.atan2(toOppX, toOppZ), 12, dt);
      }
    } else {
      this.moveHoldDuration = 0;
      if (input.blockHeld) {
        this.yaw = dampAngle(this.yaw, Math.atan2(toOppX, toOppZ), 12, dt);
      }
    }

    if (this.combat.slowTimer > 0) {
      targetSpeed *= this.combat.moveSpeedScale || 0.65;
    }
    this.smoothedSpeed = damp(this.smoothedSpeed, targetSpeed, 14, dt);
    this.body.vx = wishX * this.smoothedSpeed;
    this.body.vz = wishZ * this.smoothedSpeed;
    this.syncCombatKinematics();
    return { wishX, wishZ, aimYaw, predictedDodge };
  }

  /**
   * Immediately applies authoritative opponent vitals, statuses, and cooldowns from server snapshots.
   */
  applyRemoteCombatSync(sync: NetworkFighterSync): void {
    this.combat.hp = sync.hp;
    this.combat.maxHp = sync.maxHp;
    this.combat.energy = sync.energy;
    this.combat.maxEnergy = sync.maxEnergy;
    this.combat.actionState = sync.actionState;
    this.combat.isBlocking = sync.isBlocking;
    this.combat.isInvulnerable = sync.isInvulnerable;
    this.combat.shieldTimer = sync.isShielded ? 0.2 : 0;
    this.combat.stunTimer = sync.isStunned ? 0.2 : 0;
    this.combat.slowTimer = sync.isSlowed ? 0.2 : 0;
    this.combat.prisonTimer = sync.isImprisoned ? 0.2 : 0;
    this.combat.perfectBlockTimer = sync.perfectGuardActive ? 0.1 : 0;
    this.combat.counterWindowTimer = sync.counterWindowActive ? 0.1 : 0;
    this.combat.castingSlot = sync.castingSlot;
    this.combat.castingAbilityId = sync.castingAbilityId;
    this.combat.castingTotal = sync.castingSlot ? 1 : 0;
    this.combat.castingTimer = sync.castingSlot ? 1 - sync.castingProgress : 0;
    this.combat.cooldowns.attack = sync.cooldowns.attack;
    this.combat.cooldowns.dodge = sync.cooldowns.dodge;
    this.combat.cooldowns.abilities = { ...sync.cooldowns.abilities };
    if (sync.awakeningMeter !== undefined) this.combat.awakeningMeter = sync.awakeningMeter;
    if (sync.awakenedActive !== undefined) this.combat.awakenedActive = sync.awakenedActive;
    if (sync.awakenedRemaining !== undefined) this.combat.awakenedTimer = sync.awakenedRemaining;
    if (sync.ultimateMeter !== undefined) this.combat.ultimateMeter = sync.ultimateMeter;
    if (sync.ultimatePhase !== undefined) this.combat.ultimatePhase = sync.ultimatePhase;
    if (sync.trapCooldown !== undefined) this.combat.trapCooldown = sync.trapCooldown;
    if (sync.decoyCooldown !== undefined) this.combat.decoyCooldown = sync.decoyCooldown;
  }

  /**
   * Smoothly drives remote opponent transform, vitals, and procedural skeletal animations from interpolated server snapshots.
   */
  applyInterpolatedRemoteState(sync: NetworkFighterSync, dt: number, elapsed: number): void {
    this.body.x = sync.x;
    this.body.y = sync.y;
    this.body.z = sync.z;
    this.body.vx = sync.vx;
    this.body.vy = sync.vy;
    this.body.vz = sync.vz;
    this.body.grounded = sync.grounded;
    this.yaw = dampAngle(this.yaw, sync.yaw, 18, dt);

    this.applyRemoteCombatSync(sync);

    this.rig.telegraphRing.visible = sync.actionState === 'heavy_attack';
    this.syncCombatKinematics();

    const horizSpeed = Math.hypot(sync.vx, sync.vz);
    const speedRatio =
      sync.actionState === 'sprint'
        ? Math.max(0.85, horizSpeed / SPRINT_SPEED)
        : sync.actionState === 'run'
          ? Math.max(0.8, horizSpeed / RUN_SPEED)
          : sync.actionState === 'walk'
            ? Math.max(0.75, horizSpeed / WALK_SPEED)
            : 1;
    this.animator.setState(sync.actionState, speedRatio);
    const shieldVisible = sync.isBlocking || sync.isShielded;
    this.animController.update(dt, elapsed, horizSpeed, shieldVisible, sync.vy);
    this.syncVisualTransform();
  }

  updateAnimationAndTransform(dt: number, elapsed: number): void {
    this.syncCombatKinematics();
    this.animController.resolveAndPlay(
      this.combat,
      this.smoothedSpeed,
      this.body.vy,
      this.victoryMode,
    );
    const horizSpeed = Math.hypot(this.body.vx, this.body.vz);
    const shieldVisible = this.combat.isBlocking || this.combat.shieldTimer > 0;
    this.animController.update(dt, elapsed, horizSpeed, shieldVisible, this.body.vy);
    this.syncVisualTransform();
  }

  updateIdleShowcase(dt: number, elapsed: number, allowCustomState = false): void {
    if (!allowCustomState) {
      if (this.combat.hp <= 0) {
        this.animator.setState('ko', 1);
      } else if (this.victoryMode) {
        this.animator.setState('victory', 1);
      } else {
        this.animator.setState('idle', 1);
      }
    }
    this.animator.update(dt, elapsed, 0, false, 0);
    this.syncVisualTransform();
  }

  syncVisualTransform(): void {
    this.rig.root.position.set(this.body.x, this.body.y, this.body.z);
    this.rig.root.rotation.y = this.yaw;
    this.rig.contactShadow.position.y = -this.body.y + 0.025;
    const shadowScale = Math.max(0.45, 1 - this.body.y * 0.14);
    this.rig.contactShadow.scale.set(shadowScale, 1, shadowScale);
  }

  getSnapshot(): FighterSnapshot {
    const activeCast = this.combat.castingSlot
      ? getAbilityForSlot(this.combat.element, this.combat.castingSlot)
      : null;
    const castingProgress =
      this.combat.castingTotal > 0
        ? Math.max(0, Math.min(1, 1 - this.combat.castingTimer / this.combat.castingTotal))
        : 0;

    return {
      id: this.id,
      name: this.combat.name,
      element: this.combat.element,
      hp: Math.round(this.combat.hp),
      maxHp: this.combat.maxHp,
      energy: Math.round(this.combat.energy),
      maxEnergy: this.combat.maxEnergy,
      actionState: this.combat.actionState,
      isBlocking: this.combat.isBlocking,
      isInvulnerable: this.combat.isInvulnerable,
      isShielded: this.combat.shieldTimer > 0,
      isStunned: StunSystem.isStunned(this.combat),
      isSlowed: this.combat.slowTimer > 0,
      isImprisoned: this.combat.prisonTimer > 0,
      castingAbilityName: activeCast ? activeCast.name : null,
      castingProgress,
      comboStage: this.combat.combo.stage,
      counterWindowActive: this.combat.counterWindowTimer > 0,
      perfectGuardActive: this.combat.perfectBlockTimer > 0,
      comboRouteName: this.combat.combo.routeLabel,
      abilities: getAbilitySnapshots(this.combat.element, this.combat.cooldowns.abilities),
      awakeningMeter: Math.round(this.combat.awakeningMeter ?? 0),
      awakenedActive: Boolean(this.combat.awakenedActive),
      awakenedRemaining: Number((this.combat.awakenedTimer ?? 0).toFixed(1)),
      awakenedDuration: EVOLUTION_CONFIG.awakening[this.combat.element].duration,
      awakeningName: EVOLUTION_CONFIG.awakening[this.combat.element].name,
      ultimateMeter: Math.round(this.combat.ultimateMeter ?? 0),
      ultimateName: EVOLUTION_CONFIG.ultimates[this.combat.element].name,
      ultimatePhase: this.combat.ultimatePhase ?? 'none',
      trapCooldown: Number((this.combat.trapCooldown ?? 0).toFixed(1)),
      decoyCooldown: Number((this.combat.decoyCooldown ?? 0).toFixed(1)),
    };
  }
}
