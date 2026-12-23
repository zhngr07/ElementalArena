import { getAbilityForSlot } from '../abilities/AbilityRegistry.ts';
import type { AbilityDefinition } from '../abilities/AbilityTypes.ts';
import { ComboSystem } from '../combat/ComboSystem.ts';
import type { CombatManager } from '../combat/CombatManager.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import type { AbilitySlot, DynamicObstacle, ElementId } from '../core/types.ts';
import { clampPointToArena } from '../physics/ArenaBounds.ts';
import { ElementalCollisionSystem } from './ElementalCollisionSystem.ts';
import { ElementalCooldownManager } from './ElementalCooldownManager.ts';
import { ElementalInteractionManager } from './ElementalInteractionManager.ts';
import { ElementalPhysics } from './ElementalPhysics.ts';
import { ElementalTerrainSystem } from './ElementalTerrainSystem.ts';
import { EnvironmentalReactionSystem } from './EnvironmentalReactionSystem.ts';
import type {
  ActiveElementalInstance,
  ElementalStepOutput,
  EnvironmentZone,
} from './ElementalTypes.ts';
import { AirSystem } from './systems/AirSystem.ts';
import { EarthSystem } from './systems/EarthSystem.ts';
import { FireSystem } from './systems/FireSystem.ts';
import { WaterSystem } from './systems/WaterSystem.ts';

export interface BeginCastResult {
  started: boolean;
  reason?: 'dead' | 'stunned' | 'casting' | 'cooldown' | 'energy';
  ability: AbilityDefinition;
  instantCompleted: boolean;
}

/**
 * ElementalAbilityManager orchestrates all 16 elemental abilities across
 * FireSystem, WaterSystem, EarthSystem, and AirSystem, including staged cast
 * windup + interruption, active effects, environment zones, and elemental combos.
 */
export class ElementalAbilityManager {
  private activeInstances: ActiveElementalInstance[] = [];
  private environmentZones: EnvironmentZone[] = [];
  private reactionSystem = new EnvironmentalReactionSystem();
  private nextInstanceId = 1;
  private nextZoneId = 50000;

  clear(): { removedInstanceIds: number[]; removedZoneIds: number[] } {
    const removedInstanceIds = this.activeInstances.map((i) => i.instanceId);
    const removedZoneIds = this.environmentZones.map((z) => z.id);
    this.activeInstances = [];
    this.environmentZones = [];
    this.reactionSystem.clear();
    return { removedInstanceIds, removedZoneIds };
  }

  injectExternalZone(zone: Omit<EnvironmentZone, 'id'>): EnvironmentZone {
    const created: EnvironmentZone = {
      id: this.nextZoneId++,
      ...zone,
    };
    this.environmentZones.push(created);
    return created;
  }

  getActiveInstances(): readonly ActiveElementalInstance[] {
    return this.activeInstances;
  }

  getEnvironmentZones(): readonly EnvironmentZone[] {
    return this.environmentZones;
  }

  getDynamicObstacles(): DynamicObstacle[] {
    return ElementalPhysics.collectDynamicObstacles(this.activeInstances);
  }

  /**
   * Begins casting an elemental ability on the requested slot.
   * Consumes energy and sets cooldown upfront; enters cast windup (`castDuration`)
   * or immediately spawns if `immediate` is true (e.g. instant showcase/unit helper).
   */
  beginCast(
    fighter: CombatFighter,
    slot: AbilitySlot,
    aimYaw: number,
    combatManager: CombatManager,
    target?: CombatFighter,
    tintOverride?: { primary?: string; secondary?: string },
    immediate = false,
  ): { result: BeginCastResult; spawned?: ActiveElementalInstance; zone?: EnvironmentZone } {
    const readiness = ElementalCooldownManager.checkReady(fighter, slot);
    if (!readiness.ok) {
      return {
        result: {
          started: false,
          reason: readiness.reason,
          ability: readiness.ability,
          instantCompleted: false,
        },
      };
    }

    const committed = ElementalCooldownManager.commitCastResources(fighter, slot);
    if (!committed) {
      return {
        result: {
          started: false,
          reason: 'energy',
          ability: readiness.ability,
          instantCompleted: false,
        },
      };
    }

    fighter.isBlocking = false;
    fighter.activeAttack = null;
    ComboSystem.interrupt(fighter);
    fighter.actionState = 'cast';
    fighter.castAimYaw = aimYaw;

    if (immediate || committed.castDuration <= 0.01) {
      fighter.castTimer = 0.26;
      fighter.castingSlot = null;
      fighter.castingAbilityId = null;
      fighter.castingTimer = 0;
      fighter.castingTotal = 0;
      fighter.abilitiesCast += 1;
      const { spawned, zone } = this.launchAbility(fighter, committed, aimYaw, combatManager, target, tintOverride);
      return {
        result: { started: true, ability: committed, instantCompleted: true },
        spawned,
        zone,
      };
    }

    fighter.castingSlot = slot;
    fighter.castingAbilityId = committed.id;
    fighter.castingTimer = committed.castDuration;
    fighter.castingTotal = committed.castDuration;
    fighter.castTimer = committed.castDuration + 0.14;

    return {
      result: { started: true, ability: committed, instantCompleted: false },
    };
  }

