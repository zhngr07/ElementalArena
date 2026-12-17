import { COMBAT_CONFIG } from './CombatConfig.ts';
import { ComboSystem } from './ComboSystem.ts';
import { CooldownManager } from './CooldownManager.ts';
import { EnergySystem } from './EnergySystem.ts';
import { StunSystem } from './StunSystem.ts';
import type { AttackHitbox, CombatFighter } from './CombatTypes.ts';

let nextAttackInstanceId = 1;

export interface MeleeAttackStartResult {
  started: boolean;
  stage: 1 | 2 | 3;
  isHeavy: boolean;
  isFinisher: boolean;
  isCounter?: boolean;
  isBreaker?: boolean;
  routeLabel?: string;
}

export const AttackManager = {
  canStartMeleeAttack(fighter: CombatFighter): boolean {
    if (!StunSystem.canAct(fighter)) return false;
    if (!CooldownManager.isAttackReady(fighter)) return false;
    if (fighter.castTimer > 0 || fighter.abilityRecoveryTimer > 0) return false;
    if (fighter.activeAttack && fighter.activeAttack.phase !== 'recovery') return false;
    return true;
  },

  startLightAttack(fighter: CombatFighter): MeleeAttackStartResult {
    if (!this.canStartMeleeAttack(fighter)) {
      return { started: false, stage: 1, isHeavy: false, isFinisher: false };
    }

    const stage = ComboSystem.advanceStage(fighter, false);
    const config =
      stage === 1
        ? COMBAT_CONFIG.attacks.light1
        : stage === 2
          ? COMBAT_CONFIG.attacks.light2
          : COMBAT_CONFIG.attacks.heavy;

    const isHeavy = stage === 3;
    const isFinisher = stage === 3;

    if (config.energyCost > 0 && !EnergySystem.consume(fighter, config.energyCost)) {
      // Fallback to stage 1 light attack if insufficient energy for stage 3 finisher
      const fallbackCfg = COMBAT_CONFIG.attacks.light1;
      fighter.combo.stage = 1;
      fighter.combo.windowTimer = COMBAT_CONFIG.combo.windowSeconds;
      return this.commitAttack(fighter, fallbackCfg, 1, false, false);
    }

    return this.commitAttack(fighter, config, stage, isFinisher, false);
  },

  startHeavyAttack(fighter: CombatFighter): MeleeAttackStartResult {
    if (!this.canStartMeleeAttack(fighter)) {
      return { started: false, stage: 3, isHeavy: true, isFinisher: false };
    }

    const config = COMBAT_CONFIG.attacks.heavy;
    if (!EnergySystem.consume(fighter, config.energyCost)) {
      return { started: false, stage: 3, isHeavy: true, isFinisher: false };
    }

    const wasStage1 = fighter.combo.stage === 1 && fighter.combo.windowTimer > 0;
    const wasStage2 = fighter.combo.stage === 2 && fighter.combo.windowTimer > 0;
    ComboSystem.advanceStage(fighter, true);
    return this.commitAttack(fighter, config, 3, wasStage2, wasStage1);
  },

  commitAttack(
    fighter: CombatFighter,
    config: (typeof COMBAT_CONFIG.attacks)[keyof typeof COMBAT_CONFIG.attacks],
    stage: 1 | 2 | 3,
    isFinisher: boolean,
    isBreaker: boolean,
  ): MeleeAttackStartResult {
    fighter.isBlocking = false;
    fighter.perfectBlockTimer = 0;
    const isCounter = fighter.counterWindowTimer > 0;
    if (isCounter) {
      fighter.counterWindowTimer = 0;
      fighter.combo.routeLabel = 'COUNTERSTRIKE!';
      fighter.combo.routeTimer = 1.2;
    }

    CooldownManager.setAttackCooldown(fighter, isCounter ? config.cooldown * 0.85 : config.cooldown);

    fighter.activeAttack = {
      attackInstanceId: nextAttackInstanceId++,
      config,
      comboStage: stage,
      isFinisher,
      isCounter,
      isBreaker,
      routeLabel: isCounter ? 'COUNTERSTRIKE' : fighter.combo.routeLabel ?? undefined,
      phase: 'windup',
      phaseTimer: config.windupDuration * (isCounter ? COMBAT_CONFIG.counter.windupScale : 1),
      hitTargetIds: new Set<string>(),
    };

    // Slight forward momentum step on swing
    const fwdX = Math.sin(fighter.yaw);
    const fwdZ = Math.cos(fighter.yaw);
    const lungeScale = isCounter ? 1.25 : 1;
    fighter.knockbackVx += fwdX * config.forwardLungeSpeed * lungeScale;
    fighter.knockbackVz += fwdZ * config.forwardLungeSpeed * lungeScale;

    fighter.actionState = config.kind === 'heavy' ? 'heavy_attack' : 'light_attack';
    return {
      started: true,
      stage,
      isHeavy: config.kind === 'heavy',
      isFinisher,
      isCounter,
      isBreaker,
      routeLabel: fighter.activeAttack.routeLabel,
    };
  },

  interrupt(fighter: CombatFighter): void {
    fighter.activeAttack = null;
  },

  /**
   * Advances windup -> active -> recovery phases and emits an active hitbox during the active window.
   */
  tick(fighter: CombatFighter, dt: number): AttackHitbox | null {
    const atk = fighter.activeAttack;
    if (!atk) return null;

    if (fighter.hp <= 0 || fighter.stunTimer > 0 || fighter.knockbackTimer > 0) {
      fighter.activeAttack = null;
      return null;
    }

    atk.phaseTimer -= dt;
    if (atk.phase === 'windup' && atk.phaseTimer <= 0) {
      atk.phase = 'active';
      atk.phaseTimer += atk.config.activeDuration;
    }
    if (atk.phase === 'active' && atk.phaseTimer <= 0) {
      atk.phase = 'recovery';
      atk.phaseTimer += atk.config.recoveryDuration;
    }
    if (atk.phase === 'recovery' && atk.phaseTimer <= 0) {
      fighter.activeAttack = null;
      return null;
    }

    if (atk.phase !== 'active') return null;

    const finisherProfile = atk.isFinisher ? COMBAT_CONFIG.elementFinishers[fighter.element] : null;
    let damage = atk.config.damage + (finisherProfile ? finisherProfile.bonusDamage : 0);
    let knockback = atk.config.knockback + (finisherProfile ? finisherProfile.extraKnockback : 0);
    let stunDuration = atk.config.stunDuration + (finisherProfile ? finisherProfile.extraStun : 0);

    if (atk.isBreaker) {
      damage = Math.round(damage * COMBAT_CONFIG.combo.breakerDamageMultiplier);
      knockback += 2.5;
    }
    if (atk.isCounter) {
      damage = Math.round(damage * COMBAT_CONFIG.counter.damageMultiplier);
      knockback += COMBAT_CONFIG.counter.bonusKnockback;
      stunDuration += COMBAT_CONFIG.counter.bonusStun;
    }

    return {
      attackInstanceId: atk.attackInstanceId,
      attackerId: fighter.id,
      attackerTeam: fighter.team,
      element: fighter.element,
      kind: 'melee',
      originX: fighter.x,
      originY: fighter.y,
      originZ: fighter.z,
      yaw: fighter.yaw,
      radius: atk.config.hitboxRadius + (finisherProfile ? 0.35 : 0) + (atk.isCounter ? 0.2 : 0),
      range: atk.config.range + (finisherProfile ? 0.35 : 0) + (atk.isCounter ? 0.25 : 0),
      cosArcThreshold: atk.config.cosArcThreshold,
      damage,
      knockback,
      stunDuration,
      isHeavy: atk.config.kind === 'heavy' || Boolean(atk.isCounter),
      isFinisher: atk.isFinisher,
      isCounter: atk.isCounter,
      isBreaker: atk.isBreaker,
      finisherLabel: atk.isCounter ? 'COUNTERSTRIKE' : finisherProfile?.label ?? (atk.isBreaker ? 'BREAKER' : undefined),
      hitTargetIds: atk.hitTargetIds,
    };
  },
};
