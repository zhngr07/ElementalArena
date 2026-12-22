import * as THREE from 'three';
import { ABILITY_DEFINITIONS } from '../abilities/AbilityRegistry';
import type {
  NetworkAbilityVisualSync,
  NetworkZoneVisualSync,
} from '../../shared/multiplayerProtocol';
import type { ActiveElementalInstance, ElementalInteractionEvent, EnvironmentZone } from '../elements/ElementalTypes';
import type { AssetFactory } from '../engine/AssetFactory';
import {
  buildAbilityVisual,
  createAirVortexShader,
  createEarthCrackShader,
  createFirePlasmaShader,
  createWaterFlowShader,
  disposeAbilityVisual,
  updateAbilityVisual,
  type BuiltAbilityVisual,
} from './EffectsSystem';
import type { ParticleSystem } from './ParticleSystem';

interface ManagedAbilityVisual {
  instanceId: number;
  visual: BuiltAbilityVisual;
}

interface ManagedZoneMesh {
  zoneId: number;
  group: THREE.Group;
  materials: THREE.Material[];
  spinTarget?: THREE.Object3D;
}

const MAX_DYNAMIC_LIGHTS = 2;

/**
 * ElementalVFXManager owns all active 3D ability meshes, pooled temporary dynamic lights
 * (strictly <= 2 PointLights), environmental floor marks (scorch, wet, frost, cracks, mud, dust),
 * and cross-elemental combo reaction visuals (Steam Cloud, Firestorm, Mud Surge, etc.).
 */
export class ElementalVFXManager {
  private instanceVisuals = new Map<number, ManagedAbilityVisual>();
  private zoneVisuals = new Map<number, ManagedZoneMesh>();
  private lightPool: Array<{ light: THREE.PointLight; life: number; maxLife: number; baseIntensity: number }> = [];
  private lightCursor = 0;

  // Shared pooled unit geometries for floor marks (zero per-mark geometry allocations)
  private discGeo: THREE.CircleGeometry;
  private quadGeo: THREE.PlaneGeometry;
  private mistDomeGeo: THREE.SphereGeometry;
  private vortexCylGeo: THREE.CylinderGeometry;

  constructor(
    private scene: THREE.Scene,
    private particles: ParticleSystem,
    assets: AssetFactory,
    private isSoftwareGl: boolean,
  ) {
    this.discGeo = assets.trackGeometry(new THREE.CircleGeometry(1, 24));
    this.discGeo.rotateX(-Math.PI / 2);

    this.quadGeo = assets.trackGeometry(new THREE.PlaneGeometry(2, 2));
    this.quadGeo.rotateX(-Math.PI / 2);

    this.mistDomeGeo = assets.trackGeometry(new THREE.SphereGeometry(1, 14, 10));
    this.vortexCylGeo = assets.trackGeometry(new THREE.CylinderGeometry(1, 0.45, 2.2, 16, 3, true));

    for (let i = 0; i < MAX_DYNAMIC_LIGHTS; i++) {
      const light = new THREE.PointLight('#ff8a3d', 0, 14, 1.8);
      light.visible = false;
      this.scene.add(light);
      this.lightPool.push({ light, life: 0, maxLife: 0.4, baseIntensity: 0 });
    }
  }

  private allowDynamicLights = true;

  setGraphicsQuality(quality: 'low' | 'medium' | 'high' | 'ultra'): void {
    this.allowDynamicLights = quality !== 'low' && !this.isSoftwareGl;
    if (!this.allowDynamicLights) {
      for (const slot of this.lightPool) {
        slot.light.visible = false;
        slot.light.intensity = 0;
        slot.life = 0;
      }
    }
  }

  private flashDynamicLight(x: number, y: number, z: number, colorHex: string, intensity: number, duration = 0.45): void {
    if (!this.allowDynamicLights) return; // Maintain peak mobile low / headless WebGL performance
    const slot = this.lightPool[this.lightCursor % MAX_DYNAMIC_LIGHTS];
    this.lightCursor++;
    slot.light.color.set(colorHex);
    slot.light.position.set(x, Math.max(0.6, y + 0.5), z);
    slot.light.intensity = intensity;
    slot.light.visible = true;
    slot.life = duration;
    slot.maxLife = duration;
    slot.baseIntensity = intensity;
  }

