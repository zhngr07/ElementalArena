import * as THREE from 'three';
import type { ArenaDestructibleProp, DynamicObstacle, ElementId } from '../core/types';
import type { CombatFighter } from '../combat/CombatTypes';
import type { ActiveElementalInstance } from '../elements/ElementalTypes';
import type { AssetFactory } from '../engine/AssetFactory';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import type { NetworkPropSync } from '../../shared/multiplayerProtocol';
import { SHARED_INITIAL_PROPS } from '../../shared/ArenaConfigs';
import { EVOLUTION_CONFIG } from '../combat/EvolutionConfig';

interface ManagedPropMesh {
  prop: ArenaDestructibleProp;
  group: THREE.Group;
  crystalMat?: THREE.MeshStandardMaterial;
  shakeTimer: number;
}

export interface PropDestroyEvent {
  prop: ArenaDestructibleProp;
  destroyerId?: string;
  triggerElement?: ElementId;
  spawnedZoneKind?: 'heated_stone' | 'wet' | 'dust';
}

const INITIAL_PROPS = SHARED_INITIAL_PROPS;

export class ArenaPropSystem {
  readonly group = new THREE.Group();
  private managed: ManagedPropMesh[] = [];
  private hitAttackIdsByProp = new Map<string, Set<number>>();

