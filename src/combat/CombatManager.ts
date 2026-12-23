import { COMBAT_CONFIG } from './CombatConfig.ts';
import { AttackManager } from './AttackManager.ts';
import { BlockingSystem } from './BlockingSystem.ts';
import { ComboSystem } from './ComboSystem.ts';
import { CooldownManager } from './CooldownManager.ts';
import { DamageSystem } from './DamageSystem.ts';
import { DodgeSystem } from './DodgeSystem.ts';
import { EnergySystem } from './EnergySystem.ts';
import { HealthSystem } from './HealthSystem.ts';
import { HitDetection } from './HitDetection.ts';
import { KnockbackSystem } from './KnockbackSystem.ts';
import { StunSystem } from './StunSystem.ts';
import type {
  AttackHitbox,
  CombatFighter,
  DamageEvent,
  TeamId,
} from './CombatTypes.ts';
import type { ElementId } from '../core/types.ts';

export function createCombatFighter(
  id: string,
  team: TeamId,
  name: string,
  element: ElementId,
): CombatFighter {
  return {
    id,
    team,
    name,
    element,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    grounded: true,
    hp: COMBAT_CONFIG.health.maxHp,
    maxHp: COMBAT_CONFIG.health.maxHp,
    energy: COMBAT_CONFIG.energy.maxEnergy,
    maxEnergy: COMBAT_CONFIG.energy.maxEnergy,
    energyRegenDelay: 0,
    actionState: 'idle',
    lastHitReaction: null,
    isBlocking: false,
    isInvulnerable: false,
    iframeTimer: 0,
    dodgeTimer: 0,
    dodgeRecoveryTimer: 0,
    perfectDodgeTimer: 0,
    perfectBlockTimer: 0,
    perfectBlockCooldown: 0,
    counterWindowTimer: 0,
    abilityRecoveryTimer: 0,
    stunTimer: 0,
    stunRecoveryTimer: 0,
    hitReactionTimer: 0,
    knockbackTimer: 0,
    landTimer: 0,
    castTimer: 0,
    shieldTimer: 0,
    shieldAmount: 0,
    castingSlot: null,
    castingAbilityId: null,
    castingTimer: 0,
    castingTotal: 0,
    castAimYaw: 0,
    castInterruptedTimer: 0,
    moveSpeedScale: 1,
    slowTimer: 0,
    prisonTimer: 0,
    mistTimer: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    knockbackVz: 0,
    cooldowns: {
      attack: 0,
      dodge: 0,
      abilities: { Q: 0, E: 0, R: 0, F: 0 },
    },
    combo: {
      stage: 0,
      windowTimer: 0,
      totalHits: 0,
      maxCombo: 0,
      lastFinisherElement: null,
      finisherFlashTimer: 0,
      routeLabel: null,
      routeTimer: 0,
    },
    activeAttack: null,
    damageDealt: 0,
    damageTaken: 0,
    abilitiesCast: 0,
    hitsLanded: 0,
    perfectBlocks: 0,
    perfectDodges: 0,
    countersLanded: 0,
    trapCooldown: 0,
    decoyCooldown: 0,
    burnDps: 0,
    burnTimer: 0,
    awakeningMeter: 0,
    awakenedActive: false,
    awakenedTimer: 0,
    awakenedDuration: 0,
    ultimateMeter: 0,
    ultimateId: null,
    ultimatePhase: 'none',
    ultimateTimer: 0,
    ultimateHitApplied: false,
    ultimateTickAccum: 0,
  };
}

export class CombatManager {
  private fighters = new Map<string, CombatFighter>();
  private externalHitboxes: AttackHitbox[] = [];
  private nextInstanceId = 10000;

  registerFighter(fighter: CombatFighter): void {
    this.fighters.set(fighter.id, fighter);
  }

  clearHitboxes(): void {
    this.externalHitboxes = [];
  }

  allocateAttackInstanceId(): number {
    return this.nextInstanceId++;
  }

  resetFighter(fighter: CombatFighter, element: ElementId, x: number, z: number, yaw: number): void {
    fighter.element = element;
    fighter.x = x;
    fighter.y = 0;
    fighter.z = z;
    fighter.yaw = yaw;
    fighter.grounded = true;
    fighter.actionState = 'idle';
    fighter.lastHitReaction = null;
    fighter.isBlocking = false;
    fighter.isInvulnerable = false;
    fighter.iframeTimer = 0;
    fighter.dodgeTimer = 0;
    fighter.dodgeRecoveryTimer = 0;
    fighter.perfectDodgeTimer = 0;
    fighter.perfectBlockTimer = 0;
    fighter.perfectBlockCooldown = 0;
    fighter.counterWindowTimer = 0;
    fighter.abilityRecoveryTimer = 0;
    fighter.stunTimer = 0;
    fighter.stunRecoveryTimer = 0;
    fighter.hitReactionTimer = 0;
    fighter.knockbackTimer = 0;
    fighter.landTimer = 0;
    fighter.castTimer = 0;
    fighter.shieldTimer = 0;
    fighter.shieldAmount = 0;
    fighter.castingSlot = null;
    fighter.castingAbilityId = null;
    fighter.castingTimer = 0;
    fighter.castingTotal = 0;
    fighter.castAimYaw = yaw;
    fighter.castInterruptedTimer = 0;
    fighter.moveSpeedScale = 1;
    fighter.slowTimer = 0;
    fighter.prisonTimer = 0;
    fighter.mistTimer = 0;
    fighter.knockbackVx = 0;
    fighter.knockbackVy = 0;
    fighter.knockbackVz = 0;
    fighter.activeAttack = null;
    fighter.damageDealt = 0;
    fighter.damageTaken = 0;
    fighter.abilitiesCast = 0;
    fighter.hitsLanded = 0;
    fighter.perfectBlocks = 0;
    fighter.perfectDodges = 0;
    fighter.countersLanded = 0;
    fighter.trapCooldown = 0;
    fighter.decoyCooldown = 0;
    fighter.burnDps = 0;
    fighter.burnTimer = 0;
    fighter.awakeningMeter = 0;
    fighter.awakenedActive = false;
    fighter.awakenedTimer = 0;
    fighter.awakenedDuration = 0;
    fighter.ultimateMeter = 0;
    fighter.ultimateId = null;
    fighter.ultimatePhase = 'none';
    fighter.ultimateTimer = 0;
    fighter.ultimateHitApplied = false;
    fighter.ultimateTickAccum = 0;
    fighter.lastChargeTargetId = undefined;
    fighter.lastChargeTimestamp = 0;
    fighter.lastChargeStreak = 0;

    HealthSystem.reset(fighter);
    EnergySystem.reset(fighter);
    CooldownManager.reset(fighter);
    ComboSystem.reset(fighter);
  }