  private launchAbility(
    caster: CombatFighter,
    ability: AbilityDefinition,
    aimYaw: number,
    combatManager: CombatManager,
    target?: CombatFighter,
    tintOverride?: { primary?: string; secondary?: string },
  ): { spawned: ActiveElementalInstance; zone?: EnvironmentZone } {
    const args = {
      instanceId: this.nextInstanceId++,
      hitboxInstanceId: combatManager.allocateAttackInstanceId(),
      caster,
      ability,
      aimYaw,
      target,
      tintHex: tintOverride?.primary,
      secondaryTintHex: tintOverride?.secondary,
    };

    let inst: ActiveElementalInstance;
    switch (ability.element) {
      case 'fire':
        inst = FireSystem.spawn(args);
        break;
      case 'water':
        inst = WaterSystem.spawn(args);
        break;
      case 'earth':
        inst = EarthSystem.spawn(args);
        break;
      case 'air':
        inst = AirSystem.spawn(args);
        break;
    }

    this.activeInstances.push(inst);

    let zone: EnvironmentZone | undefined;
    if (ability.envMarkType) {
      const clamped = clampPointToArena(inst.x, inst.z, 1.2);
      zone = {
        id: this.nextZoneId++,
        element: ability.element,
        markKind: ability.envMarkType,
        x: clamped.x,
        z: clamped.z,
        yaw: aimYaw,
        radius: Math.max(1.6, Math.min(4.8, ability.radius * 0.85)),
        life: ability.id === 'ice_prison' ? 4.8 : 4.2,
        maxLife: ability.id === 'ice_prison' ? 4.8 : 4.2,
        slowFactor: ability.envMarkType === 'frost' ? 0.82 : undefined,
        ownerTeam: caster.team,
        sourceAbilityId: ability.id,
        isWindCorridor: ability.id === 'tornado' || ability.id === 'air_blast',
        chainDepth: 0,
      };
      this.environmentZones.push(zone);
    }

    return { spawned: inst, zone };
  }

