import * as THREE from 'three';
import {
  MULTIPLAYER_ARENAS,
  normalizeArenaId,
  type MultiplayerArenaId,
} from '../../shared/ArenaConfigs';
import { ARENA_PILLARS, ARENA_RADIUS, GRAPHICS_PRESETS } from '../core/Constants';
import type { CosmeticAppearanceSpec, GraphicsQuality } from '../core/types';
import { AssetFactory, type ArenaTextures } from '../engine/AssetFactory';
import { ArenaPropSystem } from './ArenaPropSystem';

export class ArenaScene {
  readonly group = new THREE.Group();
  readonly textures: ArenaTextures;
  readonly keyLight: THREE.DirectionalLight;
  readonly fillLight: THREE.HemisphereLight;
  readonly rimLight: THREE.DirectionalLight;
  readonly props: ArenaPropSystem;

  private currentArenaId: MultiplayerArenaId = 'elemental_temple';
  private brazierFlames: THREE.Mesh[] = [];
  private brazierLights: THREE.PointLight[] = [];
  private outerDetailGroup = new THREE.Group();
  private biomeGroup = new THREE.Group();
  private skyMat: THREE.ShaderMaterial;
  private flameShaderMats: THREE.ShaderMaterial[] = [];
  private floorMat!: THREE.MeshStandardMaterial;
  private subPlinthMat!: THREE.MeshStandardMaterial;
  private bronzeTrimMat!: THREE.MeshStandardMaterial;
  private pillarMat!: THREE.MeshStandardMaterial;

  // Dynamic biome resources disposed on arena switch
  private biomeGeometries: THREE.BufferGeometry[] = [];
  private biomeMaterials: THREE.Material[] = [];
  private ambientParticles: THREE.Points | null = null;
  private ambientParticleBaseY: Float32Array | null = null;
  private ambientParticleSpeeds: Float32Array | null = null;
  private ambientParticleDriftMode: 'rise' | 'fall' | 'hover' = 'hover';
  private spinningRings: THREE.Mesh[] = [];
  private glowingMoatMat: THREE.ShaderMaterial | null = null;

  constructor(
    private scene: THREE.Scene,
    private assets: AssetFactory,
    private isSoftwareGl: boolean,
    maxAnisotropy: number,
  ) {
    this.textures = this.assets.createArenaTextures(maxAnisotropy);

    const fogColor = new THREE.Color('#131924');
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2('#131924', 0.0064);

    // Upgraded atmospheric skybox shader: horizon glow, drifting cloud wisps, subtle stars
    const skyGeo = this.assets.trackGeometry(new THREE.SphereGeometry(290, 32, 20));
    this.skyMat = this.assets.trackMaterial(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTopColor: { value: new THREE.Color('#070b14') },
          uMidColor: { value: new THREE.Color('#182338') },
          uHorizonColor: { value: new THREE.Color('#473028') },
          uSunGlowColor: { value: new THREE.Color('#d97736') },
          uSunDir: { value: new THREE.Vector3(0.65, 0.25, 0.65).normalize() },
          uTime: { value: 0 },
          uAuroraStrength: { value: 0 },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          varying vec3 vWorldPos;
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunGlowColor;
          uniform vec3 uSunDir;
          uniform float uTime;
          uniform float uAuroraStrength;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }

          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = dir.y;
            float horizonBand = smoothstep(-0.08, 0.24, h);
            float upperBand = smoothstep(0.18, 0.78, h);
            vec3 col = mix(uHorizonColor, uMidColor, horizonBand);
            col = mix(col, uTopColor, upperBand);

            float sunDot = max(0.0, dot(dir, uSunDir));
            col += uSunGlowColor * pow(sunDot, 10.0) * 0.42;

            if (h > 0.04) {
              vec2 cloudUv = dir.xz / (h + 0.35) * 1.4 + vec2(uTime * 0.012, uTime * 0.005);
              float c = noise(cloudUv * 2.2) * 0.65 + noise(cloudUv * 4.8) * 0.35;
              float cloudMask = smoothstep(0.56, 0.85, c) * smoothstep(0.04, 0.25, h) * (1.0 - smoothstep(0.45, 0.85, h));
              col = mix(col, mix(uHorizonColor, vec3(0.9, 0.92, 0.98), 0.35), cloudMask * 0.32);
            }

            if (uAuroraStrength > 0.01 && h > 0.12 && h < 0.75) {
              float wave = sin(dir.x * 7.0 + uTime * 0.35) * cos(dir.z * 5.0 - uTime * 0.25);
              float band = smoothstep(0.35, 0.9, wave) * smoothstep(0.12, 0.35, h) * (1.0 - smoothstep(0.48, 0.75, h));
              vec3 auroraCol = mix(vec3(0.18, 0.85, 0.95), vec3(0.35, 0.95, 0.65), sin(dir.x * 3.0 + uTime * 0.2) * 0.5 + 0.5);
              col += auroraCol * band * uAuroraStrength * 0.45;
            }

            float starVal = hash(floor(dir.xz * 240.0 + dir.y * 120.0));
            if (starVal > 0.9965 && h > 0.22 && uTopColor.r < 0.12) {
              col += vec3(0.85, 0.9, 1.0) * smoothstep(0.22, 0.6, h) * 0.65;
            }

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.group.add(skyDome);

    // 3-Point Cinematic Lighting Rig
    this.fillLight = new THREE.HemisphereLight('#839ec7', '#33271d', 1.0);
    this.group.add(this.fillLight);

    this.keyLight = new THREE.DirectionalLight('#ffd7a3', 2.5);
    this.keyLight.position.set(28, 38, 22);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1536, 1536);
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 110;
    const d = 36;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.group.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#648fd1', 1.25);
    this.rimLight.position.set(-28, 18, -24);
    this.group.add(this.rimLight);

