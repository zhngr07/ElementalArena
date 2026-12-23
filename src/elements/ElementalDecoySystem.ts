import { EVOLUTION_CONFIG } from '../combat/EvolutionConfig.ts';
import type { CombatFighter, TeamId } from '../combat/CombatTypes.ts';
import { EnergySystem } from '../combat/EnergySystem.ts';
import { StunSystem } from '../combat/StunSystem.ts';
import type { ElementId } from '../core/types.ts';
import { clampPointToArena } from '../physics/ArenaBounds.ts';

export interface ActiveDecoy {
  id: number;
  ownerId: string;
  ownerTeam: TeamId;
  element: ElementId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  life: number;
  maxLife: number;
}

/**
 * ElementalDecoySystem manages short-lived tactical illusions for mind games.
 * Decoys never deal real damage, never run combat AI, are visually translucent,
 * and strictly enforce per-player and global caps.
 */
export class ElementalDecoySystem {
  private decoys: ActiveDecoy[] = [];
  private nextId = 80000;

  clear(): number[] {
    const ids = this.decoys.map((d) => d.id);
    this.decoys = [];
    return ids;
  }

  getActiveDecoys(): readonly ActiveDecoy[] {
    return this.decoys;
  }

  spawnDecoy(
    caster: CombatFighter,
    aimYaw: number,
  ): { ok: boolean; reason?: 'dead' | 'stunned' | 'cooldown' | 'energy'; decoy?: ActiveDecoy; evictedId?: number } {
    if (caster.hp <= 0) return { ok: false, reason: 'dead' };
    if (!StunSystem.canAct(caster) || caster.castingTimer > 0) return { ok: false, reason: 'stunned' };
    if ((caster.decoyCooldown ?? 0) > 0) return { ok: false, reason: 'cooldown' };

    const cfg = EVOLUTION_CONFIG.decoys[caster.element];
    if (!EnergySystem.canAfford(caster, cfg.energyCost)) return { ok: false, reason: 'energy' };
    EnergySystem.consume(caster, cfg.energyCost);
    caster.decoyCooldown = cfg.cooldown;

    let evictedId: number | undefined;
    const mine = this.decoys.filter((d) => d.ownerId === caster.id);
    if (mine.length >= cfg.maxActivePerPlayer) {
      evictedId = mine[0].id;
      this.decoys = this.decoys.filter((d) => d.id !== mine[0].id);
    }

    if (this.decoys.length >= EVOLUTION_CONFIG.decoys.globalMaxActive) {
      const oldest = this.decoys.shift();
      if (oldest) evictedId = oldest.id;
    }

    // Offset perpendicularly so caster and decoy visually split
    const sideYaw = aimYaw + Math.PI * 0.5;
    const sx = caster.x + Math.sin(sideYaw) * cfg.spawnOffset;
    const sz = caster.z + Math.cos(sideYaw) * cfg.spawnOffset;
    const clamped = clampPointToArena(sx, sz, 1.2);

    const decoy: ActiveDecoy = {
      id: this.nextId++,
      ownerId: caster.id,
      ownerTeam: caster.team,
      element: caster.element,
      x: clamped.x,
      z: clamped.z,
      vx: Math.sin(aimYaw) * cfg.driftSpeed,
      vz: Math.cos(aimYaw) * cfg.driftSpeed,
      yaw: aimYaw,
      life: cfg.duration,
      maxLife: cfg.duration,
    };
    this.decoys.push(decoy);
    return { ok: true, decoy, evictedId };
  }

  step(dt: number): ActiveDecoy[] {
    const expired: ActiveDecoy[] = [];
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.life -= dt;
      if (d.life <= 0) {
        expired.push({ ...d });
        this.decoys.splice(i, 1);
        continue;
      }

      const next = clampPointToArena(d.x + d.vx * dt, d.z + d.vz * dt, 1.2);
      d.x = next.x;
      d.z = next.z;
      const decay = Math.exp(-0.45 * dt);
      d.vx *= decay;
      d.vz *= decay;
    }
    return expired;
  }
}
