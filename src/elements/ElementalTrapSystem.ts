import { EVOLUTION_CONFIG, type TrapKind } from '../combat/EvolutionConfig.ts';
import type { CombatFighter, TeamId } from '../combat/CombatTypes.ts';
import { EnergySystem } from '../combat/EnergySystem.ts';
import { HealthSystem } from '../combat/HealthSystem.ts';
import { StunSystem } from '../combat/StunSystem.ts';
import type { ElementId } from '../core/types.ts';
import { clampPointToArena } from '../physics/ArenaBounds.ts';
import type { ActiveElementalInstance } from './ElementalTypes.ts';

export interface ActiveTrap {
  id: number;
  ownerId: string;
  ownerTeam: TeamId;
  element: ElementId;
  kind: TrapKind;
  x: number;
  z: number;
  radius: number;
  armTimer: number;
  armed: boolean;
  life: number;
  maxLife: number;
  hp: number;
  maxHp: number;
  triggered: boolean;
}

export interface TrapStepEvents {
  triggered: Array<{ trap: ActiveTrap; victimId: string; damage: number }>;
  destroyed: ActiveTrap[];
  expiredIds: number[];
}

export class ElementalTrapSystem {
  private traps: ActiveTrap[] = [];
  private nextId = 70000;

  clear(): number[] {
    const ids = this.traps.map((t) => t.id);
    this.traps = [];
    return ids;
  }

  getActiveTraps(): readonly ActiveTrap[] {
    return this.traps;
  }

  countForOwner(ownerId: string): number {
    return this.traps.filter((t) => t.ownerId === ownerId && !t.triggered && t.life > 0).length;
  }

  placeTrap(
    caster: CombatFighter,
    aimYaw: number,
  ): { ok: boolean; reason?: 'dead' | 'stunned' | 'cooldown' | 'energy'; trap?: ActiveTrap; evictedId?: number } {
    if (caster.hp <= 0) return { ok: false, reason: 'dead' };
    if (!StunSystem.canAct(caster) || caster.castingTimer > 0) return { ok: false, reason: 'stunned' };
    if ((caster.trapCooldown ?? 0) > 0) return { ok: false, reason: 'cooldown' };

    const cfg = EVOLUTION_CONFIG.traps[caster.element];
    if (!EnergySystem.canAfford(caster, cfg.energyCost)) return { ok: false, reason: 'energy' };
    EnergySystem.consume(caster, cfg.energyCost);
    caster.trapCooldown = cfg.cooldown;

    // Enforce per-player limit by replacing oldest trap owned by caster
    let evictedId: number | undefined;
    const mine = this.traps.filter((t) => t.ownerId === caster.id);
    if (mine.length >= cfg.maxActivePerPlayer) {
      const oldest = mine[0];
      evictedId = oldest.id;
      this.traps = this.traps.filter((t) => t.id !== oldest.id);
    }

    // Enforce global active trap cap
    if (this.traps.length >= EVOLUTION_CONFIG.traps.globalMaxActive) {
      const oldest = this.traps.shift();
      if (oldest) evictedId = oldest.id;
    }

    const tx = caster.x + Math.sin(aimYaw) * cfg.placementDistance;
    const tz = caster.z + Math.cos(aimYaw) * cfg.placementDistance;
    const clamped = clampPointToArena(tx, tz, 1.4);

    const trap: ActiveTrap = {
      id: this.nextId++,
      ownerId: caster.id,
      ownerTeam: caster.team,
      element: caster.element,
      kind: cfg.kind,
      x: clamped.x,
      z: clamped.z,
      radius: cfg.activationRadius,
      armTimer: cfg.armingDelay,
      armed: false,
      life: cfg.duration,
      maxLife: cfg.duration,
      hp: cfg.hp,
      maxHp: cfg.hp,
      triggered: false,
    };
    this.traps.push(trap);
    return { ok: true, trap, evictedId };
  }