  constructor(assets: AssetFactory, isSoftwareGl: boolean) {
    const stoneMat = assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#6b727d',
        roughness: 0.88,
        metalness: 0.06,
        flatShading: true,
      }),
    );
    const urnMat = assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#a87d56',
        roughness: 0.64,
        metalness: 0.14,
      }),
    );
    const bronzeBandMat = assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#c9a35b',
        roughness: 0.34,
        metalness: 0.82,
      }),
    );

    const boulderGeo = assets.trackGeometry(new THREE.DodecahedronGeometry(0.95, 0));
    const shardGeo = assets.trackGeometry(new THREE.ConeGeometry(0.42, 1.55, 6));
    const urnFootGeo = assets.trackGeometry(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 10));
    const urnBodyGeo = assets.trackGeometry(new THREE.SphereGeometry(0.48, 12, 10));
    const urnNeckGeo = assets.trackGeometry(new THREE.CylinderGeometry(0.32, 0.24, 0.34, 10));
    const urnRimGeo = assets.trackGeometry(new THREE.TorusGeometry(0.33, 0.055, 6, 14));
    urnRimGeo.rotateX(Math.PI / 2);

    for (const spec of INITIAL_PROPS) {
      const prop: ArenaDestructibleProp = {
        ...spec,
        destroyed: false,
        respawnTimer: 0,
      };
      const g = new THREE.Group();
      g.position.set(prop.x, 0, prop.z);
      let crystalMat: THREE.MeshStandardMaterial | undefined;

      if (prop.kind === 'boulder') {
        const main = new THREE.Mesh(boulderGeo, stoneMat);
        main.position.y = 0.85;
        main.scale.set(1.1, 1.05, 0.95);
        main.castShadow = !isSoftwareGl;
        main.receiveShadow = true;

        const side = new THREE.Mesh(boulderGeo, stoneMat);
        side.position.set(0.55, 0.42, 0.35);
        side.scale.set(0.55, 0.52, 0.55);
        side.castShadow = !isSoftwareGl;
        g.add(main, side);
      } else if (prop.kind === 'crystal') {
        const elColor = prop.elementAffinity
          ? ELEMENT_DEFINITIONS[prop.elementAffinity].glowHex
          : '#38bdf8';
        crystalMat = assets.trackMaterial(
          new THREE.MeshStandardMaterial({
            color: elColor,
            emissive: elColor,
            emissiveIntensity: 0.42,
            roughness: 0.2,
            metalness: 0.28,
            flatShading: true,
          }),
        );
        const plinth = new THREE.Mesh(boulderGeo, stoneMat);
        plinth.position.y = 0.32;
        plinth.scale.set(0.85, 0.42, 0.85);

        const c1 = new THREE.Mesh(shardGeo, crystalMat);
        c1.position.y = 1.2;
        c1.castShadow = !isSoftwareGl;

        const c2 = new THREE.Mesh(shardGeo, crystalMat);
        c2.position.set(0.32, 0.85, 0.16);
        c2.rotation.z = -0.35;
        c2.scale.set(0.6, 0.65, 0.6);
        g.add(plinth, c1, c2);
      } else {
        const foot = new THREE.Mesh(urnFootGeo, stoneMat);
        foot.position.y = 0.11;
        foot.castShadow = !isSoftwareGl;
        foot.receiveShadow = true;

        const body = new THREE.Mesh(urnBodyGeo, urnMat);
        body.position.y = 0.64;
        body.scale.set(0.95, 1.12, 0.95);
        body.castShadow = !isSoftwareGl;
        body.receiveShadow = true;

        const midBand = new THREE.Mesh(urnRimGeo, bronzeBandMat);
        midBand.position.y = 0.68;
        midBand.scale.setScalar(1.36);

        const neck = new THREE.Mesh(urnNeckGeo, urnMat);
        neck.position.y = 1.16;
        neck.castShadow = !isSoftwareGl;

        const rim = new THREE.Mesh(urnRimGeo, bronzeBandMat);
        rim.position.y = 1.32;
        g.add(foot, body, midBand, neck, rim);
      }

      this.group.add(g);
      this.managed.push({ prop, group: g, crystalMat, shakeTimer: 0 });
      this.hitAttackIdsByProp.set(prop.id, new Set<number>());
    }
  }

  resetAll(): void {
    for (const m of this.managed) {
      m.prop.hp = m.prop.maxHp;
      m.prop.destroyed = false;
      m.prop.respawnTimer = 0;
      m.shakeTimer = 0;
      m.group.visible = true;
      m.group.position.set(m.prop.x, 0, m.prop.z);
      m.group.scale.set(1, 1, 1);
      this.hitAttackIdsByProp.get(m.prop.id)?.clear();
    }
  }

  getDynamicObstacles(): DynamicObstacle[] {
    const obs: DynamicObstacle[] = [];
    for (const m of this.managed) {
      if (m.prop.destroyed) continue;
      obs.push({
        id: m.prop.id,
        kind: 'destructible_prop',
        x: m.prop.x,
        z: m.prop.z,
        yaw: 0,
        halfWidth: m.prop.radius,
        halfDepth: m.prop.radius,
        radius: m.prop.radius,
        height: m.prop.height,
        ownerTeam: 'team_a',
        blocksOwner: true,
      });
    }
    return obs;
  }

  getActiveProps(): readonly ArenaDestructibleProp[] {
    return this.managed.map((m) => m.prop);
  }

  step(
    dt: number,
    elapsed: number,
    fighters: CombatFighter[],
    activeInstances: readonly ActiveElementalInstance[],
    allowRespawn: boolean,
  ): PropDestroyEvent[] {
    const destroyedEvents: PropDestroyEvent[] = [];

    for (const m of this.managed) {
      if (m.prop.destroyed) {
        if (allowRespawn) {
          m.prop.respawnTimer -= dt;
          if (m.prop.respawnTimer <= 0) {
            m.prop.hp = m.prop.maxHp;
            m.prop.destroyed = false;
            m.group.visible = true;
            m.group.scale.set(1, 1, 1);
          }
        }
        continue;
      }

      if (m.shakeTimer > 0) {
        m.shakeTimer = Math.max(0, m.shakeTimer - dt);
        const jitter = m.shakeTimer > 0 ? Math.sin(elapsed * 55) * 0.06 : 0;
        m.group.position.set(m.prop.x + jitter, 0, m.prop.z - jitter * 0.5);
      }

      const seen = this.hitAttackIdsByProp.get(m.prop.id)!;

      // 1. Check fighter active melee hits
      for (const f of fighters) {
        const atk = f.activeAttack;
        if (!atk || atk.phase !== 'active') continue;
        if (seen.has(atk.attackInstanceId)) continue;
        const dist = Math.hypot(f.x - m.prop.x, f.z - m.prop.z);
        if (dist <= atk.config.range + m.prop.radius) {
          seen.add(atk.attackInstanceId);
          this.damageProp(m, atk.config.damage, f, allowRespawn, destroyedEvents);
          if (m.prop.destroyed) break;
        }
      }
      if (m.prop.destroyed) continue;

      // 2. Check elemental projectiles / waves / novas
      for (const inst of activeInstances) {
        if (inst.life <= 0 || !inst.canHit) continue;
        if (seen.has(inst.hitbox.attackInstanceId)) continue;
        const dist = Math.hypot(inst.x - m.prop.x, inst.z - m.prop.z);
        if (dist <= inst.radius + m.prop.radius + 0.35) {
          seen.add(inst.hitbox.attackInstanceId);
          const owner = fighters.find((f) => f.id === inst.ownerId);
          const earthBonus =
            inst.element === 'earth' && m.prop.kind === 'boulder'
              ? EVOLUTION_CONFIG.destructibles.earthVsBoulderMultiplier
              : 1.0;
          this.damageProp(m, inst.hitbox.damage * earthBonus, owner, allowRespawn, destroyedEvents, inst.element);
          if (inst.element === 'air') {
            // Air blasts scatter nearby fighters when hitting loose environmental props
            for (const f of fighters) {
              if (f.hp <= 0 || f.id === inst.ownerId) continue;
              const d = Math.hypot(f.x - m.prop.x, f.z - m.prop.z);
              if (d <= EVOLUTION_CONFIG.destructibles.airPushRadius) {
                const nx = (f.x - m.prop.x) / (d || 1);
                const nz = (f.z - m.prop.z) / (d || 1);
                f.knockbackVx += nx * EVOLUTION_CONFIG.destructibles.airPushForce * 0.55;
                f.knockbackVz += nz * EVOLUTION_CONFIG.destructibles.airPushForce * 0.55;
              }
            }
          }
          if (inst.ability.collisionBehavior === 'projectile_single') {
            inst.life = 0;
          }
          if (m.prop.destroyed) break;
        }
      }
    }

    return destroyedEvents;
  }

  private damageProp(
    m: ManagedPropMesh,
    dmg: number,
    attacker: CombatFighter | undefined,
    allowRespawn: boolean,
    destroyedEvents: PropDestroyEvent[],
    triggerElement?: ElementId,
  ): void {
    m.prop.hp = Math.max(0, m.prop.hp - dmg);
    m.shakeTimer = 0.22;
    const hpRatio = Math.max(0.45, m.prop.hp / m.prop.maxHp);
    m.group.scale.set(1, 0.72 + hpRatio * 0.28, 1);

    if (m.prop.hp <= 0) {
      m.prop.destroyed = true;
      m.prop.respawnTimer = allowRespawn ? 14.0 : 0;
      m.group.visible = false;
      if (attacker && attacker.hp > 0) {
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 12);
      }
      let spawnedZoneKind: PropDestroyEvent['spawnedZoneKind'];
      const el = triggerElement ?? m.prop.elementAffinity;
      if (el === 'fire' && m.prop.kind === 'boulder') spawnedZoneKind = 'heated_stone';
      else if (el === 'water') spawnedZoneKind = 'wet';
      else if (el === 'air') spawnedZoneKind = 'dust';
      destroyedEvents.push({
        prop: { ...m.prop },
        destroyerId: attacker?.id,
        triggerElement: el,
        spawnedZoneKind,
      });
    }
  }

  applyNetworkPropStates(syncList: NetworkPropSync[]): void {
    for (const s of syncList) {
      const m = this.managed.find((item) => item.prop.id === s.id);
      if (!m) continue;
      if (s.hp < m.prop.hp && !s.destroyed) {
        m.shakeTimer = 0.18;
      }
      m.prop.hp = s.hp;
      m.prop.destroyed = s.destroyed;
      m.group.visible = !s.destroyed;
      if (!s.destroyed) {
        const hpRatio = Math.max(0.45, m.prop.hp / m.prop.maxHp);
        m.group.scale.set(1, 0.72 + hpRatio * 0.28, 1);
      }
    }
  }
}
