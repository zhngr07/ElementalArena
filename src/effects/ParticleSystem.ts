import * as THREE from 'three';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import type { CombatVfxQuality, ElementId, GraphicsQuality } from '../core/types';
import { GRAPHICS_PRESETS } from '../core/Constants';
import type { AssetFactory } from '../engine/AssetFactory';

export type ParticleBehavior = 'burst' | 'smoke' | 'droplet' | 'debris' | 'swirl';

interface ParticleSlot {
  active: boolean;
  behavior: ParticleBehavior;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  originX: number;
  originZ: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  color: THREE.Color;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  maxRadius: number;
}

const MAX_POOL = 720;
const MAX_RINGS = 16;
const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();

export class ParticleSystem {
  private instanced: THREE.InstancedMesh;
  private pool: ParticleSlot[] = [];
  private cursor = 0;
  private activeBudget = 420;
  private densityScale = 1.0;
  private rings: ShockwaveRing[] = [];
  private ringCursor = 0;
  private ambientTimer = 0;

  constructor(private scene: THREE.Scene, assets: AssetFactory) {
    const geo = assets.trackGeometry(new THREE.OctahedronGeometry(0.14, 0));
    const mat = assets.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      }),
    );

    this.instanced = new THREE.InstancedMesh(geo, mat, MAX_POOL);
    this.instanced.frustumCulled = false;
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_POOL; i++) {
      this.pool.push({
        active: false,
        behavior: 'burst',
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        originX: 0,
        originZ: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        gravity: 0,
        color: new THREE.Color('#ffffff'),
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.instanced.setMatrixAt(i, _dummy.matrix);
      this.instanced.setColorAt(i, _tempColor);
    }
    this.scene.add(this.instanced);

    const ringGeo = assets.trackGeometry(new THREE.RingGeometry(0.72, 1.0, 32));
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_RINGS; i++) {
      const ringMat = assets.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.rings.push({
        mesh,
        mat: ringMat,
        active: false,
        life: 0,
        maxLife: 0.5,
        maxRadius: 4,
      });
    }
  }

  applyQuality(quality: GraphicsQuality): void {
    this.activeBudget = Math.min(MAX_POOL, GRAPHICS_PRESETS[quality].maxParticles);
  }

  applyDensitySettings(
    quality: GraphicsQuality,
    particleDensity: number,
    vfxQuality: CombatVfxQuality,
  ): void {
    const vfxMult = vfxQuality === 'ultra' ? 1.25 : vfxQuality === 'standard' ? 0.8 : 1.0;
    this.densityScale = Math.max(0.3, Math.min(1.6, particleDensity * vfxMult));
    const base = GRAPHICS_PRESETS[quality].maxParticles;
    this.activeBudget = Math.max(96, Math.min(MAX_POOL, Math.round(base * this.densityScale)));
  }

  emitDodgeTrail(x: number, y: number, z: number, element: ElementId, perfect = false): void {
    const count = Math.max(2, Math.round((perfect ? 8 : 4) * this.densityScale));
    const hex = perfect ? '#f8fafc' : ELEMENT_DEFINITIONS[element].glowHex;
    const alt = ELEMENT_DEFINITIONS[element].secondaryHex;
    for (let i = 0; i < count; i++) {
      const slot = this.pool[this.cursor % this.activeBudget];
      this.cursor = (this.cursor + 1) % this.activeBudget;
      slot.active = true;
      slot.behavior = 'swirl';
      slot.x = x + (Math.random() - 0.5) * 0.45;
      slot.y = y + 0.35 + Math.random() * 0.9;
      slot.z = z + (Math.random() - 0.5) * 0.45;
      slot.originX = x;
      slot.originZ = z;
      slot.vx = (Math.random() - 0.5) * 2.4;
      slot.vy = 0.6 + Math.random() * 1.1;
      slot.vz = (Math.random() - 0.5) * 2.4;
      slot.maxLife = perfect ? 0.42 : 0.28;
      slot.life = slot.maxLife;
      slot.size = perfect ? 0.92 : 0.65;
      slot.gravity = 0.4;
      slot.color.set(i % 2 === 0 ? hex : alt);
    }
  }

  emitPropShatter(x: number, y: number, z: number, element?: ElementId): void {
    const count = Math.max(8, Math.round(18 * this.densityScale));
    const colorA = element ? ELEMENT_DEFINITIONS[element].glowHex : '#9ca3af';
    const colorB = '#57534e';
    for (let i = 0; i < count; i++) {
      const slot = this.pool[this.cursor % this.activeBudget];
      this.cursor = (this.cursor + 1) % this.activeBudget;
      const angle = Math.random() * Math.PI * 2;
      const spd = 3.2 + Math.random() * 4.8;
      slot.active = true;
      slot.behavior = i % 3 === 0 ? 'smoke' : 'debris';
      slot.x = x + Math.cos(angle) * 0.35;
      slot.y = y + 0.5 + Math.random() * 0.5;
      slot.z = z + Math.sin(angle) * 0.35;
      slot.originX = x;
      slot.originZ = z;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 2.8 + Math.random() * 4.4;
      slot.vz = Math.sin(angle) * spd;
      slot.maxLife = 0.55 + Math.random() * 0.35;
      slot.life = slot.maxLife;
      slot.size = i % 3 === 0 ? 1.45 : 1.05;
      slot.gravity = i % 3 === 0 ? -0.5 : -14.5;
      slot.color.set(i % 2 === 0 ? colorA : colorB);
    }
  }

  emitBurst(
    x: number,
    y: number,
    z: number,
    element: ElementId | 'neutral',
    count: number,
    speed: number,
    size = 1.0,
    gravity = -6,
  ): void {
    const hex = element === 'neutral' ? '#e2e8f0' : ELEMENT_DEFINITIONS[element].glowHex;
    const altHex = element === 'neutral' ? '#fbbf24' : ELEMENT_DEFINITIONS[element].secondaryHex;
    const scaledCount = Math.max(1, Math.round(count * this.densityScale));

    for (let i = 0; i < scaledCount; i++) {
      const slot = this.pool[this.cursor % this.activeBudget];
      this.cursor = (this.cursor + 1) % this.activeBudget;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI - Math.PI * 0.35;
      const spd = speed * (0.45 + Math.random() * 0.85);

      slot.active = true;
      slot.behavior = 'burst';
      slot.x = x + (Math.random() - 0.5) * 0.28;
      slot.y = y + (Math.random() - 0.5) * 0.25;
      slot.z = z + (Math.random() - 0.5) * 0.28;
      slot.originX = x;
      slot.originZ = z;
      slot.vx = Math.cos(theta) * Math.cos(phi) * spd;
      slot.vy = Math.sin(phi) * spd + 1.8;
      slot.vz = Math.sin(theta) * Math.cos(phi) * spd;
      slot.maxLife = 0.28 + Math.random() * 0.42;
      slot.life = slot.maxLife;
      slot.size = size * (0.65 + Math.random() * 0.85);
      slot.gravity = gravity;
      slot.color.set(i % 3 === 0 ? altHex : hex);
    }
  }

  emitElementalImpact(
    x: number,
    y: number,
    z: number,
    element: ElementId,
    intensity = 1.0,
  ): void {
    const count = Math.max(4, Math.round(16 * intensity * this.densityScale));
    if (element === 'fire') {
      // Bright embers + rising dark smoke puffs
      this.emitBurst(x, y, z, 'fire', Math.ceil(count * 0.6), 7.5 * intensity, 1.15, 2.2);
      for (let i = 0; i < Math.ceil(count * 0.45); i++) {
        const slot = this.pool[this.cursor % this.activeBudget];
        this.cursor = (this.cursor + 1) % this.activeBudget;
        const angle = Math.random() * Math.PI * 2;
        slot.active = true;
        slot.behavior = 'smoke';
        slot.x = x + Math.cos(angle) * 0.35;
        slot.y = y + 0.2;
        slot.z = z + Math.sin(angle) * 0.35;
        slot.originX = x;
        slot.originZ = z;
        slot.vx = Math.cos(angle) * 1.4;
        slot.vy = 1.9 + Math.random() * 1.6;
        slot.vz = Math.sin(angle) * 1.4;
        slot.maxLife = 0.55 + Math.random() * 0.4;
        slot.life = slot.maxLife;
        slot.size = 1.55 * intensity;
        slot.gravity = 1.8;
        slot.color.set(i % 2 === 0 ? '#374151' : '#7c2d12');
      }
    } else if (element === 'water') {
      // Heavy droplets + white mist foam
      for (let i = 0; i < count; i++) {
        const slot = this.pool[this.cursor % this.activeBudget];
        this.cursor = (this.cursor + 1) % this.activeBudget;
        const angle = Math.random() * Math.PI * 2;
        const spd = (2.5 + Math.random() * 5.2) * intensity;
        slot.active = true;
        slot.behavior = 'droplet';
        slot.x = x + (Math.random() - 0.5) * 0.35;
        slot.y = y;
        slot.z = z + (Math.random() - 0.5) * 0.35;
        slot.originX = x;
        slot.originZ = z;
        slot.vx = Math.cos(angle) * spd;
        slot.vy = 2.6 + Math.random() * 4.0;
        slot.vz = Math.sin(angle) * spd;
        slot.maxLife = 0.4 + Math.random() * 0.32;
        slot.life = slot.maxLife;
        slot.size = (i % 3 === 0 ? 1.25 : 0.78) * intensity;
        slot.gravity = -12.5;
        slot.color.set(i % 3 === 0 ? '#e0f2fe' : '#38bdf8');
      }
    } else if (element === 'earth') {
      // Heavy rock chunks + hovering tan dust cloud
      for (let i = 0; i < count; i++) {
        const slot = this.pool[this.cursor % this.activeBudget];
        this.cursor = (this.cursor + 1) % this.activeBudget;
        const angle = Math.random() * Math.PI * 2;
        const isDust = i % 2 === 0;
        const spd = (isDust ? 2.4 : 4.8) * intensity * (0.5 + Math.random() * 0.8);
        slot.active = true;
        slot.behavior = isDust ? 'smoke' : 'debris';
        slot.x = x + Math.cos(angle) * 0.4;
        slot.y = isDust ? 0.25 : y;
        slot.z = z + Math.sin(angle) * 0.4;
        slot.originX = x;
        slot.originZ = z;
        slot.vx = Math.cos(angle) * spd;
        slot.vy = isDust ? 1.2 + Math.random() : 3.2 + Math.random() * 3.8;
        slot.vz = Math.sin(angle) * spd;
        slot.maxLife = isDust ? 0.65 + Math.random() * 0.4 : 0.45 + Math.random() * 0.3;
        slot.life = slot.maxLife;
        slot.size = (isDust ? 1.7 : 1.1) * intensity;
        slot.gravity = isDust ? -0.6 : -14.5;
        slot.color.set(isDust ? '#a8a29e' : '#78716c');
      }
    } else {
      // AIR: Swirling vortex ribbons + light dust motes
      for (let i = 0; i < count; i++) {
        const slot = this.pool[this.cursor % this.activeBudget];
        this.cursor = (this.cursor + 1) % this.activeBudget;
        const angle = (i / Math.max(1, count)) * Math.PI * 2;
        const rad = 0.55 + Math.random() * 0.7;
        slot.active = true;
        slot.behavior = 'swirl';
        slot.x = x + Math.cos(angle) * rad;
        slot.y = y - 0.3 + Math.random() * 0.8;
        slot.z = z + Math.sin(angle) * rad;
        slot.originX = x;
        slot.originZ = z;
        slot.vx = -Math.sin(angle) * 6.5 * intensity;
        slot.vy = 1.6 + Math.random() * 2.2;
        slot.vz = Math.cos(angle) * 6.5 * intensity;
        slot.maxLife = 0.45 + Math.random() * 0.35;
        slot.life = slot.maxLife;
        slot.size = (i % 3 === 0 ? 1.1 : 0.75) * intensity;
        slot.gravity = 0.8;
        slot.color.set(i % 2 === 0 ? '#e0f2fe' : '#fef3c7');
      }
    }
  }

  emitShockwave(
    x: number,
    y: number,
    z: number,
    element: ElementId | 'neutral',
    maxRadius: number,
    duration = 0.45,
  ): void {
    const ring = this.rings[this.ringCursor % MAX_RINGS];
    this.ringCursor++;

    const hex = element === 'neutral' ? '#f8fafc' : ELEMENT_DEFINITIONS[element].glowHex;
    ring.active = true;
    ring.life = duration;
    ring.maxLife = duration;
    ring.maxRadius = maxRadius;
    ring.mat.color.set(hex);
    ring.mat.opacity = 0.85;
    ring.mesh.position.set(x, y + 0.06, z);
    ring.mesh.scale.set(0.2, 1, 0.2);
    ring.mesh.visible = true;
  }

  update(dt: number): void {
    // Subtle ambient atmospheric embers & wind motes drifting across the arena
    this.ambientTimer += dt;
    if (this.ambientTimer >= 0.1) {
      this.ambientTimer = 0;
      const slot = this.pool[this.cursor % this.activeBudget];
      this.cursor = (this.cursor + 1) % this.activeBudget;
      const angle = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 26;
      slot.active = true;
      slot.behavior = 'burst';
      slot.x = Math.cos(angle) * r;
      slot.y = 0.3 + Math.random() * 3.0;
      slot.z = Math.sin(angle) * r;
      slot.originX = slot.x;
      slot.originZ = slot.z;
      slot.vx = (Math.random() - 0.5) * 0.9;
      slot.vy = 0.55 + Math.random() * 0.9;
      slot.vz = (Math.random() - 0.5) * 0.9;
      slot.maxLife = 2.0 + Math.random() * 1.4;
      slot.life = slot.maxLife;
      slot.size = 0.42 + Math.random() * 0.4;
      slot.gravity = 0.2;
      slot.color.set(Math.random() > 0.45 ? '#f59e0b' : '#7dd3fc');
    }

    for (let i = 0; i < MAX_POOL; i++) {
      const p = this.pool[i];
      if (!p.active || i >= this.activeBudget) {
        if (p.size !== 0) {
          p.active = false;
          p.size = 0;
          _dummy.position.set(0, -50, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.instanced.setMatrixAt(i, _dummy.matrix);
        }
        continue;
      }

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.size = 0;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.instanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      if (p.behavior === 'swirl') {
        // Centripetal pull around local spawn center for cyclone trails
        const rx = p.x - p.originX;
        const rz = p.z - p.originZ;
        p.vx += (-rz * 12 - rx * 4) * dt;
        p.vz += (rx * 12 - rz * 4) * dt;
      }

      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= p.behavior === 'debris' ? -0.45 : -0.25;
      }

      const ratio = p.life / p.maxLife;
      // Smoke expands slightly as it fades; sparks & droplets taper
      const scaleFactor = p.behavior === 'smoke' ? 0.65 + (1 - ratio) * 0.75 : ratio;
      const s = p.size * scaleFactor;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 4, p.life * 3, p.life * 2);
      _dummy.scale.set(s, p.behavior === 'droplet' ? s * 1.4 : s, s);
      _dummy.updateMatrix();
      this.instanced.setMatrixAt(i, _dummy.matrix);
      this.instanced.setColorAt(i, p.color);
    }

    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      const curRadius = 0.4 + (r.maxRadius - 0.4) * (1 - Math.pow(1 - progress, 2));
      r.mesh.scale.set(curRadius, 1, curRadius);
      r.mat.opacity = 0.8 * (1 - progress);
    }
  }
}