  spawnAbilityVisual(inst: ActiveElementalInstance): void {
    if (this.instanceVisuals.has(inst.instanceId)) return;
    const visual = buildAbilityVisual(inst.ability, inst.tintHex, inst.secondaryTintHex);
    visual.group.position.set(inst.x, inst.y, inst.z);
    visual.group.rotation.y = inst.yaw;
    this.scene.add(visual.group);
    this.instanceVisuals.set(inst.instanceId, { instanceId: inst.instanceId, visual });

    const lightColor =
      inst.tintHex ||
      (inst.element === 'fire'
        ? '#ff7a29'
        : inst.element === 'water'
          ? '#38bdf8'
          : inst.element === 'earth'
            ? '#d97706'
            : '#bae6fd');

    if (inst.ability.id === 'inferno' || inst.ability.id === 'flame_wave' || inst.ability.id === 'fireball') {
      this.flashDynamicLight(inst.x, inst.y, inst.z, lightColor, 7.5, 0.55);
    } else if (inst.ability.collisionBehavior === 'nova_aoe' || inst.ability.collisionBehavior === 'snare_prison') {
      this.flashDynamicLight(inst.x, inst.y, inst.z, lightColor, 6.2, 0.5);
    }

    if (inst.ability.collisionBehavior === 'nova_aoe' || inst.ability.collisionBehavior === 'snare_prison') {
      this.particles.emitShockwave(inst.x, 0, inst.z, inst.element, inst.radius, 0.55);
      this.particles.emitElementalImpact(inst.x, inst.y + 0.75, inst.z, inst.element, 1.4);
    } else {
      this.particles.emitElementalImpact(inst.x, inst.y + 0.5, inst.z, inst.element, 0.85);
    }
  }

