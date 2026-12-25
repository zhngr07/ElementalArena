import {
  BOSS_REGISTRY,
  evaluateBossPhase,
  pickBossAttackPattern,
  type BossAttackPattern,
  type BossDefinition,
  type BossId,
  type BossPhaseDefinition,
} from '../../shared/bosses.ts';
import type { ElementId } from '../core/types.ts';

export interface ActiveBossTelegraph {
  id: number;
  patternId: string;
  patternName: string;
  kind: BossAttackPattern['kind'];
  element: ElementId;
  x: number;
  z: number;
  radius: number;
  elapsed: number;
  duration: number;
  damage: number;
  knockbackForce: number;
  detonated: boolean;
}

export interface BossStepOutput {
  phaseChangedTo: BossPhaseDefinition | null;
  telegraphsSpawned: ActiveBossTelegraph[];
  detonations: Array<{
    telegraph: ActiveBossTelegraph;
    hitPlayer: boolean;
    damageApplied: number;
  }>;
  desiredMoveX: number;
  desiredMoveZ: number;
  desiredYaw: number;
  activeTelegraphs: ActiveBossTelegraph[];
}

/**
 * Pure decoupled PvE Boss Encounter controller.
 * Manages phase transitions (100% -> 60% -> 30%), telegraphed attack patterns,
 * fair dodge/jump counterplay, and movement intent without replacing existing 1v1 AI.
 */
export class BossEncounterSystem {
  readonly boss: BossDefinition;
  currentPhase: BossPhaseDefinition;
  private attackCooldownTimer = 2.0;
  private nextTelegraphId = 1;
  private patternSeed = 1;
  private telegraphs: ActiveBossTelegraph[] = [];
  private elapsed = 0;

  constructor(bossId: BossId) {
    this.boss = BOSS_REGISTRY[bossId];
    this.currentPhase = this.boss.phases[0];
  }

  reset(): void {
    this.currentPhase = this.boss.phases[0];
    this.attackCooldownTimer = 1.8;
    this.nextTelegraphId = 1;
    this.patternSeed = 1;
    this.telegraphs = [];
    this.elapsed = 0;
  }

  getActiveTelegraphs(): ActiveBossTelegraph[] {
    return this.telegraphs;
  }

  getCurrentBanner(): { active: boolean; text: string; progress: number; element: ElementId } | null {
    const active = this.telegraphs.find((t) => !t.detonated);
    if (!active) return null;
    return {
      active: true,
      text: active.patternName,
      progress: Math.max(0, Math.min(1, active.elapsed / Math.max(0.01, active.duration))),
      element: active.element,
    };
  }

