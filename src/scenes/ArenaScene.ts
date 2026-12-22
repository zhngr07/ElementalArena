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

            if (h > 0.01) {
              vec2 cloudUv = dir.xz / (h + 0.28) * 1.15 + vec2(uTime * 0.008, uTime * 0.004);
              float c = noise(cloudUv * 1.8) * 0.6 + noise(cloudUv * 3.9) * 0.4;
              float cloudMask = smoothstep(0.46, 0.80, c) * smoothstep(0.01, 0.20, h) * (1.0 - smoothstep(0.55, 0.92, h));
              vec3 cloudTint = mix(uHorizonColor, vec3(0.98, 0.97, 0.95), 0.72);
              col = mix(col, cloudTint, cloudMask * (uTopColor.r > 0.14 ? 0.62 : 0.30));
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

  private createSoftParticleTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255, 250, 232, 1)');
      grad.addColorStop(0.35, 'rgba(255, 244, 214, 0.72)');
      grad.addColorStop(0.7, 'rgba(255, 235, 190, 0.2)');
      grad.addColorStop(1, 'rgba(255, 235, 190, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  private createBannerTexture(): THREE.CanvasTexture {
    const w = 128;
    const h = 320;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#7c1d22');
      grad.addColorStop(0.55, '#9d282e');
      grad.addColorStop(1, '#5e1518');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Vertical woven stripe subtle shade
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, 14, h);
      ctx.fillRect(w - 14, 0, 14, h);

      // Antique brass trim frame
      ctx.strokeStyle = '#d4af68';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, w - 24, h - 44);

      // Inner hairline border
      ctx.strokeStyle = 'rgba(243,223,176,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, w - 40, h - 60);

      // Central sanctuary diamond emblem
      ctx.save();
      ctx.translate(w / 2, h * 0.4);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#e5c682';
      ctx.lineWidth = 5;
      ctx.strokeRect(-22, -22, 44, 44);
      ctx.fillStyle = 'rgba(229,198,130,0.22)';
      ctx.fillRect(-14, -14, 28, 28);
      ctx.restore();

      // Swallowtail bottom notch cutout tint
      ctx.fillStyle = '#3d0c0f';
      ctx.fillRect(0, h - 18, w, 18);
      ctx.fillStyle = '#d4af68';
      ctx.fillRect(10, h - 22, w - 20, 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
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
    const safeCount = this.isSoftwareGl ? Math.min(count, 50) : count;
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
    const spriteMap = this.createSoftParticleTexture();
    const mat = this.trackBiomeMat(
      new THREE.PointsMaterial({
        color: colorHex,
        map: spriteMap,
        size,
        transparent: true,
        opacity: 0.62,
        alphaTest: 0.02,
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
    _valleyHex: string,
    _mountainHex: string,
    hue: number,
    sat: number,
    particleHex: string,
  ): void {
    // 1. Soft sunlit cloud sea & atmospheric basin far below the floating sanctuary
    const seaMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#c8daee',
        roughness: 0.96,
        metalness: 0.0,
      }),
    );
    const valleyGeo = this.trackBiomeGeo(new THREE.RingGeometry(ARENA_RADIUS + 2.0, 270, 48));
    valleyGeo.rotateX(-Math.PI / 2);
    const valley = new THREE.Mesh(valleyGeo, seaMat);
    valley.position.y = -24;
    this.biomeGroup.add(valley);

    // 2. Soft sunlit cloud banks drifting across lower horizon
    const cloudPuffGeo = this.trackBiomeGeo(new THREE.SphereGeometry(20, 14, 10));
    const cloudPuffMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#f2f6fb',
        roughness: 0.98,
        metalness: 0.0,
        transparent: true,
        opacity: 0.84,
      }),
    );
    const cloudCount = 38;
    const cloudInst = new THREE.InstancedMesh(cloudPuffGeo, cloudPuffMat, cloudCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cloudCount; i++) {
      const a = (i / cloudCount) * Math.PI * 2;
      const dist = 58 + (i % 5) * 26;
      dummy.position.set(Math.cos(a) * dist, -12 - (i % 3) * 4.0, Math.sin(a) * dist);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(2.1 + (i % 3) * 0.65, 0.36 + (i % 2) * 0.14, 1.35 + (i % 4) * 0.35);
      dummy.updateMatrix();
      cloudInst.setMatrixAt(i, dummy.matrix);
    }
    cloudInst.computeBoundingSphere();
    this.biomeGroup.add(cloudInst);

    // 3. Soft distant hazy mountain ridges along the horizon (low profile, sky-tinted so they never clutter UI)
    const peakCount = 42;
    const peakGeo = this.trackBiomeGeo(new THREE.ConeGeometry(42, 62, 6));
    const peakMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#88a6cc',
        roughness: 0.98,
        metalness: 0.0,
        flatShading: true,
      }),
    );
    const peakInst = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
    const tint = new THREE.Color();
    for (let i = 0; i < peakCount; i++) {
      const layer = i % 2;
      const angle = (i / peakCount) * Math.PI * 2 + layer * 0.08;
      const dist = layer === 0 ? 175 + (i % 4) * 16 : 210 + (i % 5) * 18;
      const scaleH = (layer === 0 ? 0.36 : 0.56) + ((i * 29) % 7) * 0.05;
      dummy.position.set(Math.cos(angle) * dist, -19 + 18 * scaleH, Math.sin(angle) * dist);
      dummy.rotation.set(0.02 * ((i % 3) - 1), angle * 1.4, 0.03 * ((i % 2) - 0.5));
      dummy.scale.set(1.35 + (i % 3) * 0.35, scaleH, 0.8 + (i % 2) * 0.2);
      dummy.updateMatrix();
      peakInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(hue, sat * 0.65, layer === 0 ? 0.62 + (i % 3) * 0.025 : 0.70 + (i % 3) * 0.02);
      peakInst.setColorAt(i, tint);
    }
    peakInst.computeBoundingSphere();
    this.biomeGroup.add(peakInst);

    // 4. Shared Stylized-Realist Architecture, Stone & Foliage Materials
    const ruinStoneMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#d6d0c5',
        map: this.textures.pillarColorMap,
        bumpMap: this.textures.pillarBumpMap,
        bumpScale: 0.065,
        roughness: 0.8,
        metalness: 0.06,
      }),
    );
    const ruinTrimMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#a8a29a',
        map: this.textures.pillarColorMap,
        roughness: 0.86,
        metalness: 0.06,
      }),
    );
    const islandRockMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#737d8c',
        map: this.textures.pillarColorMap,
        bumpMap: this.textures.pillarBumpMap,
        bumpScale: 0.08,
        roughness: 0.92,
        metalness: 0.04,
        flatShading: true,
      }),
    );
    const mossCapMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#587849',
        roughness: 0.94,
        metalness: 0.02,
        flatShading: true,
      }),
    );
    const bannerTex = this.createBannerTexture();
    const bannerCrimsonMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.84,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
    );
    const brassMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#c9a35b',
        roughness: 0.34,
        metalness: 0.78,
      }),
    );
    const trunkMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({
        color: '#4e392b',
        roughness: 0.94,
        metalness: 0.02,
        flatShading: true,
      }),
    );
    const crimsonTopMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: '#c44b37', roughness: 0.86, metalness: 0.02, flatShading: true }),
    );
    const crimsonLowMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: '#8f2e25', roughness: 0.9, metalness: 0.02, flatShading: true }),
    );
    const sageTopMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: '#6b8c52', roughness: 0.86, metalness: 0.02, flatShading: true }),
    );
    const sageLowMat = this.trackBiomeMat(
      new THREE.MeshStandardMaterial({ color: '#476138', roughness: 0.9, metalness: 0.02, flatShading: true }),
    );

    // Helper: Stylized Multi-Clustered Tree (tapered trunk + branches + layered flat-shaded foliage)
    const trunkGeo = this.trackBiomeGeo(new THREE.CylinderGeometry(0.18, 0.44, 4.8, 7));
    const branchGeo = this.trackBiomeGeo(new THREE.CylinderGeometry(0.09, 0.17, 2.2, 5));
    const leafGeo = this.trackBiomeGeo(new THREE.DodecahedronGeometry(1.75, 0));

    const buildStylizedTree = (crimson: boolean, scale: number, seed: number): THREE.Group => {
      const tGrp = new THREE.Group();
      tGrp.scale.setScalar(scale);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 2.3;
      trunk.rotation.z = (seed % 2 === 0 ? 1 : -1) * 0.06;
      tGrp.add(trunk);

      const brL = new THREE.Mesh(branchGeo, trunkMat);
      brL.position.set(-0.65, 3.6, 0.25);
      brL.rotation.set(0.18, 0, 0.56);
      const brR = new THREE.Mesh(branchGeo, trunkMat);
      brR.position.set(0.68, 3.9, -0.2);
      brR.rotation.set(-0.15, 0, -0.48);
      tGrp.add(brL, brR);

      const topMat = crimson ? crimsonTopMat : sageTopMat;
      const lowMat = crimson ? crimsonLowMat : sageLowMat;

      const clusters: Array<[number, number, number, number, number, number, boolean]> = [
        [0, 5.2, 0, 1.35, 0.62, 1.25, true],
        [-1.35, 4.5, 0.45, 0.98, 0.52, 0.92, false],
        [1.42, 4.75, -0.25, 1.05, 0.54, 0.98, true],
        [0.15, 5.95, 0.15, 0.92, 0.5, 0.88, true],
        [-0.45, 4.35, -0.95, 0.95, 0.48, 0.86, false],
      ];
      clusters.forEach(([x, y, z, sx, sy, sz, isTop], ci) => {
        const puff = new THREE.Mesh(leafGeo, isTop ? topMat : lowMat);
        puff.position.set(x, y, z);
        puff.scale.set(sx, sy, sz);
        puff.rotation.set(ci * 0.4, seed + ci * 0.8, 0.12 * (ci % 2 === 0 ? 1 : -1));
        tGrp.add(puff);
      });
      return tGrp;
    };

    // 5. Layered Rugged Floating Sky Islands (stepped rocky strata instead of smooth upside-down cones)
    const cragRockGeo = this.trackBiomeGeo(new THREE.DodecahedronGeometry(6.2, 0));
    const spireRockGeo = this.trackBiomeGeo(new THREE.ConeGeometry(3.2, 11.5, 6));
    spireRockGeo.rotateX(Math.PI);
    const grassPlateauGeo = this.trackBiomeGeo(new THREE.CylinderGeometry(6.4, 5.8, 1.3, 8));
    const miniColGeo = this.trackBiomeGeo(new THREE.CylinderGeometry(0.42, 0.52, 4.8, 7));

    const islandSpecs = [
      { x: -58, y: 12, z: -72, scale: 1.25, hasTree: true, hasRuin: false },
      { x: 60, y: 14, z: -76, scale: 1.35, hasTree: false, hasRuin: true },
      { x: -34, y: 26, z: -112, scale: 0.95, hasTree: false, hasRuin: true },
      { x: 32, y: 28, z: -118, scale: 0.82, hasTree: false, hasRuin: false },
      { x: -74, y: 5, z: -24, scale: 1.15, hasTree: true, hasRuin: false },
      { x: 76, y: 7, z: -20, scale: 1.2, hasTree: true, hasRuin: false },
      { x: 46, y: 20, z: 68, scale: 1.05, hasTree: false, hasRuin: false },
      { x: -50, y: 17, z: 64, scale: 1.15, hasTree: false, hasRuin: false },
    ];
    islandSpecs.forEach((is, idx) => {
      const grp = new THREE.Group();
      grp.position.set(is.x, is.y, is.z);
      grp.rotation.y = idx * 1.15;
      grp.scale.setScalar(is.scale);

      // Upper overhanging grassy terrace
      const grass = new THREE.Mesh(grassPlateauGeo, mossCapMat);
      grass.position.y = 3.2;
      grass.scale.set(1.12, 1, 0.96);
      grp.add(grass);

      // Stepped multi-crag rock underbelly
      const coreCrag = new THREE.Mesh(cragRockGeo, islandRockMat);
      coreCrag.position.set(0, -0.4, 0);
      coreCrag.scale.set(1.06, 0.86, 0.92);
      coreCrag.rotation.set(0.18, idx * 0.6, 0.12);

      const sideCragL = new THREE.Mesh(cragRockGeo, islandRockMat);
      sideCragL.position.set(-3.2, -2.2, 0.8);
      sideCragL.scale.set(0.68, 0.72, 0.64);
      sideCragL.rotation.set(-0.22, idx * 0.9, 0.25);

      const sideCragR = new THREE.Mesh(cragRockGeo, islandRockMat);
      sideCragR.position.set(3.4, -1.8, -0.7);
      sideCragR.scale.set(0.62, 0.64, 0.58);
      sideCragR.rotation.set(0.26, idx * 0.4, -0.22);

      const bottomRoot = new THREE.Mesh(spireRockGeo, islandRockMat);
      bottomRoot.position.set(0.2, -7.8, 0);
      bottomRoot.scale.set(0.95, 1.05, 0.88);
      grp.add(coreCrag, sideCragL, sideCragR, bottomRoot);

      if (is.hasTree) {
        const islandTree = buildStylizedTree(idx % 2 === 0, 0.72, idx + 3);
        islandTree.position.set(-1.1, 3.8, 0.5);
        grp.add(islandTree);
      }
      if (is.hasRuin) {
        const p1 = new THREE.Mesh(miniColGeo, ruinStoneMat);
        p1.position.set(-1.8, 6.2, 0);
        const p2 = new THREE.Mesh(miniColGeo, ruinStoneMat);
        p2.position.set(1.8, 5.4, 0.4);
        p2.scale.y = 0.72;
        grp.add(p1, p2);
      }

      this.biomeGroup.add(grp);
    });

    // 6. Grand Distant Sky Sanctuary Archway Citadel & Luminous Sky-Blue Beam (north focal landmark)
    const citadel = new THREE.Group();
    citadel.position.set(0, -1.5, -82);

    // Tiered sanctuary terrace base (leaves open doorway at center so sky beam shines down cleanly)
    const stairBase = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.BoxGeometry(44, 4.5, 16)),
      ruinTrimMat,
    );
    stairBase.position.y = 2.25;

    const wingL = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.BoxGeometry(11, 10, 12)),
      ruinStoneMat,
    );
    wingL.position.set(-14.5, 9, 0);
    const wingR = wingL.clone();
    wingR.position.x = 14.5;

    const corniceL = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.BoxGeometry(12.2, 1.2, 13.2)),
      ruinTrimMat,
    );
    corniceL.position.set(-14.5, 14.2, 0);
    const corniceR = corniceL.clone();
    corniceR.position.x = 14.5;

    // Graceful concentric open archways framing the beam
    const mainArch = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.TorusGeometry(9.6, 1.45, 8, 32, Math.PI)),
      ruinStoneMat,
    );
    mainArch.position.y = 9.5;

    const outerArch = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.TorusGeometry(16.8, 1.15, 8, 36, Math.PI)),
      ruinStoneMat,
    );
    outerArch.position.y = 14.5;

    // Twin soaring sanctuary buttress spires
    const spireL = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.CylinderGeometry(0.7, 2.0, 29, 8)),
      ruinStoneMat,
    );
    spireL.position.set(-14.5, 22, 0);
    const spireR = spireL.clone();
    spireR.position.x = 14.5;

    const finialL = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.ConeGeometry(1.15, 6.2, 6)),
      brassMat,
    );
    finialL.position.set(-14.5, 39.2, 0);
    const finialR = finialL.clone();
    finialR.position.x = 14.5;

    // High crown crest above outer arch
    const crownRing = new THREE.Mesh(
      this.trackBiomeGeo(new THREE.TorusGeometry(3.8, 0.55, 8, 20)),
      brassMat,
    );
    crownRing.position.set(0, 32.5, 0);

    // Sky-blue luminous vertical energy pillar
    const beamGeo = this.trackBiomeGeo(new THREE.CylinderGeometry(1.15, 2.0, 128, 12, 1, true));
    const beamMat = this.trackBiomeMat(
      new THREE.MeshBasicMaterial({
        color: '#8cd3ff',
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const skyBeam = new THREE.Mesh(beamGeo, beamMat);
    skyBeam.position.set(0, 62, 0);

    const innerBeamGeo = this.trackBiomeGeo(new THREE.CylinderGeometry(0.36, 0.62, 128, 8, 1, true));
    const innerBeamMat = this.trackBiomeMat(
      new THREE.MeshBasicMaterial({
        color: '#eef9ff',
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const skyBeamCore = new THREE.Mesh(innerBeamGeo, innerBeamMat);
    skyBeamCore.position.set(0, 62, 0);

    citadel.add(
      stairBase,
      wingL,
      wingR,
      corniceL,
      corniceR,
      mainArch,
      outerArch,
      spireL,
      spireR,
      finialL,
      finialR,
      crownRing,
      skyBeam,
      skyBeamCore,
    );
    this.biomeGroup.add(citadel);

    // 7. Flanking Courtyard Stone Archways + Heraldic Crimson-Gold Banners facing inward
    const flankArchGeo = this.trackBiomeGeo(new THREE.TorusGeometry(4.4, 0.72, 8, 20, Math.PI));
    const flankColGeo = this.trackBiomeGeo(new THREE.BoxGeometry(1.5, 7.6, 1.5));
    const flankCapGeo = this.trackBiomeGeo(new THREE.BoxGeometry(2.1, 0.6, 2.1));
    const bannerGeo = this.trackBiomeGeo(new THREE.PlaneGeometry(1.6, 4.7));
    const rodGeo = this.trackBiomeGeo(new THREE.BoxGeometry(1.95, 0.16, 0.18));

    const archAngles = [
      Math.PI * 0.82,
      Math.PI * 0.64,
      Math.PI * 0.36,
      Math.PI * 0.18,
      -Math.PI * 0.22,
      -Math.PI * 0.78,
    ];
    archAngles.forEach((angle) => {
      const dist = ARENA_RADIUS + 4.4;
      const archGrp = new THREE.Group();
      archGrp.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      // Orient local +Z inward toward arena center so banners are cleanly visible from combat camera
      archGrp.lookAt(0, 0, 0);

      const colL = new THREE.Mesh(flankColGeo, ruinStoneMat);
      colL.position.set(-4.4, 3.8, 0);
      const colR = new THREE.Mesh(flankColGeo, ruinStoneMat);
      colR.position.set(4.4, 3.8, 0);
      const capL = new THREE.Mesh(flankCapGeo, ruinTrimMat);
      capL.position.set(-4.4, 7.75, 0);
      const capR = new THREE.Mesh(flankCapGeo, ruinTrimMat);
      capR.position.set(4.4, 7.75, 0);
      const arch = new THREE.Mesh(flankArchGeo, ruinStoneMat);
      arch.position.y = 7.6;
      archGrp.add(colL, colR, capL, capR, arch);

      // Hanging heraldic crimson cloth banner on inner face of BOTH pillars
      [-4.4, 4.4].forEach((bx) => {
        const rod = new THREE.Mesh(rodGeo, brassMat);
        rod.position.set(bx, 6.45, 0.92);
        const banner = new THREE.Mesh(bannerGeo, bannerCrimsonMat);
        banner.position.set(bx, 4.05, 0.88);
        archGrp.add(rod, banner);
      });

      this.biomeGroup.add(archGrp);
    });

    // 8. Stylized Autumn-Crimson & Sage Courtyard Trees framing the perimeter ruins
    const treePositions = [
      { x: -23, z: -20, crimson: true, scale: 1.12 },
      { x: 24, z: -21, crimson: true, scale: 1.18 },
      { x: -26, z: -7, crimson: false, scale: 0.96 },
      { x: 26, z: -6, crimson: false, scale: 1.02 },
      { x: -22, z: 19, crimson: true, scale: 1.05 },
      { x: 22, z: 18, crimson: false, scale: 1.08 },
    ];
    treePositions.forEach((tp, idx) => {
      const tree = buildStylizedTree(tp.crimson, tp.scale, idx * 1.3);
      tree.position.set(tp.x, 0, tp.z);
      this.biomeGroup.add(tree);
    });

    // Subtle soft circular sunlit pollen / golden dust motes
    this.createAmbientParticles(68, particleHex, 'hover', 0.24, 28, 1.8, 10);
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
        bumpScale: 0.075,
        roughness: 0.62,
        metalness: 0.14,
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
        const pt = new THREE.PointLight(flameColors[i % 4], 4.2, 22, 1.8);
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
      const baseInt = this.currentArenaId === 'elemental_temple' ? 3.8 : 7.8;
      this.brazierLights[i].intensity = baseInt + Math.sin(elapsed * 5.0 + i * 1.9) * 0.9;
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