  spawnEnvironmentZone(zone: EnvironmentZone): void {
    if (this.zoneVisuals.has(zone.id)) return;
    const group = new THREE.Group();
    group.position.set(zone.x, 0.034, zone.z);
    group.rotation.y = zone.yaw;
    const materials: THREE.Material[] = [];
    let spinTarget: THREE.Object3D | undefined;

    if (zone.interactionType === 'steam_cloud') {
      const mat = new THREE.MeshBasicMaterial({
        color: '#e2e8f0',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      materials.push(mat);
      const dome = new THREE.Mesh(this.mistDomeGeo, mat);
      dome.scale.set(zone.radius * 0.85, 2.2, zone.radius * 0.85);
      dome.position.y = 0.8;
      group.add(dome);
    } else if (zone.interactionType === 'water_vortex' || zone.interactionType === 'sand_dust_vortex') {
      const isDust = zone.interactionType === 'sand_dust_vortex';
      const shaderMat = isDust
        ? createAirVortexShader('#a8a29e', '#fde68a')
        : createWaterFlowShader('#0284c7', '#bae6fd');
      materials.push(shaderMat);
      const funnel = new THREE.Mesh(this.vortexCylGeo, shaderMat);
      funnel.scale.set(zone.radius * 0.5, 1.25, zone.radius * 0.5);
      funnel.position.y = 1.2;
      spinTarget = funnel;
      group.add(funnel);
    } else if (zone.interactionType === 'firestorm_spread') {
      const fireMat = createFirePlasmaShader('#ea580c', '#fbbf24');
      materials.push(fireMat);
      const carpet = new THREE.Mesh(this.discGeo, fireMat);
      carpet.scale.set(zone.radius, 1, zone.radius);
      group.add(carpet);
    } else if (zone.interactionType === 'magma_stone' || zone.markKind === 'cracks') {
      const crackMat = createEarthCrackShader(zone.interactionType === 'magma_stone' ? '#f97316' : '#d97706');
      materials.push(crackMat);
      const plane = new THREE.Mesh(this.quadGeo, crackMat);
      plane.scale.set(zone.radius, 1, zone.radius);
      group.add(plane);
    } else {
      // Standard floor decals: scorch, wet, frost, mud, dust
      const color =
        zone.markKind === 'scorch'
          ? '#1c1917'
          : zone.markKind === 'wet'
            ? '#0c4a6e'
            : zone.markKind === 'frost'
              ? '#bae6fd'
              : zone.markKind === 'mud'
                ? '#451a03'
                : '#78716c';
      const opacity = zone.markKind === 'frost' ? 0.45 : zone.markKind === 'mud' ? 0.62 : 0.48;
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: zone.markKind === 'scorch' ? '#7c2d12' : zone.markKind === 'frost' ? '#38bdf8' : '#000000',
        emissiveIntensity: zone.markKind === 'scorch' ? 0.55 : zone.markKind === 'frost' ? 0.4 : 0,
        roughness: zone.markKind === 'wet' || zone.markKind === 'frost' ? 0.14 : 0.92,
        metalness: zone.markKind === 'wet' ? 0.45 : 0.04,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      materials.push(mat);
      const disc = new THREE.Mesh(this.discGeo, mat);
      disc.scale.set(zone.radius, 1, zone.radius);
      group.add(disc);
    }

    this.scene.add(group);
    this.zoneVisuals.set(zone.id, { zoneId: zone.id, group, materials, spinTarget });
  }

  triggerInteractionBurst(ev: ElementalInteractionEvent): void {
    this.particles.emitShockwave(ev.x, 0.04, ev.z, ev.primaryElement, ev.radius, 0.62);
    this.particles.emitElementalImpact(ev.x, ev.y + 0.5, ev.z, ev.primaryElement, 1.35);
    this.particles.emitElementalImpact(ev.x, ev.y + 0.5, ev.z, ev.secondaryElement, 1.1);
    const lightCol =
      ev.type === 'firestorm_spread' || ev.type === 'magma_stone'
        ? '#f97316'
        : ev.type === 'steam_cloud'
          ? '#e2e8f0'
          : '#38bdf8';
    this.flashDynamicLight(ev.x, ev.y, ev.z, lightCol, 8.2, 0.6);
  }

  triggerIceShatter(x: number, y: number, z: number): void {
    this.particles.emitElementalImpact(x, y, z, 'water', 1.45);
    this.particles.emitShockwave(x, 0.05, z, 'water', 3.4, 0.35);
  }

  update(
    dt: number,
    elapsed: number,
    activeInstances: readonly ActiveElementalInstance[],
    activeZones: readonly EnvironmentZone[],
  ): void {
    // 1. Update dynamic light pool
    for (const slot of this.lightPool) {
      if (slot.life <= 0) continue;
      slot.life = Math.max(0, slot.life - dt);
      if (slot.life === 0) {
        slot.light.visible = false;
        slot.light.intensity = 0;
      } else {
        slot.light.intensity = slot.baseIntensity * (slot.life / slot.maxLife);
      }
    }

    // 2. Sync active ability visuals & trails
    for (const inst of activeInstances) {
      const managed = this.instanceVisuals.get(inst.instanceId);
      if (!managed) continue;
      managed.visual.group.position.set(inst.x, inst.y, inst.z);
      managed.visual.group.rotation.y = inst.yaw;
      const progress = Math.max(0, Math.min(1, 1 - inst.life / Math.max(0.01, inst.maxLife)));
      updateAbilityVisual(managed.visual, dt, elapsed, progress);

      if (inst.trailTimer >= 0.055 && !inst.followOwner) {
        inst.trailTimer = 0;
        this.particles.emitElementalImpact(inst.x, inst.y + 0.25, inst.z, inst.element, 0.26);
      }
    }

    // 3. Fade & animate environment marks / interaction domes
    for (const z of activeZones) {
      const managed = this.zoneVisuals.get(z.id);
      if (!managed) continue;
      if (managed.spinTarget) {
        managed.spinTarget.rotation.y += dt * 7.5;
      }
      const ratio = Math.max(0, Math.min(1, z.life / Math.max(0.01, z.maxLife)));
      for (const m of managed.materials) {
        if (m instanceof THREE.ShaderMaterial) {
          if (m.uniforms.uTime) m.uniforms.uTime.value = elapsed;
          if (m.uniforms.uProgress) m.uniforms.uProgress.value = 1 - ratio;
        } else if ('opacity' in m) {
          const baseOp = z.interactionType === 'steam_cloud' ? 0.34 : z.markKind === 'mud' ? 0.6 : 0.45;
          m.opacity = baseOp * Math.min(1, ratio * 2.2);
        }
      }
    }
  }

  removeAbilityVisual(instanceId: number): void {
    const managed = this.instanceVisuals.get(instanceId);
    if (!managed) return;
    this.scene.remove(managed.visual.group);
    disposeAbilityVisual(managed.visual.group);
    this.instanceVisuals.delete(instanceId);
  }

  removeZoneVisual(zoneId: number): void {
    const managed = this.zoneVisuals.get(zoneId);
    if (!managed) return;
    this.scene.remove(managed.group);
    for (const m of managed.materials) {
      m.dispose();
    }
    this.zoneVisuals.delete(zoneId);
  }

  clearAll(): void {
    for (const id of Array.from(this.instanceVisuals.keys())) {
      this.removeAbilityVisual(id);
    }
    for (const id of Array.from(this.zoneVisuals.keys())) {
      this.removeZoneVisual(id);
    }
    for (const slot of this.lightPool) {
      slot.life = 0;
      slot.light.visible = false;
      slot.light.intensity = 0;
    }
  }

  /**
   * Synchronizes active 3D ability meshes and environment floor marks directly from
   * authoritative server snapshots in online matches without sending particle payloads.
   */
  syncNetworkState(
    dt: number,
    elapsed: number,
    instances: NetworkAbilityVisualSync[],
    zones: NetworkZoneVisualSync[],
  ): void {
    for (const slot of this.lightPool) {
      if (slot.life <= 0) continue;
      slot.life = Math.max(0, slot.life - dt);
      if (slot.life === 0) {
        slot.light.visible = false;
        slot.light.intensity = 0;
      } else {
        slot.light.intensity = slot.baseIntensity * (slot.life / slot.maxLife);
      }
    }

    const activeInstIds = new Set<number>();
    for (const netInst of instances) {
      activeInstIds.add(netInst.instanceId);
      const ability = ABILITY_DEFINITIONS[netInst.abilityId];
      if (!ability) continue;

      let managed = this.instanceVisuals.get(netInst.instanceId);
      if (!managed) {
        const visual = buildAbilityVisual(ability, netInst.tintHex, netInst.secondaryTintHex);
        visual.group.position.set(netInst.x, netInst.y, netInst.z);
        visual.group.rotation.y = netInst.yaw;
        this.scene.add(visual.group);
        managed = { instanceId: netInst.instanceId, visual };
        this.instanceVisuals.set(netInst.instanceId, managed);

        if (ability.collisionBehavior === 'nova_aoe' || ability.collisionBehavior === 'snare_prison') {
          this.particles.emitShockwave(netInst.x, 0, netInst.z, netInst.element, netInst.radius, 0.55);
          this.particles.emitElementalImpact(netInst.x, netInst.y + 0.75, netInst.z, netInst.element, 1.35);
        } else {
          this.particles.emitElementalImpact(netInst.x, netInst.y + 0.5, netInst.z, netInst.element, 0.8);
        }
      }

      managed.visual.group.position.set(netInst.x, netInst.y, netInst.z);
      managed.visual.group.rotation.y = netInst.yaw;
      const progress = Math.max(0, Math.min(1, 1 - netInst.life / Math.max(0.01, netInst.maxLife)));
      updateAbilityVisual(managed.visual, dt, elapsed, progress);
    }

    for (const id of Array.from(this.instanceVisuals.keys())) {
      if (!activeInstIds.has(id)) {
        this.removeAbilityVisual(id);
      }
    }

    const activeZoneIds = new Set<number>();
    for (const z of zones) {
      activeZoneIds.add(z.id);
      if (!this.zoneVisuals.has(z.id)) {
        this.spawnEnvironmentZone({
          id: z.id,
          element: z.element,
          markKind: z.markKind as EnvironmentZone['markKind'],
          x: z.x,
          z: z.z,
          yaw: z.yaw,
          radius: z.radius,
          life: z.life,
          maxLife: z.maxLife,
          isInteractionZone: z.isInteractionZone,
          interactionType: z.interactionType as EnvironmentZone['interactionType'],
        });
      }
      const managed = this.zoneVisuals.get(z.id);
      if (!managed) continue;
      if (managed.spinTarget) {
        managed.spinTarget.rotation.y += dt * 7.5;
      }
      const ratio = Math.max(0, Math.min(1, z.life / Math.max(0.01, z.maxLife)));
      for (const m of managed.materials) {
        if (m instanceof THREE.ShaderMaterial) {
          if (m.uniforms.uTime) m.uniforms.uTime.value = elapsed;
          if (m.uniforms.uProgress) m.uniforms.uProgress.value = 1 - ratio;
        } else if ('opacity' in m) {
          const baseOp = z.interactionType === 'steam_cloud' ? 0.34 : z.markKind === 'mud' ? 0.6 : 0.45;
          m.opacity = baseOp * Math.min(1, ratio * 2.2);
        }
      }
    }

    for (const id of Array.from(this.zoneVisuals.keys())) {
      if (!activeZoneIds.has(id)) {
        this.removeZoneVisual(id);
      }
    }
  }
}