  step(args: {
    dt: number;
    bossHp: number;
    bossX: number;
    bossZ: number;
    playerX: number;
    playerZ: number;
    playerY: number;
    playerInvulnerable: boolean;
    playerBlocking: boolean;
  }): BossStepOutput {
    const { dt, bossHp, bossX, bossZ, playerX, playerZ, playerY, playerInvulnerable, playerBlocking } = args;
    this.elapsed += dt;

    let phaseChangedTo: BossPhaseDefinition | null = null;
    const evaluated = evaluateBossPhase(this.boss, bossHp);
    if (evaluated.phase !== this.currentPhase.phase) {
      this.currentPhase = evaluated;
      phaseChangedTo = evaluated;
      // Short dramatic breath on phase change before next attack
      this.attackCooldownTimer = Math.min(this.attackCooldownTimer, 1.4);
    }

    const dx = playerX - bossX;
    const dz = playerZ - bossZ;
    const dist = Math.hypot(dx, dz) || 0.001;
    const desiredYaw = Math.atan2(dx, dz);

    // Boss movement intent: stalk player to mid-range, pause slightly while channeling big slams
    const channeling = this.telegraphs.some((t) => !t.detonated);
    let desiredMoveX = 0;
    let desiredMoveZ = 0;
    const preferredRange = this.boss.primaryElement === 'earth' ? 4.4 : 6.8;
    if (!channeling && dist > preferredRange) {
      const speedFactor = this.currentPhase.speedMultiplier;
      desiredMoveX = (dx / dist) * speedFactor;
      desiredMoveZ = (dz / dist) * speedFactor;
    }

    // Spawn new telegraphed attack when cooldown ready
    const telegraphsSpawned: ActiveBossTelegraph[] = [];
    this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
    if (bossHp > 0 && this.attackCooldownTimer <= 0) {
      const pattern = pickBossAttackPattern(
        this.boss,
        this.currentPhase.phase,
        dist,
        this.patternSeed + Math.floor(this.elapsed * 7),
      );
      this.patternSeed += 3;

      const created = this.spawnPatternTelegraphs(pattern, bossX, bossZ, playerX, playerZ);
      telegraphsSpawned.push(...created);
      this.telegraphs.push(...created);
      this.attackCooldownTimer = pattern.cooldownSeconds * this.currentPhase.cooldownMultiplier;
    }

    // Advance active telegraphs and evaluate detonations
    const detonations: BossStepOutput['detonations'] = [];
    const remaining: ActiveBossTelegraph[] = [];

    for (const tg of this.telegraphs) {
      tg.elapsed += dt;
      if (!tg.detonated && tg.elapsed >= tg.duration) {
        tg.detonated = true;
        const pDist = Math.hypot(playerX - tg.x, playerZ - tg.z);
        const canJumpOverRing = tg.kind === 'cataclysm_ring' && playerY > 1.15;
        const inHitZone = pDist <= tg.radius && !canJumpOverRing;
        let hitPlayer = false;
        let damageApplied = 0;

        if (inHitZone && !playerInvulnerable) {
          hitPlayer = true;
          const raw = tg.damage * this.currentPhase.damageMultiplier;
          damageApplied = Math.round(playerBlocking ? raw * 0.42 : raw);
        }
        detonations.push({ telegraph: tg, hitPlayer, damageApplied });
      }
      // Keep briefly for visual linger then prune
      if (tg.elapsed < tg.duration + 0.35) {
        remaining.push(tg);
      }
    }

    this.telegraphs = remaining;

    return {
      phaseChangedTo,
      telegraphsSpawned,
      detonations,
      desiredMoveX,
      desiredMoveZ,
      desiredYaw,
      activeTelegraphs: this.telegraphs,
    };
  }

  private spawnPatternTelegraphs(
    pattern: BossAttackPattern,
    bossX: number,
    bossZ: number,
    playerX: number,
    playerZ: number,
  ): ActiveBossTelegraph[] {
    const out: ActiveBossTelegraph[] = [];
    const make = (x: number, z: number, radius = pattern.activeRadius, delayOffset = 0): ActiveBossTelegraph => ({
      id: this.nextTelegraphId++,
      patternId: pattern.id,
      patternName: pattern.name,
      kind: pattern.kind,
      element: pattern.element,
      x,
      z,
      radius,
      elapsed: -delayOffset,
      duration: pattern.telegraphSeconds,
      damage: pattern.damage,
      knockbackForce: pattern.knockbackForce,
      detonated: false,
    });

    if (pattern.kind === 'ground_slam' || pattern.kind === 'cataclysm_ring') {
      out.push(make(bossX, bossZ));
    } else if (pattern.kind === 'hazard_meteors') {
      // One directly on player + two flanking strike zones
      out.push(make(playerX, playerZ, pattern.activeRadius, 0));
      out.push(make(playerX + 4.4, playerZ - 2.6, pattern.activeRadius * 0.9, 0.25));
      out.push(make(playerX - 4.2, playerZ + 2.8, pattern.activeRadius * 0.9, 0.5));
    } else {
      // wave_barrage or gust_sweep: three forward telegraph orbs leading toward player
      const dx = playerX - bossX;
      const dz = playerZ - bossZ;
      const baseAngle = Math.atan2(dx, dz);
      for (const offset of [-0.28, 0, 0.28]) {
        const ang = baseAngle + offset;
        const reach = 7.2;
        out.push(make(bossX + Math.sin(ang) * reach, bossZ + Math.cos(ang) * reach, pattern.activeRadius, Math.abs(offset) * 0.4));
      }
    }
    return out;
  }
}
