import { COMBAT_CONFIG } from './CombatConfig.ts';
import { BlockingSystem } from './BlockingSystem.ts';
import { ComboSystem } from './ComboSystem.ts';
import { HealthSystem } from './HealthSystem.ts';
import { KnockbackSystem } from './KnockbackSystem.ts';
import { StunSystem } from './StunSystem.ts';
import type { AttackHitbox, CombatFighter, DamageEvent } from './CombatTypes.ts';
import type { HitReactionType } from '../core/types.ts';

export const DamageSystem = {
  resolveHit(
    hitbox: AttackHitbox,
    target: CombatFighter,
    attacker?: CombatFighter,
  ): DamageEvent {
    // 1. Defeated or team/self guard
    if (target.hp <= 0 || target.team === hitbox.attackerTeam || target.id === hitbox.attackerId) {
      return {
        attackerId: hitbox.attackerId,
        targetId: target.id,
        element: hitbox.element,
        rawDamage: hitbox.damage,
        appliedDamage: 0,
        shieldAbsorbed: 0,
        blocked: false,
        guardBroken: false,
        dodged: false,
        isHeavy: hitbox.isHeavy,
        isFinisher: hitbox.isFinisher,
        finisherLabel: hitbox.finisherLabel,
        stunApplied: 0,
        knockbackX: 0,
        knockbackY: 0,
        knockbackZ: 0,
        heavyKnockback: false,
        causedKO: false,
        hitX: target.x,
        hitY: target.y + 1.15,
        hitZ: target.z,
      };
    }

    // 2. Dodge i-frames + Perfect Dodge check
    if (target.isInvulnerable || target.iframeTimer > 0) {
      const perfectDodge = target.perfectDodgeTimer > 0;
      if (perfectDodge) {
        target.perfectDodgeTimer = 0;
        target.counterWindowTimer = COMBAT_CONFIG.counter.windowDuration;
        target.perfectDodges += 1;
        target.energy = Math.min(
          target.maxEnergy,
          target.energy + COMBAT_CONFIG.dodge.perfectEnergyReward,
        );
      }

      return {
        attackerId: hitbox.attackerId,
        targetId: target.id,
        element: hitbox.element,
        rawDamage: hitbox.damage,
        appliedDamage: 0,
        shieldAbsorbed: 0,
        blocked: false,
        guardBroken: false,
        dodged: true,
        perfectDodge,
        isHeavy: hitbox.isHeavy,
        isFinisher: hitbox.isFinisher,
        finisherLabel: hitbox.finisherLabel,
        stunApplied: 0,
        knockbackX: 0,
        knockbackY: 0,
        knockbackZ: 0,
        heavyKnockback: false,
        causedKO: false,
        hitX: target.x,
        hitY: target.y + 1.15,
        hitZ: target.z,
      };
    }

    // 3. Blocking & Perfect Block mitigation
    let remainingDamage = hitbox.damage;
    let blocked = false;
    let perfectBlock = false;
    let guardBroken = false;

    if (target.isBlocking && BlockingSystem.canBlock(target)) {
      blocked = true;
      const extraDrain = hitbox.isBreaker ? COMBAT_CONFIG.combo.breakerGuardDrainBonus : 0;
      const blockRes = BlockingSystem.resolveBlockedHit(target, hitbox.damage, extraDrain);
      remainingDamage = blockRes.mitigatedDamage;
      guardBroken = blockRes.guardBroken;
      perfectBlock = blockRes.perfectBlock;

      if (perfectBlock && attacker && hitbox.kind === 'melee') {
        attacker.hitReactionTimer = Math.max(attacker.hitReactionTimer, 0.24);
        attacker.activeAttack = null;
      }
    }

    // 4. Elemental shield ward absorption
    let shieldAbsorbed = 0;
    if (!perfectBlock && target.shieldTimer > 0 && target.shieldAmount > 0) {
      shieldAbsorbed = Math.min(target.shieldAmount, remainingDamage);
      target.shieldAmount -= shieldAbsorbed;
      remainingDamage -= shieldAbsorbed;
      if (target.shieldAmount <= 0) {
        target.shieldTimer = 0;
      }
    }

    // 5. Apply final health loss
    const { applied, causedKO } = perfectBlock
      ? { applied: 0, causedKO: false }
      : HealthSystem.applyDamage(target, remainingDamage);

    if (attacker && (!blocked || applied > 0)) {
      attacker.damageDealt += applied;
      if (!blocked) {
        attacker.hitsLanded += 1;
        if (hitbox.isCounter) {
          attacker.countersLanded += 1;
        }
        ComboSystem.registerHit(attacker, hitbox.isFinisher);
      }
    }

    // 6. Compute knockback vector
    let dirX = target.x - hitbox.originX;
    let dirZ = target.z - hitbox.originZ;
    if (Math.hypot(dirX, dirZ) < 0.05) {
      dirX = Math.sin(hitbox.yaw);
      dirZ = Math.cos(hitbox.yaw);
    }

    const kb = perfectBlock
      ? { kbX: 0, kbY: 0, kbZ: 0, heavy: false }
      : KnockbackSystem.applyKnockback(
          target,
          dirX,
          dirZ,
          hitbox.knockback,
          blocked && !guardBroken,
        );

    // 7. Apply stun & typed hit reaction if not cleanly blocked
    let stunApplied = 0;
    let hitReaction: HitReactionType | undefined;
    if (!blocked && !causedKO && applied > 0) {
      stunApplied = hitbox.stunDuration;
      const isElemental = hitbox.kind !== 'melee';
      hitReaction = kb.heavy
        ? 'knockback'
        : stunApplied >= 0.28
          ? 'stun'
          : isElemental
            ? 'elemental_hit'
            : hitbox.isHeavy
              ? 'heavy_hit'
              : 'light_hit';
      target.lastHitReaction = hitReaction;
      StunSystem.applyStun(target, stunApplied, kb.heavy);
    } else if (guardBroken) {
      hitReaction = 'stun';
      target.lastHitReaction = 'stun';
    }

    return {
      attackerId: hitbox.attackerId,
      targetId: target.id,
      element: hitbox.element,
      rawDamage: hitbox.damage,
      appliedDamage: applied,
      shieldAbsorbed,
      blocked,
      perfectBlock,
      guardBroken,
      dodged: false,
      isCounter: hitbox.isCounter,
      isHeavy: hitbox.isHeavy,
      isFinisher: hitbox.isFinisher,
      finisherLabel: hitbox.finisherLabel,
      hitReaction,
      stunApplied,
      knockbackX: kb.kbX,
      knockbackY: kb.kbY,
      knockbackZ: kb.kbZ,
      heavyKnockback: kb.heavy,
      causedKO,
      hitX: target.x,
      hitY: target.y + 1.15,
      hitZ: target.z,
    };
  },
};
