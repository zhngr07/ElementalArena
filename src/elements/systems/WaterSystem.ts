import type { ActiveElementalInstance } from '../ElementalTypes.ts';
import { clampPointToArena } from '../../physics/ArenaBounds.ts';
import { createBaseElementalInstance, type ElementSystemSpawnArgs } from './BaseElementSystem.ts';

export const WaterSystem = {
  spawn(args: ElementSystemSpawnArgs): ActiveElementalInstance {
    const inst = createBaseElementalInstance(args);
    const { ability, caster, target, instanceId } = args;

    if (ability.id === 'water_projectile') {
      inst.y = caster.y + 1.28;
      inst.hitbox.originY = inst.y;
    } else if (ability.id === 'ice_spear') {
      inst.y = caster.y + 1.32;
      inst.hitbox.originY = inst.y;
    } else if (ability.id === 'water_shield') {
      caster.shieldTimer = ability.effectDuration;
      caster.shieldAmount = 160;
      inst.deflectsProjectiles = true;
      inst.canHit = false;
      inst.x = caster.x;
      inst.y = caster.y + 0.05;
      inst.z = caster.z;
    } else if (ability.id === 'ice_prison') {
      // Anchor ice crystal cage onto target if within reasonable range, else forward of caster
      let anchorX = caster.x + Math.sin(args.aimYaw) * 4.2;
      let anchorZ = caster.z + Math.cos(args.aimYaw) * 4.2;
      let trappedId: string | undefined;

      if (target && target.hp > 0) {
        const dist = Math.hypot(target.x - caster.x, target.z - caster.z);
        if (dist <= ability.radius + 3.5) {
          anchorX = target.x;
          anchorZ = target.z;
          trappedId = target.id;
        }
      }

      const clamped = clampPointToArena(anchorX, anchorZ, 2.6);
      inst.x = clamped.x;
      inst.y = 0.05;
      inst.z = clamped.z;
      inst.hitbox.originX = clamped.x;
      inst.hitbox.originY = 1.0;
      inst.hitbox.originZ = clamped.z;
      inst.hitbox.radius = 2.6;
      inst.hitbox.range = 2.6;
      inst.radius = 2.6;

      inst.obstacle = {
        id: `ice-prison-${instanceId}`,
        kind: 'ice_prison_ring',
        x: clamped.x,
        z: clamped.z,
        yaw: 0,
        halfWidth: 2.35,
        halfDepth: 2.35,
        radius: 2.35,
        height: 2.4,
        ownerTeam: caster.team,
        blocksOwner: false,
        prisonTargetId: trappedId,
        prisonRadius: 2.35,
      };
    }

    return inst;
  },
};