  step(
    dt: number,
    fighters: CombatFighter[],
    activeInstances: readonly ActiveElementalInstance[],
  ): TrapStepEvents {
    const triggered: TrapStepEvents['triggered'] = [];
    const destroyed: ActiveTrap[] = [];
    const expiredIds: number[] = [];

    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      trap.life -= dt;
      if (trap.life <= 0) {
        expiredIds.push(trap.id);
        this.traps.splice(i, 1);
        continue;
      }

      if (!trap.armed) {
        trap.armTimer = Math.max(0, trap.armTimer - dt);
        if (trap.armTimer === 0) trap.armed = true;
      }

      // Counterplay: enemy elemental abilities can destroy armed or arming traps
      let broken = false;
      for (const inst of activeInstances) {
        if (inst.life <= 0 || !inst.canHit || inst.ownerTeam === trap.ownerTeam) continue;
        if (Math.hypot(inst.x - trap.x, inst.z - trap.z) <= inst.radius + trap.radius * 0.75) {
          trap.hp -= inst.hitbox.damage;
          if (trap.hp <= 0) {
            broken = true;
            break;
          }
        }
      }
      if (broken) {
        destroyed.push({ ...trap });
        this.traps.splice(i, 1);
        continue;
      }

      // Enemy fighter melee attack can also clear traps (clear counterplay!)
      for (const f of fighters) {
        if (f.hp <= 0 || f.team === trap.ownerTeam) continue;
        const atk = f.activeAttack;
        if (atk && atk.phase === 'active') {
          if (Math.hypot(f.x - trap.x, f.z - trap.z) <= atk.config.range + trap.radius * 0.5) {
            trap.hp -= atk.config.damage;
            if (trap.hp <= 0) {
              broken = true;
              break;
            }
          }
        }
      }
      if (broken) {
        destroyed.push({ ...trap });
        this.traps.splice(i, 1);
        continue;
      }

      if (!trap.armed) continue;

      // Activation on opposing grounded/low-altitude fighter entering trigger radius
      const cfg = EVOLUTION_CONFIG.traps[trap.element];
      for (const victim of fighters) {
        if (victim.hp <= 0 || victim.team === trap.ownerTeam || victim.isInvulnerable) continue;
        if (victim.y > 1.8) continue; // Jump counterplay!
        const dist = Math.hypot(victim.x - trap.x, victim.z - trap.z);
        if (dist <= trap.radius) {
          trap.triggered = true;
          const dmgRes = HealthSystem.applyDamage(victim, cfg.damage);
          const damage = dmgRes.applied;
          const owner = fighters.find((f) => f.id === trap.ownerId);
          if (owner) {
            owner.damageDealt += damage;
            owner.hitsLanded += 1;
          }
          victim.damageTaken += damage;

          // Apply knockback away from trap center
          const dx = victim.x - trap.x;
          const dz = victim.z - trap.z;
          const d = Math.hypot(dx, dz) || 1;
          const resist = victim.awakenedActive && victim.element === 'earth' ? 0.45 : 1.0;
          victim.knockbackVx += (dx / d) * cfg.knockback * resist;
          victim.knockbackVz += (dz / d) * cfg.knockback * resist;
          victim.knockbackTimer = Math.max(victim.knockbackTimer, 0.24);

          if (cfg.slowFactor && cfg.slowDuration) {
            victim.moveSpeedScale = Math.min(victim.moveSpeedScale, cfg.slowFactor);
            victim.slowTimer = Math.max(victim.slowTimer, cfg.slowDuration);
          }
          if (cfg.stunDuration) {
            StunSystem.applyStun(victim, cfg.stunDuration);
          }
          if (cfg.burnDps && cfg.burnDuration) {
            victim.burnDps = Math.max(victim.burnDps ?? 0, cfg.burnDps);
            victim.burnTimer = Math.max(victim.burnTimer ?? 0, cfg.burnDuration);
          }

          triggered.push({ trap: { ...trap }, victimId: victim.id, damage });
          this.traps.splice(i, 1);
          break;
        }
      }
    }

    return { triggered, destroyed, expiredIds };
  }
}
