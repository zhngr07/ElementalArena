import * as THREE from 'three';
import { FIGHTER_HEIGHT, FIGHTER_RADIUS } from '../core/Constants.ts';
import type { AttackHitbox, CombatFighter } from './CombatTypes.ts';

const _attackerSphere = new THREE.Sphere();
const _targetBox = new THREE.Box3();
const _targetMin = new THREE.Vector3();
const _targetMax = new THREE.Vector3();
const _closestPt = new THREE.Vector3();
const _sphereCenter = new THREE.Vector3();

export const HitDetection = {
  /**
   * Builds a Three.js spatial target bounding box representing a fighter's torso & limbs.
   */
  getFighterBoundingBox(fighter: CombatFighter, outBox = _targetBox): THREE.Box3 {
    _targetMin.set(fighter.x - FIGHTER_RADIUS, fighter.y, fighter.z - FIGHTER_RADIUS);
    _targetMax.set(fighter.x + FIGHTER_RADIUS, fighter.y + FIGHTER_HEIGHT, fighter.z + FIGHTER_RADIUS);
    return outBox.set(_targetMin, _targetMax);
  },

  /**
   * Validates whether a hitbox strikes a target fighter:
   * - Excludes self and same-team targets
   * - Excludes already-hit targets for this attack instance (1 damage event per hit)
   * - Validates 3D Three.js Sphere-Box3 intersection + optional directional forward arc
   */
  testHitboxAgainstFighter(hitbox: AttackHitbox, target: CombatFighter): boolean {
    if (target.hp <= 0) return false;
    if (target.id === hitbox.attackerId || target.team === hitbox.attackerTeam) return false;
    if (hitbox.hitTargetIds.has(target.id)) return false;

    const targetBox = this.getFighterBoundingBox(target);

    if (hitbox.kind === 'melee') {
      // Swept melee reach cylinder/sphere from attacker facing direction
      const fwdX = Math.sin(hitbox.yaw);
      const fwdZ = Math.cos(hitbox.yaw);

      // Sphere centered halfway along weapon reach for generous yet accurate 3D contact
      const centerDist = Math.max(0.5, hitbox.range - hitbox.radius * 0.65);
      _sphereCenter.set(
        hitbox.originX + fwdX * centerDist,
        hitbox.originY + 1.05,
        hitbox.originZ + fwdZ * centerDist,
      );
      _attackerSphere.set(_sphereCenter, hitbox.radius + 0.35);

      // Also verify fighter distance & forward facing arc
      const dx = target.x - hitbox.originX;
      const dz = target.z - hitbox.originZ;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > hitbox.range + FIGHTER_RADIUS) return false;
      if (Math.abs(target.y - hitbox.originY) > 2.2) return false;

      if (horizDist > 0.05) {
        const dot = (dx / horizDist) * fwdX + (dz / horizDist) * fwdZ;
        if (dot < hitbox.cosArcThreshold) return false;
      }

      // Confirm 3D spatial overlap or close-quarters contact
      targetBox.clampPoint(_attackerSphere.center, _closestPt);
      const distSq = _closestPt.distanceToSquared(_attackerSphere.center);
      return distSq <= (_attackerSphere.radius + FIGHTER_RADIUS * 0.6) ** 2;
    }

    // Projectile, AoE Wave, Pillar, Dash, or Nova 3D Sphere vs Fighter Box3 intersection
    _sphereCenter.set(hitbox.originX, hitbox.originY, hitbox.originZ);
    _attackerSphere.set(_sphereCenter, hitbox.radius);
    if (!targetBox.intersectsSphere(_attackerSphere)) {
      return false;
    }

    // Optional forward arc filter for directional waves
    if (hitbox.cosArcThreshold > -0.95) {
      const dx = target.x - hitbox.originX;
      const dz = target.z - hitbox.originZ;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > 0.1) {
        const fwdX = Math.sin(hitbox.yaw);
        const fwdZ = Math.cos(hitbox.yaw);
        const dot = (dx / horizDist) * fwdX + (dz / horizDist) * fwdZ;
        if (dot < hitbox.cosArcThreshold) return false;
      }
    }

    return true;
  },

  /**
   * Evaluates one AttackHitbox against all candidate fighters and marks hit targets
   * so each valid hit triggers strictly one damage event regardless of frame rate.
   */
  collectValidHits(hitbox: AttackHitbox, fighters: CombatFighter[]): CombatFighter[] {
    const hits: CombatFighter[] = [];
    for (const candidate of fighters) {
      if (this.testHitboxAgainstFighter(hitbox, candidate)) {
        hitbox.hitTargetIds.add(candidate.id);
        hits.push(candidate);
      }
    }
    return hits;
  },
};
