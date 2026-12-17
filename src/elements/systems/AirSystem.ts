import type { ActiveElementalInstance } from '../ElementalTypes.ts';
import { createBaseElementalInstance, type ElementSystemSpawnArgs } from './BaseElementSystem.ts';

export const AirSystem = {
  spawn(args: ElementSystemSpawnArgs): ActiveElementalInstance {
    const inst = createBaseElementalInstance(args);
    const { ability, caster, aimYaw } = args;
    const fwdX = Math.sin(aimYaw);
    const fwdZ = Math.cos(aimYaw);

    if (ability.id === 'air_blast') {
      inst.y = caster.y + 1.3;
      inst.hitbox.originY = inst.y;
    } else if (ability.id === 'wind_dash') {
      caster.knockbackVx = fwdX * ability.speed;
      caster.knockbackVz = fwdZ * ability.speed;
      caster.iframeTimer = Math.max(caster.iframeTimer, 0.3);
      caster.isInvulnerable = true;
      inst.followOwner = true;
      inst.vx = 0;
      inst.vz = 0;
    } else if (ability.id === 'tornado') {
      inst.y = 0.05;
      inst.vortexPullStrength = 10.5;
      inst.hitbox.originY = 1.2;
    } else if (ability.id === 'wind_barrier') {
      caster.shieldTimer = ability.effectDuration;
      caster.shieldAmount = 120;
      inst.deflectsProjectiles = true;
      inst.x = caster.x;
      inst.y = caster.y + 0.05;
      inst.z = caster.z;
      inst.hitbox.originX = caster.x;
      inst.hitbox.originY = 1.0;
      inst.hitbox.originZ = caster.z;
    }

    return inst;
  },
};