    this.buildCombatPlatform();
    this.buildPerimeterArchitecture();
    this.buildArenaPillars();

    this.props = new ArenaPropSystem(this.assets, this.isSoftwareGl);
    this.group.add(this.props.group);

    this.group.add(this.outerDetailGroup);
    this.outerDetailGroup.add(this.biomeGroup);
    this.scene.add(this.group);

    this.loadArena('elemental_temple');
  }

  getArenaId(): MultiplayerArenaId {
    return this.currentArenaId;
  }

  private trackBiomeGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.biomeGeometries.push(geo);
    return geo;
  }

  private trackBiomeMat<T extends THREE.Material>(mat: T): T {
    this.biomeMaterials.push(mat);
    return mat;
  }

  private disposeBiomeEnvironment(): void {
    while (this.biomeGroup.children.length > 0) {
      this.biomeGroup.remove(this.biomeGroup.children[0]);
    }
    for (const geo of this.biomeGeometries) geo.dispose();
    for (const mat of this.biomeMaterials) mat.dispose();
    this.biomeGeometries = [];
    this.biomeMaterials = [];
    this.ambientParticles = null;
    this.ambientParticleBaseY = null;
    this.ambientParticleSpeeds = null;
    this.spinningRings = [];
    this.glowingMoatMat = null;
  }

  loadArena(rawArenaId: string): void {
    const arenaId = normalizeArenaId(rawArenaId);
    const config = MULTIPLAYER_ARENAS[arenaId];
    const palette = config.palette;
    this.currentArenaId = arenaId;

    this.disposeBiomeEnvironment();

    // Update sky shader, fog & 3-point lighting rig
    this.skyMat.uniforms.uTopColor.value.set(palette.skyTopHex);
    this.skyMat.uniforms.uMidColor.value.set(palette.skyMidHex);
    this.skyMat.uniforms.uHorizonColor.value.set(palette.skyHorizonHex);
    this.skyMat.uniforms.uSunGlowColor.value.set(palette.sunGlowHex);
    this.skyMat.uniforms.uAuroraStrength.value = arenaId === 'frozen_sanctuary' ? 1.0 : 0.0;

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.set(palette.fogHex);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(palette.fogHex);
      this.scene.fog.density = palette.fogDensity;
    }

    this.keyLight.color.set(palette.keyLightHex);
    this.keyLight.intensity = palette.keyLightIntensity;
    this.fillLight.color.set(palette.hemiSkyHex);
    this.fillLight.groundColor.set(palette.hemiGroundHex);
    this.fillLight.intensity = palette.hemiIntensity;
    this.rimLight.color.set(palette.rimLightHex);
    this.rimLight.intensity = palette.rimLightIntensity;

    // Update core platform & pillar tints
    this.floorMat.color.set(palette.floorHex);
    this.subPlinthMat.color.set(palette.subPlinthHex);
    this.bronzeTrimMat.color.set(palette.trimMetalHex);
    this.pillarMat.color.set(palette.pillarHex);

    this.flameShaderMats.forEach((m, i) => {
      m.uniforms.uColor.value.set(palette.flamePalette[i % 4]);
    });
    this.brazierLights.forEach((pt, i) => {
      pt.color.set(palette.flamePalette[(i * 2) % 4]);
    });

    // Build biome-specific surrounding environment
    switch (arenaId) {
      case 'volcanic_domain':
        this.buildVolcanicDomain(palette.valleyHex, palette.mountainHex, palette.particleHex);
        break;
      case 'frozen_sanctuary':
        this.buildFrozenSanctuary(palette.valleyHex, palette.mountainHex, palette.particleHex);
        break;
      case 'sky_kingdom':
        this.buildSkyKingdom(palette.valleyHex, palette.trimMetalHex, palette.particleHex);
        break;
      case 'forgotten_forest':
        this.buildForgottenForest(palette.valleyHex, palette.mountainHex, palette.particleHex);
        break;
      default:
        this.buildElementalTemple(palette.valleyHex, palette.mountainHex, palette.mountainHue, palette.mountainSat, palette.particleHex);
        break;
    }
  }

  private createAmbientParticles(
    count: number,
    colorHex: string,
    mode: 'rise' | 'fall' | 'hover',
    size: number,
    spreadRadius: number,
    minY: number,
    maxY: number,
  ): void {
    const safeCount = this.isSoftwareGl ? Math.min(count, 60) : count;
    const positions = new Float32Array(safeCount * 3);
    const baseY = new Float32Array(safeCount);
    const speeds = new Float32Array(safeCount);

    for (let i = 0; i < safeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 10 + Math.random() * spreadRadius;
      const y = minY + Math.random() * (maxY - minY);
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(a) * r;
      baseY[i] = y;
      speeds[i] = 0.6 + Math.random() * 1.4;
    }

    const geo = this.trackBiomeGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = this.trackBiomeMat(
      new THREE.PointsMaterial({
        color: colorHex,
        size,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    const pts = new THREE.Points(geo, mat);
    this.ambientParticles = pts;
    this.ambientParticleBaseY = baseY;
    this.ambientParticleSpeeds = speeds;
    this.ambientParticleDriftMode = mode;
    this.biomeGroup.add(pts);
  }

  private buildElementalTemple(
    valleyHex: string,
    mountainHex: string,
    hue: number,
    sat: number,
    particleHex: string,
  ): void {
    const groundMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: valleyHex, roughness: 0.95, metalness: 0.04 }),
    );
    const valleyGeo = this.trackBiomeGeo(new THREE.RingGeometry(ARENA_RADIUS + 1.5, 245, 48));
    valleyGeo.rotateX(-Math.PI / 2);
    const valley = new THREE.Mesh(valleyGeo, groundMat);
    valley.position.y = -6.8;
    valley.receiveShadow = true;
    this.biomeGroup.add(valley);

    const peakCount = 48;
    const peakGeo = this.trackBiomeGeo(new THREE.ConeGeometry(30, 64, 5));
    const peakMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: mountainHex,
        roughness: 0.94,
        metalness: 0.04,
        flatShading: true,
      }),
    );
    const peakInst = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    for (let i = 0; i < peakCount; i++) {
      const layer = i % 2;
      const angle = (i / peakCount) * Math.PI * 2 + layer * 0.06;
      const dist = layer === 0 ? 115 + (i % 4) * 14 : 155 + (i % 5) * 16;
      const scaleH = (layer === 0 ? 0.66 : 1.08) + ((i * 37) % 9) * 0.1;
      const scaleW = 1.2 + ((i * 19) % 7) * 0.22;
      const scaleD = 0.78 + ((i * 13) % 5) * 0.18;
      dummy.position.set(Math.cos(angle) * dist, -10 + 28 * scaleH * 0.5, Math.sin(angle) * dist);
      dummy.rotation.set(0.06 * ((i % 3) - 1), angle * 1.9, 0.08 * ((i % 2) - 0.5));
      dummy.scale.set(scaleW, scaleH, scaleD);
      dummy.updateMatrix();
      peakInst.setMatrixAt(i, dummy.matrix);

      tint.setHSL(hue, sat, layer === 0 ? 0.17 + (i % 3) * 0.02 : 0.12 + (i % 3) * 0.02);
      peakInst.setColorAt(i, tint);
    }
    peakInst.computeBoundingSphere();
    this.biomeGroup.add(peakInst);

    const rockCount = 24;
    const rockGeo = this.trackBiomeGeo(new THREE.DodecahedronGeometry(3.4, 0));
    const rockMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#2a2e38',
        roughness: 0.88,
        metalness: 0.08,
        flatShading: true,
      }),
    );
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const angle = (i / rockCount) * Math.PI * 2;
      const dist = ARENA_RADIUS + 9 + (i % 3) * 5;
      const s = 0.75 + (i % 4) * 0.35;
      dummy.position.set(Math.cos(angle) * dist, -5.2, Math.sin(angle) * dist);
      dummy.rotation.set(i * 0.4, angle, i * 0.2);
      dummy.scale.set(s * 1.4, s * 0.9, s);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.computeBoundingSphere();
    this.biomeGroup.add(rockInst);

    this.createAmbientParticles(110, particleHex, 'hover', 0.42, 34, 2, 16);
  }

  private buildVolcanicDomain(_valleyHex: string, mountainHex: string, particleHex: string): void {
    // Glowing animated molten magma sea encircling the caldera
    const lavaGeo = this.trackBiomeGeo(new THREE.RingGeometry(ARENA_RADIUS + 0.5, 240, 64));
    lavaGeo.rotateX(-Math.PI / 2);
    const lavaMat = this.trackBiomeMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vPos;
          void main() {
            vUv = uv;
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vPos;
          uniform float uTime;
          void main() {
            float flow = sin(vPos.x * 0.11 + uTime * 0.8) * cos(vPos.z * 0.11 - uTime * 0.6);
            float crack = smoothstep(-0.3, 0.75, flow + sin(length(vPos.xz) * 0.22 - uTime * 0.9) * 0.45);
            vec3 darkCrust = vec3(0.14, 0.04, 0.03);
            vec3 magma = vec3(1.0, 0.34, 0.05);
            vec3 core = vec3(1.0, 0.78, 0.22);
            vec3 col = mix(darkCrust, magma, crack);
            col = mix(col, core, smoothstep(0.76, 1.0, crack));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    this.glowingMoatMat = lavaMat;
    const lavaSea = new THREE.Mesh(lavaGeo, lavaMat);
    lavaSea.position.y = -6.2;
    this.biomeGroup.add(lavaSea);

    // Jagged obsidian caldera spires
    const spireCount = 34;
    const spireGeo = this.trackBiomeGeo(new THREE.ConeGeometry(12, 54, 6));
    const spireMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: mountainHex,
        roughness: 0.72,
        metalness: 0.22,
        flatShading: true,
      }),
    );
    const spireInst = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < spireCount; i++) {
      const a = (i / spireCount) * Math.PI * 2;
      const dist = 54 + (i % 4) * 26;
      const sH = 0.75 + ((i * 23) % 7) * 0.2;
      dummy.position.set(Math.cos(a) * dist, -9 + 20 * sH * 0.5, Math.sin(a) * dist);
      dummy.rotation.set(((i % 3) - 1) * 0.14, a * 2.1, ((i % 2) - 0.5) * 0.16);
      dummy.scale.set(0.85 + (i % 3) * 0.45, sH, 0.8 + (i % 4) * 0.25);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);
    }
    spireInst.computeBoundingSphere();
    this.biomeGroup.add(spireInst);

    this.createAmbientParticles(160, particleHex, 'rise', 0.46, 38, -2, 22);
  }

  private buildFrozenSanctuary(valleyHex: string, mountainHex: string, particleHex: string): void {
    const iceGeo = this.trackBiomeGeo(new THREE.RingGeometry(ARENA_RADIUS + 1.0, 240, 56));
    iceGeo.rotateX(-Math.PI / 2);
    const iceMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: valleyHex,
        roughness: 0.24,
        metalness: 0.28,
      }),
    );
    const frozenLake = new THREE.Mesh(iceGeo, iceMat);
    frozenLake.position.y = -6.4;
    frozenLake.receiveShadow = true;
    this.biomeGroup.add(frozenLake);

    // Translucent glacial crystal clusters ringing the horizon
    const crystalCount = 38;
    const crystalGeo = this.trackBiomeGeo(new THREE.OctahedronGeometry(7.2, 0));
    const crystalMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#80d4ff',
        emissive: '#0c4a6e',
        emissiveIntensity: 0.42,
        roughness: 0.16,
        metalness: 0.25,
        transparent: true,
        opacity: 0.86,
        flatShading: true,
      }),
    );
    const crystalInst = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < crystalCount; i++) {
      const a = (i / crystalCount) * Math.PI * 2;
      const dist = 48 + (i % 4) * 20;
      const sH = 1.6 + (i % 5) * 0.65;
      dummy.position.set(Math.cos(a) * dist, -3 + sH * 3.2, Math.sin(a) * dist);
      dummy.rotation.set(((i % 3) - 1) * 0.18, a, ((i % 2) - 0.5) * 0.2);
      dummy.scale.set(0.65 + (i % 3) * 0.22, sH, 0.55 + (i % 2) * 0.25);
      dummy.updateMatrix();
      crystalInst.setMatrixAt(i, dummy.matrix);
    }
    crystalInst.computeBoundingSphere();
    this.biomeGroup.add(crystalInst);

    // Outer snow peaks
    const peakGeo = this.trackBiomeGeo(new THREE.ConeGeometry(34, 72, 5));
    const peakMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: mountainHex, roughness: 0.72, metalness: 0.1, flatShading: true }),
    );
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, 28);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const dist = 140 + (i % 3) * 24;
      dummy.position.set(Math.cos(a) * dist, 18, Math.sin(a) * dist);
      dummy.rotation.set(0, a * 1.4, 0);
      dummy.scale.set(1.2, 0.8 + (i % 4) * 0.2, 1.0);
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
    }
    peaks.computeBoundingSphere();
    this.biomeGroup.add(peaks);

    this.createAmbientParticles(180, particleHex, 'fall', 0.48, 38, 1, 24);
  }

  private buildSkyKingdom(valleyHex: string, trimMetalHex: string, particleHex: string): void {
    // Sea of clouds below floating citadel
    const cloudGeo = this.trackBiomeGeo(new THREE.SphereGeometry(14, 10, 8));
    const cloudMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: valleyHex,
        roughness: 0.92,
        metalness: 0.0,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const cloudCount = 46;
    const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cloudCount; i++) {
      const a = (i / cloudCount) * Math.PI * 2;
      const dist = 42 + (i % 5) * 28;
      dummy.position.set(Math.cos(a) * dist, -15 - (i % 4) * 3.5, Math.sin(a) * dist);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(1.8 + (i % 3) * 0.7, 0.48 + (i % 2) * 0.16, 1.4 + (i % 4) * 0.4);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.computeBoundingSphere();
    this.biomeGroup.add(clouds);

    // Three rotating golden astrolabe wind rings framing the sky citadel
    const ringMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: trimMetalHex,
        emissive: '#785a12',
        emissiveIntensity: 0.28,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );
    const ringRadii = [44, 52, 61];
    ringRadii.forEach((radius, idx) => {
      const rGeo = this.trackBiomeGeo(new THREE.TorusGeometry(radius, 0.35 + idx * 0.08, 8, 64));
      const ring = new THREE.Mesh(rGeo, ringMat);
      ring.position.y = 5 + idx * 6.5;
      ring.rotation.x = Math.PI * 0.5 + (idx === 1 ? 0.18 : idx === 2 ? -0.14 : 0.06);
      this.spinningRings.push(ring);
      this.biomeGroup.add(ring);
    });

    this.createAmbientParticles(110, particleHex, 'hover', 0.42, 36, 2, 18);
  }

  private buildForgottenForest(valleyHex: string, mountainHex: string, particleHex: string): void {
    const mossGeo = this.trackBiomeGeo(new THREE.RingGeometry(ARENA_RADIUS + 1.0, 240, 48));
    mossGeo.rotateX(-Math.PI / 2);
    const mossMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: valleyHex, roughness: 0.96, metalness: 0.02 }),
    );
    const forestFloor = new THREE.Mesh(mossGeo, mossMat);
    forestFloor.position.y = -6.5;
    forestFloor.receiveShadow = true;
    this.biomeGroup.add(forestFloor);

    // Towering ancient canopy trees using two InstancedMeshes (trunks + crowns)
    const treeCount = 42;
    const trunkGeo = this.trackBiomeGeo(new THREE.CylinderGeometry(1.1, 2.2, 34, 7));
    const trunkMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: '#3b2f24', roughness: 0.95, metalness: 0.02, flatShading: true }),
    );
    const crownGeo = this.trackBiomeGeo(new THREE.DodecahedronGeometry(9.5, 0));
    const crownMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: mountainHex, roughness: 0.88, metalness: 0.04, flatShading: true }),
    );

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + (i % 2) * 0.05;
      const dist = 44 + (i % 4) * 18;
      const hScale = 0.85 + (i % 4) * 0.25;
      dummy.position.set(Math.cos(a) * dist, -6 + 17 * hScale, Math.sin(a) * dist);
      dummy.rotation.set(0, a * 1.7, ((i % 3) - 1) * 0.04);
      dummy.scale.set(1, hScale, 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.cos(a) * dist, -6 + 32 * hScale, Math.sin(a) * dist);
      dummy.scale.set(1.1 + (i % 3) * 0.25, 0.72 + (i % 2) * 0.22, 1.05 + (i % 3) * 0.2);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    }
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    this.biomeGroup.add(trunks, crowns);

    // Floating emerald spirit fireflies
    this.createAmbientParticles(140, particleHex, 'hover', 0.5, 34, 1.5, 16);
  }

  private createBrazierFlameMaterial(colorHex: string): THREE.ShaderMaterial {
    const c = new THREE.Color(colorHex);
    const mat = this.assets.trackMaterial(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: c },
        },
        vertexShader: `
          varying vec2 vUv;
          uniform float uTime;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float sway = sin(uTime * 6.0 + pos.y * 5.0) * 0.08 * uv.y;
            pos.x += sway;
            pos.z += cos(uTime * 5.2 + pos.y * 4.5) * 0.08 * uv.y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          uniform vec3 uColor;
          uniform float uTime;
          void main() {
            float flicker = 0.78 + 0.22 * sin(uTime * 11.0 + vUv.y * 8.0);
            float alpha = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
            vec3 col = mix(uColor * 1.4, vec3(1.0, 0.96, 0.75), (1.0 - vUv.y) * 0.65) * flicker;
            gl_FragColor = vec4(col, alpha * 0.92);
          }
        `,
      }),
    );
    this.flameShaderMats.push(mat);
    return mat;
  }

  private buildCombatPlatform(): void {
    this.floorMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.floorColorMap,
        bumpMap: this.textures.floorBumpMap,
        bumpScale: 0.09,
        roughness: 0.8,
        metalness: 0.08,
      }),
    );

    const floorGeo = this.assets.trackGeometry(new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.6, 2.4, 56));
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    floorMesh.position.y = -1.2;
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);

    this.subPlinthMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#232833',
        roughness: 0.9,
        metalness: 0.1,
      }),
    );
    const subPlinthGeo = this.assets.trackGeometry(
      new THREE.CylinderGeometry(ARENA_RADIUS + 2.8, ARENA_RADIUS + 5.2, 4.6, 40),
    );
    const subPlinth = new THREE.Mesh(subPlinthGeo, this.subPlinthMat);
    subPlinth.position.y = -4.55;
    subPlinth.receiveShadow = true;
    this.group.add(subPlinth);

    this.bronzeTrimMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#b8833e',
        roughness: 0.34,
        metalness: 0.85,
      }),
    );
    const outerRingGeo = this.assets.trackGeometry(new THREE.RingGeometry(ARENA_RADIUS - 0.55, ARENA_RADIUS - 0.15, 64));
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerRing = new THREE.Mesh(outerRingGeo, this.bronzeTrimMat);
    outerRing.position.y = 0.022;
    outerRing.receiveShadow = true;
    this.group.add(outerRing);

    const runeGeo = this.assets.trackGeometry(new THREE.CircleGeometry(ARENA_RADIUS * 0.84, 64));
    runeGeo.rotateX(-Math.PI / 2);
    const runeMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        map: this.textures.runeRingMap,
        transparent: true,
        opacity: 0.88,
        roughness: 0.45,
        metalness: 0.45,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const runeDisc = new THREE.Mesh(runeGeo, runeMat);
    runeDisc.position.y = 0.028;
    runeDisc.receiveShadow = true;
    this.group.add(runeDisc);
  }

  private buildPerimeterArchitecture(): void {
    this.pillarMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.pillarColorMap,
        bumpMap: this.textures.pillarBumpMap,
        bumpScale: 0.07,
        roughness: 0.82,
        metalness: 0.1,
      }),
    );

    const rimCount = 32;
    const curbGeo = this.assets.trackGeometry(new THREE.BoxGeometry(6.4, 0.95, 1.35));
    const curbInst = new THREE.InstancedMesh(curbGeo, this.pillarMat, rimCount);
    curbInst.receiveShadow = true;
    curbInst.castShadow = !this.isSoftwareGl;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < rimCount; i++) {
      const angle = (i / rimCount) * Math.PI * 2;
      const r = ARENA_RADIUS + 0.45;
      dummy.position.set(Math.cos(angle) * r, 0.38, Math.sin(angle) * r);
      dummy.rotation.set(0, -angle + Math.PI / 2, 0);
      dummy.scale.set(1, i % 2 === 0 ? 1.25 : 0.85, 1);
      dummy.updateMatrix();
      curbInst.setMatrixAt(i, dummy.matrix);
    }
    curbInst.computeBoundingSphere();
    this.group.add(curbInst);

    const archCount = 8;
    const baseGeo = this.assets.trackGeometry(new THREE.BoxGeometry(3.4, 1.4, 2.3));
    const shaftGeo = this.assets.trackGeometry(new THREE.BoxGeometry(2.1, 7.8, 1.55));
    const capGeo = this.assets.trackGeometry(new THREE.BoxGeometry(3.0, 0.95, 2.0));
    const trimBandGeo = this.assets.trackGeometry(new THREE.BoxGeometry(2.3, 0.32, 1.68));
    const flameConeGeo = this.assets.trackGeometry(new THREE.ConeGeometry(0.65, 1.85, 10, 4, true));
    const flameColors = ['#ff6b1a', '#38bdf8', '#d97706', '#2dd4bf'];

    for (let i = 0; i < archCount; i++) {
      const angle = (i / archCount) * Math.PI * 2 + Math.PI / 8;
      const r = ARENA_RADIUS + 2.0;
      const monolith = new THREE.Group();
      monolith.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      monolith.rotation.y = -angle + Math.PI / 2;

      const base = new THREE.Mesh(baseGeo, this.pillarMat);
      base.position.y = 0.7;
      base.castShadow = !this.isSoftwareGl;
      base.receiveShadow = true;

      const shaft = new THREE.Mesh(shaftGeo, this.pillarMat);
      shaft.position.y = 5.3;
      shaft.castShadow = !this.isSoftwareGl;
      shaft.receiveShadow = true;

      const cap = new THREE.Mesh(capGeo, this.pillarMat);
      cap.position.y = 9.6;
      cap.castShadow = !this.isSoftwareGl;

      const band = new THREE.Mesh(trimBandGeo, this.bronzeTrimMat);
      band.position.y = 8.6;

      const flameMat = this.createBrazierFlameMaterial(flameColors[i % 4]);
      const flameCone = new THREE.Mesh(flameConeGeo, flameMat);
      flameCone.position.y = 10.9;
      this.brazierFlames.push(flameCone);

      monolith.add(base, shaft, cap, band, flameCone);
      this.group.add(monolith);

      if (i % 2 === 0) {
        const pt = new THREE.PointLight(flameColors[i % 4], 9.5, 28, 1.6);
        pt.position.set(Math.cos(angle) * (r - 1.2), 4.8, Math.sin(angle) * (r - 1.2));
        this.group.add(pt);
        this.brazierLights.push(pt);
      }
    }
  }

  private buildArenaPillars(): void {
    const emberShaderMat = this.createBrazierFlameMaterial('#ff7b24');
    const flameGeo = this.assets.trackGeometry(new THREE.ConeGeometry(0.55, 1.55, 10, 4, true));

    for (const p of ARENA_PILLARS) {
      const pillarGroup = new THREE.Group();
      pillarGroup.position.set(p.x, 0, p.z);

      const lowerBase = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 1.1, p.radius * 1.24, 0.55, 8)),
        this.pillarMat,
      );
      lowerBase.position.y = 0.275;
      lowerBase.castShadow = !this.isSoftwareGl;
      lowerBase.receiveShadow = true;

      const upperBase = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 0.96, p.radius * 1.08, 0.55, 8)),
        this.pillarMat,
      );
      upperBase.position.y = 0.825;
      upperBase.castShadow = !this.isSoftwareGl;
      upperBase.receiveShadow = true;

      const shaft = new THREE.Mesh(
        this.assets.trackGeometry(
          new THREE.CylinderGeometry(p.radius * 0.8, p.radius * 0.9, p.height - 1.9, 12),
        ),
        this.pillarMat,
      );
      shaft.position.y = 1.1 + (p.height - 1.9) * 0.5;
      shaft.castShadow = !this.isSoftwareGl;
      shaft.receiveShadow = true;

      const lowCollar = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 0.96, p.radius * 0.96, 0.25, 12)),
        this.bronzeTrimMat,
      );
      lowCollar.position.y = 1.22;

      const topCollar = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 0.95, p.radius * 0.95, 0.34, 12)),
        this.bronzeTrimMat,
      );
      topCollar.position.y = p.height - 0.95;

      const cap = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 1.14, p.radius * 0.84, 0.82, 8)),
        this.pillarMat,
      );
      cap.position.y = p.height - 0.41;
      cap.castShadow = !this.isSoftwareGl;

      const flame = new THREE.Mesh(flameGeo, emberShaderMat);
      flame.position.y = p.height + 0.72;
      this.brazierFlames.push(flame);

      pillarGroup.add(lowerBase, upperBase, shaft, lowCollar, topCollar, cap, flame);
      this.group.add(pillarGroup);
    }
  }

  applyQualityPreset(quality: GraphicsQuality): void {
    const preset = GRAPHICS_PRESETS[quality];
    if (this.scene.fog instanceof THREE.FogExp2) {
      const baseDensity = MULTIPLAYER_ARENAS[this.currentArenaId].palette.fogDensity;
      this.scene.fog.density = quality === 'low' ? baseDensity * 1.25 : baseDensity;
    }
    this.outerDetailGroup.visible = preset.environmentDetail !== 'minimal';

    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = preset.shadowsEnabled;
      if (this.keyLight.shadow.mapSize.width !== preset.shadowMapSize) {
        this.keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
    }
  }

  applyArenaTheme(spec?: CosmeticAppearanceSpec): void {
    const base = MULTIPLAYER_ARENAS[this.currentArenaId].palette;
    const horizonHex = spec?.arenaSkyHorizonHex || base.skyHorizonHex;
    const flameHex = spec?.arenaFlameHex;
    const floorHex = spec?.arenaFloorHex || base.floorHex;

    this.skyMat.uniforms.uHorizonColor.value.set(horizonHex);
    this.floorMat.color.set(floorHex);

    if (flameHex) {
      for (const m of this.flameShaderMats) {
        m.uniforms.uColor.value.set(flameHex);
      }
      for (const pt of this.brazierLights) {
        pt.color.set(flameHex);
      }
    } else {
      this.flameShaderMats.forEach((m, i) => m.uniforms.uColor.value.set(base.flamePalette[i % 4]));
      this.brazierLights.forEach((pt, i) => pt.color.set(base.flamePalette[(i * 2) % 4]));
    }
  }

  update(elapsed: number): void {
    this.skyMat.uniforms.uTime.value = elapsed;
    for (let i = 0; i < this.flameShaderMats.length; i++) {
      this.flameShaderMats[i].uniforms.uTime.value = elapsed + i * 0.7;
    }
    for (let i = 0; i < this.brazierLights.length; i++) {
      this.brazierLights[i].intensity = 9.0 + Math.sin(elapsed * 5.2 + i * 1.9) * 1.8;
    }

    if (this.glowingMoatMat) {
      this.glowingMoatMat.uniforms.uTime.value = elapsed;
    }

    for (let i = 0; i < this.spinningRings.length; i++) {
      this.spinningRings[i].rotation.z = elapsed * (i % 2 === 0 ? 0.08 : -0.06);
    }

    if (this.ambientParticles && this.ambientParticleBaseY && this.ambientParticleSpeeds) {
      const attr = this.ambientParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const count = this.ambientParticleBaseY.length;
      for (let i = 0; i < count; i++) {
        const s = this.ambientParticleSpeeds[i];
        if (this.ambientParticleDriftMode === 'rise') {
          arr[i * 3 + 1] = ((this.ambientParticleBaseY[i] + elapsed * s * 2.2) % 24) - 2;
        } else if (this.ambientParticleDriftMode === 'fall') {
          let y = this.ambientParticleBaseY[i] - elapsed * s * 1.6;
          y = ((y % 24) + 24) % 24;
          arr[i * 3 + 1] = y + 1;
        } else {
          arr[i * 3 + 1] = this.ambientParticleBaseY[i] + Math.sin(elapsed * s + i) * 0.9;
        }
      }
      attr.needsUpdate = true;
    }
  }

  dispose(): void {
    this.disposeBiomeEnvironment();
  }
}
