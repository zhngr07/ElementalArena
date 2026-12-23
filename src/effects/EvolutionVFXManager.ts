import * as THREE from 'three';
import { EVOLUTION_CONFIG, type UltimateAbilityId } from '../combat/EvolutionConfig';
import type { ElementId } from '../core/types';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import type { ActiveDecoy } from '../elements/ElementalDecoySystem';
import type { ActiveTrap } from '../elements/ElementalTrapSystem';
import type { AssetFactory } from '../engine/AssetFactory';

interface ManagedTrapVisual {
  id: number;
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshStandardMaterial;
  sigil: THREE.Mesh;
}

interface ManagedDecoyVisual {
  id: number;
  group: THREE.Group;
  mat: THREE.MeshStandardMaterial;
}

interface ActiveUltimateVisual {
  id: number;
  element: ElementId;
  ultimateId: UltimateAbilityId;
  group: THREE.Group;
  age: number;
  maxAge: number;
  radius: number;
  materials: THREE.Material[];
  spinGroup?: THREE.Object3D;
  ring?: THREE.Mesh;
}

interface DebrisSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  life: number;
  maxLife: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * EvolutionVFXManager renders all Combat Evolution 1.2 3D elements using shared
 * geometries, pooled InstancedMesh debris, and proper disposal on cleanup.
 * Visual style: Stylized Realism (restrained glow, clean silhouettes, zero bloom clutter).
 */
export class EvolutionVFXManager {
  private trapVisuals = new Map<number, ManagedTrapVisual>();
  private decoyVisuals = new Map<number, ManagedDecoyVisual>();
  private ultVisuals: ActiveUltimateVisual[] = [];
  private nextUltVisId = 1;

  // Awakening halos keyed by fighter ID
  private awakeningAuras = new Map<string, { group: THREE.Group; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial; outerMat: THREE.MeshBasicMaterial }>();

  // Pooled InstancedMesh for destructible prop debris (zero GC in render loop)
  private debrisMesh: THREE.InstancedMesh;
  private debrisPool: DebrisSlot[] = [];

  // Shared geometries
  private ringGeo: THREE.RingGeometry;
  private discGeo: THREE.CircleGeometry;
  private shardGeo: THREE.OctahedronGeometry;
  private spireGeo: THREE.ConeGeometry;
  private monolithGeo: THREE.CylinderGeometry;
  private funnelGeo: THREE.CylinderGeometry;
  private decoyBodyGeo: THREE.CapsuleGeometry;
  private decoyHeadGeo: THREE.SphereGeometry;
  private decoyShoulderGeo: THREE.BoxGeometry;

