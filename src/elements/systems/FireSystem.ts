import type { ActiveElementalInstance } from '../ElementalTypes.ts';
import { createBaseElementalInstance, type ElementSystemSpawnArgs } from './BaseElementSystem.ts';

export const FireSystem = {
  spawn(args: ElementSystemSpawnArgs): ActiveElementalInstance {
    const inst = createBaseElementalInstance(args);
    const { ability, caster, aimYaw } = args;
    const fwdX = Math.sin(aimYaw);
    const fwdZ = Math.cos(aimYaw);

    if (ability.id === 'fireball') {
      // Slightly elevated orb trajectory
      inst.y = caster.y + 1.32;
      inst.hitbox.originY = inst.y;
    } else if (ability.id === 'flame_wave') {
      inst.y = 0.06;
      inst.hitbox.originY = 0.7;
    } else if (ability.id === 'fire_dash') {
      caster.knockbackVx = fwdX * ability.speed;
      caster.knockbackVz = fwdZ * ability.speed;
      caster.iframeTimer = Math.max(caster.iframeTimer, 0.28);
      caster.isInvulnerable = true;
      inst.followOwner = true;
      inst.vx = 0;
      inst.vz = 0;
    } else if (ability.id === 'inferno') {
      inst.x = caster.x;
      inst.y = 0.06;
      inst.z = caster.z;
      inst.hitbox.originX = caster.x;
      inst.hitbox.originY = 1.0;
      inst.hitbox.originZ = caster.z;
    }

    return inst;
  },
};