  queueAbilityHitbox(hitbox: AttackHitbox): void {
    this.externalHitboxes.push(hitbox);
  }

  step(dt: number, trainingMode = false): DamageEvent[] {
    const events: DamageEvent[] = [];
    const list = Array.from(this.fighters.values());
    const meleeHitboxes: AttackHitbox[] = [];

    for (const f of list) {
      if (f.hp <= 0) {
        f.actionState = 'ko';
        f.castingSlot = null;
        f.castingAbilityId = null;
        f.castingTimer = 0;
        KnockbackSystem.tick(f, dt);
        continue;
      }

      CooldownManager.tick(f, dt);
      DodgeSystem.tick(f, dt);
      BlockingSystem.tick(f, dt);
      StunSystem.tick(f, dt);
      ComboSystem.tick(f, dt);
      EnergySystem.tick(f, dt, trainingMode && f.team === 'team_a');
      KnockbackSystem.tick(f, dt);

      if (f.counterWindowTimer > 0) f.counterWindowTimer = Math.max(0, f.counterWindowTimer - dt);
      if (f.abilityRecoveryTimer > 0) f.abilityRecoveryTimer = Math.max(0, f.abilityRecoveryTimer - dt);
      if (f.landTimer > 0) f.landTimer = Math.max(0, f.landTimer - dt);
      if (f.castTimer > 0) f.castTimer = Math.max(0, f.castTimer - dt);
      if (f.castInterruptedTimer > 0) f.castInterruptedTimer = Math.max(0, f.castInterruptedTimer - dt);
      if (f.slowTimer > 0) {
        f.slowTimer = Math.max(0, f.slowTimer - dt);
        if (f.slowTimer === 0 && f.prisonTimer === 0) f.moveSpeedScale = 1;
      }
      if (f.prisonTimer > 0) {
        f.prisonTimer = Math.max(0, f.prisonTimer - dt);
        if (f.prisonTimer === 0 && f.slowTimer === 0) f.moveSpeedScale = 1;
      }
      if (f.mistTimer > 0) f.mistTimer = Math.max(0, f.mistTimer - dt);
      if ((f.trapCooldown ?? 0) > 0) f.trapCooldown = Math.max(0, (f.trapCooldown ?? 0) - dt);
      if ((f.decoyCooldown ?? 0) > 0) f.decoyCooldown = Math.max(0, (f.decoyCooldown ?? 0) - dt);
      if ((f.burnTimer ?? 0) > 0 && (f.burnDps ?? 0) > 0) {
        HealthSystem.applyDamage(f, (f.burnDps ?? 0) * dt);
        f.burnTimer = Math.max(0, (f.burnTimer ?? 0) - dt);
        if (f.burnTimer === 0) f.burnDps = 0;
      }

      if (f.shieldTimer > 0) {
        f.shieldTimer = Math.max(0, f.shieldTimer - dt);
        if (f.shieldTimer === 0) f.shieldAmount = 0;
      }

      if (trainingMode && f.team === 'team_b') {
        HealthSystem.tickTrainingRegen(f, dt);
      }

      if (f.isBlocking && !BlockingSystem.canBlock(f)) {
        f.isBlocking = false;
        f.perfectBlockTimer = 0;
      }

      const activeMelee = AttackManager.tick(f, dt);
      if (activeMelee) {
        meleeHitboxes.push(activeMelee);
      }
    }

    const allHitboxes = [...meleeHitboxes, ...this.externalHitboxes];
    for (const hb of allHitboxes) {
      const attacker = this.fighters.get(hb.attackerId);
      const hits = HitDetection.collectValidHits(hb, list);
      for (const target of hits) {
        events.push(DamageSystem.resolveHit(hb, target, attacker));
      }
    }

    this.externalHitboxes = [];
    return events;
  }

  evaluateSingleHitbox(hitbox: AttackHitbox): DamageEvent[] {
    const list = Array.from(this.fighters.values());
    const attacker = this.fighters.get(hitbox.attackerId);
    const hits = HitDetection.collectValidHits(hitbox, list);
    return hits.map((target) => DamageSystem.resolveHit(hitbox, target, attacker));
  }
}
