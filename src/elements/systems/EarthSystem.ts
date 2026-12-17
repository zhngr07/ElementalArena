import type { ActiveElementalInstance } from '../ElementalTypes.ts';
import { clampPointToArena } from '../../physics/ArenaBounds.ts';
import { createBaseElementalInstance, type ElementSystemSpawnArgs } from './BaseElementSystem.ts';

export const EarthSystem = {
  spawn(args: ElementSystemSpawnArgs): ActiveElementalInstance {
    const inst = createBaseElementalInstance(args);
    const { ability, caster, aimYaw, instanceId } = args;
    const fwdX = Math.sin(aimYaw);
    const fwdZ = Math.cos(aimYaw);

    if (ability.id === 'rock_throw') {
      // Boulder emerges slightly upward with gentle arc
      inst.y = caster.y + 1.15;
      inst.vy = 1.8;
      inst.hitbox.originY = inst.y;
    } else if (ability.id === 'earth_wall') {
      const clamped = clampPointToArena(caster.x + fwdX * 3.3, caster.z + fwdZ * 3.3, 2.2);
      inst.x = clamped.x;
      inst.y = 0.04;
      inst.z = clamped.z;
      inst.hitbox.originX = clamped.x;
      inst.hitbox.originY = 1.0;
      inst.hitbox.originZ = clamped.z;
      inst.obstacle = {
        id: `earth-wall-${instanceId}`,
        kind: 'earth_wall',
        x: clamped.x,
        z: clamped.z,
        yaw: aimYaw,
        halfWidth: 2.15,
        halfDepth: 0.58,
        radius: 2.2,
        height: 2.8,
        ownerTeam: caster.team,
        blocksOwner: false,
      };
    } else if (ability.id === 'stone_spikes') {
      const clamped = clampPointToArena(caster.x + fwdX * 1.4, caster.z + fwdZ * 1.4, 1.5);
      inst.x = clamped.x;
      inst.y = 0.04;
      inst.z = clamped.z;
      inst.hitbox.originX = clamped.x;
      inst.hitbox.originY = 0.85;
      inst.hitbox.originZ = clamped.z;
    } else if (ability.id === 'earthquake') {
      inst.x = caster.x;
      inst.y = 0.05;
      inst.z = caster.z;
      inst.hitbox.originX = caster.x;
      inst.hitbox.originY = 1.0;
      inst.hitbox.originZ = caster.z;
    }

    return inst;
  },
};