  constructor(
    private scene: THREE.Scene,
    assets: AssetFactory,
  ) {
    this.ringGeo = assets.trackGeometry(new THREE.RingGeometry(0.84, 1.0, 28));
    this.ringGeo.rotateX(-Math.PI / 2);

    this.discGeo = assets.trackGeometry(new THREE.CircleGeometry(1.0, 24));
    this.discGeo.rotateX(-Math.PI / 2);

    this.shardGeo = assets.trackGeometry(new THREE.OctahedronGeometry(0.28, 0));
    this.spireGeo = assets.trackGeometry(new THREE.ConeGeometry(0.45, 2.8, 6));
    this.monolithGeo = assets.trackGeometry(new THREE.CylinderGeometry(0.45, 0.72, 3.6, 6));
    this.funnelGeo = assets.trackGeometry(new THREE.CylinderGeometry(1.0, 0.28, 6.2, 18, 4, true));
    this.decoyBodyGeo = assets.trackGeometry(new THREE.CapsuleGeometry(0.32, 0.72, 4, 8));
    this.decoyHeadGeo = assets.trackGeometry(new THREE.SphereGeometry(0.22, 10, 8));
    this.decoyShoulderGeo = assets.trackGeometry(new THREE.BoxGeometry(0.95, 0.24, 0.36));

    const poolSize = EVOLUTION_CONFIG.destructibles.maxDebrisPool;
    const debrisGeo = assets.trackGeometry(new THREE.DodecahedronGeometry(0.22, 0));
    const debrisMat = assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#8c8982',
        roughness: 0.88,
        metalness: 0.08,
        flatShading: true,
      }),
    );
    this.debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, poolSize);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;

    for (let i = 0; i < poolSize; i++) {
      this.debrisPool.push({
        active: false,
        x: 0, y: -10, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0,
        scale: 0,
        life: 0, maxLife: 1,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
      this.debrisMesh.setColorAt(i, _color.set('#8c8982'));
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.debrisMesh);
  }

  emitDebrisBurst(x: number, y: number, z: number, elementAffinity?: ElementId, count = 8): void {
    const colHex = elementAffinity ? ELEMENT_DEFINITIONS[elementAffinity].glowHex : '#7c7974';
    let spawned = 0;
    for (let i = 0; i < this.debrisPool.length && spawned < count; i++) {
      const slot = this.debrisPool[i];
      if (slot.active) continue;
      const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.45;
      const speed = 2.6 + Math.random() * 4.2;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.4;
      slot.y = y + 0.35 + Math.random() * 0.4;
      slot.z = z + (Math.random() - 0.5) * 0.4;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = 3.8 + Math.random() * 4.6;
      slot.vz = Math.sin(angle) * speed;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.rz = Math.random() * Math.PI;
      slot.vrx = (Math.random() - 0.5) * 10;
      slot.vry = (Math.random() - 0.5) * 10;
      slot.scale = 0.75 + Math.random() * 0.85;
      slot.life = EVOLUTION_CONFIG.destructibles.debrisLifeSec;
      slot.maxLife = EVOLUTION_CONFIG.destructibles.debrisLifeSec;
      this.debrisMesh.setColorAt(i, _color.set(spawned % 3 === 0 ? colHex : '#78716c'));
      spawned++;
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  spawnUltimateCinematic(
    ultimateId: UltimateAbilityId,
    element: ElementId,
    x: number,
    z: number,
    radius: number,
    duration = 1.65,
  ): void {
    const cfg = EVOLUTION_CONFIG.ultimates[element];
    const group = new THREE.Group();
    group.position.set(x, 0.05, z);
    const materials: THREE.Material[] = [];

    const ringMat = new THREE.MeshBasicMaterial({
      color: cfg.primaryHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    materials.push(ringMat);
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.scale.set(1.2, 1, 1.2);
    group.add(ring);

    const spinGroup = new THREE.Group();
    group.add(spinGroup);

    if (ultimateId === 'inferno_ascension') {
      const colMat = new THREE.MeshBasicMaterial({
        color: cfg.primaryHex,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      materials.push(colMat);
      const pillar = new THREE.Mesh(this.funnelGeo, colMat);
      pillar.scale.set(radius * 0.42, 1.2, radius * 0.42);
      pillar.position.y = 3.6;
      spinGroup.add(pillar);

      const coreMat = new THREE.MeshBasicMaterial({
        color: cfg.secondaryHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      materials.push(coreMat);
      const inner = new THREE.Mesh(this.funnelGeo, coreMat);
      inner.scale.set(radius * 0.22, 1.35, radius * 0.22);
      inner.position.y = 4.0;
      spinGroup.add(inner);
    } else if (ultimateId === 'absolute_zero') {
      const iceMat = new THREE.MeshStandardMaterial({
        color: cfg.secondaryHex,
        emissive: cfg.primaryHex,
        emissiveIntensity: 0.5,
        roughness: 0.14,
        metalness: 0.25,
        transparent: true,
        opacity: 0.82,
        flatShading: true,
      });
      materials.push(iceMat);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const spire = new THREE.Mesh(this.spireGeo, iceMat);
        spire.position.set(Math.cos(a) * radius * 0.58, 1.25, Math.sin(a) * radius * 0.58);
        spire.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.22;
        spire.rotation.y = a;
        spire.scale.set(0.85, 0.9 + (i % 3) * 0.3, 0.85);
        spinGroup.add(spire);
      }
    } else if (ultimateId === 'titans_wrath') {
      const rockMat = new THREE.MeshStandardMaterial({
        color: '#5c5346',
        emissive: cfg.primaryHex,
        emissiveIntensity: 0.28,
        roughness: 0.86,
        metalness: 0.08,
        flatShading: true,
      });
      materials.push(rockMat);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const stone = new THREE.Mesh(this.monolithGeo, rockMat);
        stone.position.set(Math.cos(a) * radius * 0.62, 1.45, Math.sin(a) * radius * 0.62);
        stone.rotation.z = -Math.cos(a) * 0.2;
        stone.rotation.x = Math.sin(a) * 0.2;
        stone.scale.set(0.95, 0.9 + (i % 2) * 0.45, 0.95);
        spinGroup.add(stone);
      }
    } else {
      // divine_tempest
      const windMat = new THREE.MeshBasicMaterial({
        color: cfg.secondaryHex,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      materials.push(windMat);
      const outer = new THREE.Mesh(this.funnelGeo, windMat);
      outer.scale.set(radius * 0.6, 1.45, radius * 0.6);
      outer.position.y = 4.4;
      spinGroup.add(outer);

      const innerMat = new THREE.MeshBasicMaterial({
        color: cfg.primaryHex,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      materials.push(innerMat);
      const inner = new THREE.Mesh(this.funnelGeo, innerMat);
      inner.scale.set(radius * 0.32, 1.3, radius * 0.32);
      inner.position.y = 3.6;
      spinGroup.add(inner);
    }

    this.scene.add(group);
    this.ultVisuals.push({
      id: this.nextUltVisId++,
      element,
      ultimateId,
      group,
      age: 0,
      maxAge: duration,
      radius,
      materials,
      spinGroup,
      ring,
    });
  }

  syncTraps(traps: ReadonlyArray<Pick<ActiveTrap, 'id' | 'element' | 'x' | 'z' | 'radius' | 'armed' | 'life' | 'maxLife'>>, elapsed: number): void {
    const aliveIds = new Set<number>();
    for (const trap of traps) {
      aliveIds.add(trap.id);
      let vis = this.trapVisuals.get(trap.id);
      if (!vis) {
        const pal = ELEMENT_DEFINITIONS[trap.element];
        const group = new THREE.Group();
        group.position.set(trap.x, 0.04, trap.z);

        const ringMat = new THREE.MeshBasicMaterial({
          color: pal.glowHex,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(this.ringGeo, ringMat);
        ring.scale.set(trap.radius, 1, trap.radius);
        group.add(ring);

        const coreMat = new THREE.MeshStandardMaterial({
          color: pal.primaryHex,
          emissive: pal.glowHex,
          emissiveIntensity: 0.5,
          roughness: 0.3,
          metalness: 0.2,
          transparent: true,
          opacity: 0.72,
          flatShading: true,
        });
        const sigil = new THREE.Mesh(this.shardGeo, coreMat);
        sigil.position.y = 0.28;
        group.add(sigil);

        this.scene.add(group);
        vis = { id: trap.id, group, ringMat, coreMat, sigil };
        this.trapVisuals.set(trap.id, vis);
      }

      vis.group.position.set(trap.x, 0.04, trap.z);
      vis.sigil.rotation.y = elapsed * (trap.armed ? 2.4 : 0.9);
      vis.sigil.position.y = 0.26 + Math.sin(elapsed * 3.8 + trap.id) * 0.06;
      const fade = Math.min(1, trap.life / 1.2);
      vis.ringMat.opacity = (trap.armed ? 0.58 + Math.sin(elapsed * 6) * 0.14 : 0.25) * fade;
      vis.coreMat.opacity = (trap.armed ? 0.8 : 0.35) * fade;
    }

    for (const [id, vis] of this.trapVisuals.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(vis.group);
        vis.ringMat.dispose();
        vis.coreMat.dispose();
        this.trapVisuals.delete(id);
      }
    }
  }

  syncDecoys(decoys: ReadonlyArray<Pick<ActiveDecoy, 'id' | 'element' | 'x' | 'z' | 'yaw' | 'life' | 'maxLife'>>, elapsed: number): void {
    const aliveIds = new Set<number>();
    for (const d of decoys) {
      aliveIds.add(d.id);
      let vis = this.decoyVisuals.get(d.id);
      if (!vis) {
        const pal = ELEMENT_DEFINITIONS[d.element];
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({
          color: pal.primaryHex,
          emissive: pal.glowHex,
          emissiveIntensity: 0.48,
          roughness: 0.32,
          metalness: 0.22,
          transparent: true,
          opacity: 0.46,
          depthWrite: false,
        });
        const body = new THREE.Mesh(this.decoyBodyGeo, mat);
        body.position.y = 0.92;
        const head = new THREE.Mesh(this.decoyHeadGeo, mat);
        head.position.y = 1.66;
        const shoulders = new THREE.Mesh(this.decoyShoulderGeo, mat);
        shoulders.position.y = 1.32;
        group.add(body, head, shoulders);

        this.scene.add(group);
        vis = { id: d.id, group, mat };
        this.decoyVisuals.set(d.id, vis);
      }

      vis.group.position.set(d.x, Math.sin(elapsed * 7 + d.id) * 0.04, d.z);
      vis.group.rotation.y = d.yaw;
      // Subtle translucent shimmer reveals the decoy on close inspection
      const fade = Math.min(1, d.life / 0.8);
      vis.mat.opacity = (0.34 + Math.sin(elapsed * 16 + d.id) * 0.1) * fade;
    }

    for (const [id, vis] of this.decoyVisuals.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(vis.group);
        vis.mat.dispose();
        this.decoyVisuals.delete(id);
      }
    }
  }

  syncAwakeningAura(fighterId: string, active: boolean, element: ElementId, x: number, y: number, z: number, elapsed: number): void {
    let aura = this.awakeningAuras.get(fighterId);
    if (!active) {
      if (aura) aura.group.visible = false;
      return;
    }
    const cfg = EVOLUTION_CONFIG.awakening[element];
    if (!aura) {
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: cfg.auraHex,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: cfg.accentHex,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.ringGeo, mat);
      ring.scale.set(1.35, 1, 1.35);
      const disc = new THREE.Mesh(this.discGeo, outerMat);
      disc.scale.set(1.15, 1, 1.15);
      group.add(ring, disc);
      this.scene.add(group);
      aura = { group, ring, mat, outerMat };
      this.awakeningAuras.set(fighterId, aura);
    }
    aura.group.visible = true;
    aura.mat.color.set(cfg.auraHex);
    aura.outerMat.color.set(cfg.accentHex);
    aura.group.position.set(x, y + 0.05, z);
    const pulse = 1.25 + Math.sin(elapsed * 5.2) * 0.14;
    aura.ring.scale.set(pulse, 1, pulse);
    aura.ring.rotation.z = elapsed * 1.8;
  }

  update(dt: number): void {
    // 1. Update pooled debris chunks
    let dirty = false;
    for (let i = 0; i < this.debrisPool.length; i++) {
      const slot = this.debrisPool[i];
      if (!slot.active) continue;
      dirty = true;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      slot.vy -= 18.0 * dt;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;
      if (slot.y < 0.16) {
        slot.y = 0.16;
        slot.vy = Math.abs(slot.vy) * 0.35;
        slot.vx *= 0.72;
        slot.vz *= 0.72;
      }
      slot.rx += slot.vrx * dt;
      slot.ry += slot.vry * dt;
      const fade = Math.min(1, slot.life / 0.4);
      _dummy.position.set(slot.x, slot.y, slot.z);
      _dummy.rotation.set(slot.rx, slot.ry, slot.rz);
      _dummy.scale.setScalar(slot.scale * fade);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update active Ultimate cinematics
    for (let i = this.ultVisuals.length - 1; i >= 0; i--) {
      const u = this.ultVisuals[i];
      u.age += dt;
      const progress = Math.min(1, u.age / u.maxAge);
      if (u.ring) {
        const s = 1.0 + progress * u.radius;
        u.ring.scale.set(s, 1, s);
      }
      if (u.spinGroup) {
        u.spinGroup.rotation.y += dt * (u.ultimateId === 'divine_tempest' ? 7.5 : u.ultimateId === 'inferno_ascension' ? 4.2 : 1.4);
        if (u.ultimateId === 'titans_wrath') {
          u.spinGroup.position.y = Math.sin(Math.min(1, progress * 2.2) * Math.PI * 0.5) * 0.5;
        }
      }
      const fade = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
      for (const m of u.materials) {
        if ('opacity' in m) {
          (m as THREE.MeshBasicMaterial).opacity = Math.min((m as THREE.MeshBasicMaterial).opacity, 0.85 * fade);
        }
      }

      if (u.age >= u.maxAge) {
        this.scene.remove(u.group);
        for (const m of u.materials) m.dispose();
        this.ultVisuals.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const vis of this.trapVisuals.values()) {
      this.scene.remove(vis.group);
      vis.ringMat.dispose();
      vis.coreMat.dispose();
    }
    this.trapVisuals.clear();

    for (const vis of this.decoyVisuals.values()) {
      this.scene.remove(vis.group);
      vis.mat.dispose();
    }
    this.decoyVisuals.clear();

    for (const u of this.ultVisuals) {
      this.scene.remove(u.group);
      for (const m of u.materials) m.dispose();
    }
    this.ultVisuals = [];

    for (const aura of this.awakeningAuras.values()) {
      aura.group.visible = false;
    }

    for (let i = 0; i < this.debrisPool.length; i++) {
      this.debrisPool[i].active = false;
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.clear();
    for (const aura of this.awakeningAuras.values()) {
      this.scene.remove(aura.group);
      aura.mat.dispose();
      aura.outerMat.dispose();
    }
    this.awakeningAuras.clear();
    this.scene.remove(this.debrisMesh);
  }
}