  /**
   * Advances casting windups, active ability kinematics, collisions, environmental zones,
   * and elemental combo interactions for one simulation frame.
   */
  step(
    dt: number,
    fighters: CombatFighter[],
    combatManager: CombatManager,
    tintByFighterId?: Map<string, { primary?: string; secondary?: string }>,
    extraObstacles: DynamicObstacle[] = [],
  ): ElementalStepOutput {
    const spawnedInstances: ActiveElementalInstance[] = [];
    const removedInstanceIds: number[] = [];
    const spawnedZones: EnvironmentZone[] = [];
    const removedZoneIds: number[] = [];
    const castCompletedAbilities: Array<{ fighterId: string; ability: AbilityDefinition }> = [];
    const castInterruptedFighterIds: string[] = [];
    let cameraTrauma = 0;

    // 1. Advance staged cast windups & spawn completed abilities
    for (const f of fighters) {
      if (f.castInterruptedTimer > 0 && f.castInterruptedTimer >= 1.48) {
        castInterruptedFighterIds.push(f.id);
      }

      if (f.castingSlot && f.castingTimer > 0 && f.hp > 0) {
        f.castingTimer = Math.max(0, f.castingTimer - dt);
        if (f.castingTimer === 0) {
          const slot = f.castingSlot;
          const ability = getAbilityForSlot(f.element, slot);
          const aimYaw = f.castAimYaw;
          f.castingSlot = null;
          f.castingAbilityId = null;
          f.castingTotal = 0;
          f.castTimer = 0.18;
          if (ability.castDuration >= 0.35 || ability.collisionBehavior === 'nova_aoe' || ability.id === 'earthquake') {
            f.abilityRecoveryTimer = Math.max(f.abilityRecoveryTimer, ability.id === 'earthquake' || ability.id === 'inferno' ? 0.32 : 0.22);
          }
          f.abilitiesCast += 1;

          const target = fighters.find((other) => other.id !== f.id && other.team !== f.team);
          const { spawned, zone } = this.launchAbility(
            f,
            ability,
            aimYaw,
            combatManager,
            target,
            tintByFighterId?.get(f.id),
          );
          spawnedInstances.push(spawned);
          if (zone) spawnedZones.push(zone);
          castCompletedAbilities.push({ fighterId: f.id, ability });

          if (ability.id === 'earthquake') cameraTrauma = Math.max(cameraTrauma, 0.44);
          else if (ability.collisionBehavior === 'nova_aoe') cameraTrauma = Math.max(cameraTrauma, 0.34);
          else if (ability.id === 'earth_wall' || ability.id === 'stone_spikes') {
            cameraTrauma = Math.max(cameraTrauma, 0.24);
          }
        }
      }
    }

    // 2. Step physics & kinematics on active instances
    for (const inst of this.activeInstances) {
      ElementalPhysics.stepInstance(inst, dt, fighters);

      // Lay down ground scorch / frost / crack / dust trail marks for moving ground abilities
      if (
        inst.life > 0 &&
        inst.ability.envMarkType &&
        (inst.ability.id === 'flame_wave' ||
          inst.ability.id === 'fire_dash' ||
          inst.ability.id === 'stone_spikes' ||
          inst.ability.id === 'tornado') &&
        inst.decalTimer >= 0.2
      ) {
        inst.decalTimer = 0;
        const clamped = clampPointToArena(inst.x, inst.z, 1.0);
        const trailZone: EnvironmentZone = {
          id: this.nextZoneId++,
          element: inst.element,
          markKind: inst.ability.envMarkType,
          x: clamped.x,
          z: clamped.z,
          yaw: inst.yaw,
          radius: Math.max(1.3, inst.radius * 0.65),
          life: 3.4,
          maxLife: 3.4,
          ownerTeam: inst.ownerTeam,
          sourceAbilityId: inst.ability.id,
          isWindCorridor: inst.ability.id === 'tornado',
          chainDepth: 0,
        };
        this.environmentZones.push(trailZone);
        spawnedZones.push(trailZone);
      }
    }

    // 3. Detect & trigger cross-elemental interactions + bounded reaction chains
    const { interactions, spawnedZones: interactionZones } = ElementalInteractionManager.detectAndTrigger(
      this.activeInstances,
      this.environmentZones,
      fighters,
      () => this.nextZoneId++,
    );
    for (const iz of interactionZones) {
      this.environmentZones.push(iz);
      spawnedZones.push(iz);
    }

    const chainResults = this.reactionSystem.stepChains(
      this.environmentZones,
      () => this.nextZoneId++,
      dt,
    );
    for (const ch of chainResults) {
      if (ch.spawnedZone) spawnedZones.push(ch.spawnedZone);
      interactions.push({
        type: ch.interactionType,
        label: ch.label,
        x: ch.x,
        y: 0.35,
        z: ch.z,
        radius: ch.radius,
        duration: 3.6,
        primaryElement: ch.primaryElement,
        secondaryElement: ch.secondaryElement,
        bonusDamage: 0,
      });
    }

    // Apply wind corridor & drifting cloud terrain physics + active zone cap
    ElementalTerrainSystem.stepTerrainPhysics(dt, this.environmentZones, fighters, this.activeInstances);
    ElementalTerrainSystem.enforceCap(this.environmentZones, removedZoneIds);

    if (interactions.length > 0) {
      cameraTrauma = Math.max(cameraTrauma, 0.28);
    }

    // 4. Resolve hitboxes, projectile blocking, shields, and floor zone debuffs
    const dynamicObstacles = [
      ...ElementalPhysics.collectDynamicObstacles(this.activeInstances),
      ...extraObstacles,
    ];
    const collisionRes = ElementalCollisionSystem.resolveStep(
      this.activeInstances,
      this.environmentZones,
      fighters,
      dynamicObstacles,
      combatManager,
      dt,
    );

    // 5. Tick zone lifetimes & prune expired instances/zones
    for (let i = this.environmentZones.length - 1; i >= 0; i--) {
      const z = this.environmentZones[i];
      z.life -= dt;
      if (z.life <= 0) {
        removedZoneIds.push(z.id);
        this.environmentZones.splice(i, 1);
      }
    }

    for (let i = this.activeInstances.length - 1; i >= 0; i--) {
      const inst = this.activeInstances[i];
      if (inst.life <= 0) {
        removedInstanceIds.push(inst.instanceId);
        this.activeInstances.splice(i, 1);
      }
    }

    return {
      spawnedInstances,
      removedInstanceIds,
      spawnedZones,
      removedZoneIds,
      interactions,
      damageEvents: collisionRes.damageEvents,
      blockedProjectiles: collisionRes.blockedProjectiles,
      shatteredPrisons: collisionRes.shatteredPrisons,
      cameraTrauma,
      castCompletedAbilities,
      castInterruptedFighterIds,
    };
  }
}
