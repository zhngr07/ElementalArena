import * as THREE from 'three';
import { ARENA_PILLARS, ARENA_RADIUS, GRAPHICS_PRESETS } from '../core/Constants';
import type { GraphicsQuality } from '../core/types';
import { AssetFactory, type ArenaTextures } from '../engine/AssetFactory';
import { ArenaPropSystem } from './ArenaPropSystem';

export class ArenaScene {
  readonly group = new THREE.Group();
  readonly textures: ArenaTextures;
  readonly keyLight: THREE.DirectionalLight;
  readonly fillLight: THREE.HemisphereLight;
  readonly rimLight: THREE.DirectionalLight;
  readonly props: ArenaPropSystem;
  private brazierFlames: THREE.Mesh[] = [];
  private brazierLights: THREE.PointLight[] = [];
  private outerDetailGroup = new THREE.Group();
  private skyMat: THREE.ShaderMaterial;
  private flameShaderMats: THREE.ShaderMaterial[] = [];
  private floorMat!: THREE.MeshStandardMaterial;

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

    // Upgraded atmospheric skybox shader: dusk horizon glow, drifting cloud wisps, subtle stars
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

            // Warm dusk sun halo near horizon
            float sunDot = max(0.0, dot(dir, uSunDir));
            col += uSunGlowColor * pow(sunDot, 10.0) * 0.42;

            // Subtle animated high-altitude clouds
            if (h > 0.04) {
              vec2 cloudUv = dir.xz / (h + 0.35) * 1.4 + vec2(uTime * 0.012, uTime * 0.005);
              float c = noise(cloudUv * 2.2) * 0.65 + noise(cloudUv * 4.8) * 0.35;
              float cloudMask = smoothstep(0.56, 0.85, c) * smoothstep(0.04, 0.25, h) * (1.0 - smoothstep(0.45, 0.85, h));
              col = mix(col, vec3(0.28, 0.27, 0.34), cloudMask * 0.35);
            }

            // Subtle zenith stars
            float starVal = hash(floor(dir.xz * 240.0 + dir.y * 120.0));
            if (starVal > 0.9965 && h > 0.22) {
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
    this.buildSurroundingTerrainAndMountains();

    this.props = new ArenaPropSystem(this.assets, this.isSoftwareGl);
    this.group.add(this.props.group);

    this.group.add(this.outerDetailGroup);
    this.scene.add(this.group);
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
    const floorMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.floorColorMap,
        bumpMap: this.textures.floorBumpMap,
        bumpScale: 0.09,
        roughness: 0.8,
        metalness: 0.08,
      }),
    );
    this.floorMat = floorMat;

    const floorGeo = this.assets.trackGeometry(new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.6, 2.4, 56));
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -1.2;
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);

    const darkStoneMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#232833',
        roughness: 0.9,
        metalness: 0.1,
      }),
    );
    const subPlinthGeo = this.assets.trackGeometry(
      new THREE.CylinderGeometry(ARENA_RADIUS + 2.8, ARENA_RADIUS + 5.2, 4.6, 40),
    );
    const subPlinth = new THREE.Mesh(subPlinthGeo, darkStoneMat);
    subPlinth.position.y = -4.55;
    subPlinth.receiveShadow = true;
    this.group.add(subPlinth);

    // Recessed bronze floor trim rings
    const bronzeTrimMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#b8833e',
        roughness: 0.34,
        metalness: 0.85,
      }),
    );
    const outerRingGeo = this.assets.trackGeometry(new THREE.RingGeometry(ARENA_RADIUS - 0.55, ARENA_RADIUS - 0.15, 64));
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerRing = new THREE.Mesh(outerRingGeo, bronzeTrimMat);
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
    const stoneTrimMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.pillarColorMap,
        bumpMap: this.textures.pillarBumpMap,
        bumpScale: 0.07,
        roughness: 0.82,
        metalness: 0.1,
      }),
    );
    const bronzeMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#b8833e',
        roughness: 0.34,
        metalness: 0.84,
      }),
    );

    const rimCount = 32;
    const curbGeo = this.assets.trackGeometry(new THREE.BoxGeometry(6.4, 0.95, 1.35));
    const curbInst = new THREE.InstancedMesh(curbGeo, stoneTrimMat, rimCount);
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

    // 8 Monumental Outer Monolith Arches with sculpted lintels & animated shader braziers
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

      const base = new THREE.Mesh(baseGeo, stoneTrimMat);
      base.position.y = 0.7;
      base.castShadow = !this.isSoftwareGl;
      base.receiveShadow = true;

      const shaft = new THREE.Mesh(shaftGeo, stoneTrimMat);
      shaft.position.y = 5.3;
      shaft.castShadow = !this.isSoftwareGl;
      shaft.receiveShadow = true;

      const cap = new THREE.Mesh(capGeo, stoneTrimMat);
      cap.position.y = 9.6;
      cap.castShadow = !this.isSoftwareGl;

      const band = new THREE.Mesh(trimBandGeo, bronzeMat);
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
    const pillarMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.pillarColorMap,
        bumpMap: this.textures.pillarBumpMap,
        bumpScale: 0.08,
        roughness: 0.78,
        metalness: 0.12,
      }),
    );
    const collarMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#9b743e',
        roughness: 0.32,
        metalness: 0.84,
      }),
    );
    const emberShaderMat = this.createBrazierFlameMaterial('#ff7b24');
    const flameGeo = this.assets.trackGeometry(new THREE.ConeGeometry(0.55, 1.55, 10, 4, true));

    for (const p of ARENA_PILLARS) {
      const pillarGroup = new THREE.Group();
      pillarGroup.position.set(p.x, 0, p.z);

      // 1. Two-step octagonal plinth base
      const lowerBase = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 1.1, p.radius * 1.24, 0.55, 8)),
        pillarMat,
      );
      lowerBase.position.y = 0.275;
      lowerBase.castShadow = !this.isSoftwareGl;
      lowerBase.receiveShadow = true;

      const upperBase = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 0.96, p.radius * 1.08, 0.55, 8)),
        pillarMat,
      );
      upperBase.position.y = 0.825;
      upperBase.castShadow = !this.isSoftwareGl;
      upperBase.receiveShadow = true;

      // 2. Main Fluted Column Shaft
      const shaft = new THREE.Mesh(
        this.assets.trackGeometry(
          new THREE.CylinderGeometry(p.radius * 0.8, p.radius * 0.9, p.height - 1.9, 12),
        ),
        pillarMat,
      );
      shaft.position.y = 1.1 + (p.height - 1.9) * 0.5;
      shaft.castShadow = !this.isSoftwareGl;
      shaft.receiveShadow = true;

      // 3. Lower & Upper Bronze Collars
      const lowCollar = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 0.96, p.radius * 0.96, 0.25, 12)),
        collarMat,
      );
      lowCollar.position.y = 1.22;

      const topCollar = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 0.95, p.radius * 0.95, 0.34, 12)),
        collarMat,
      );
      topCollar.position.y = p.height - 0.95;

      // 4. Capital Crown & Brazier Bowl
      const cap = new THREE.Mesh(
        this.assets.trackGeometry(new THREE.CylinderGeometry(p.radius * 1.14, p.radius * 0.84, 0.82, 8)),
        pillarMat,
      );
      cap.position.y = p.height - 0.41;
      cap.castShadow = !this.isSoftwareGl;

      // 5. Animated Flame Core
      const flame = new THREE.Mesh(flameGeo, emberShaderMat);
      flame.position.y = p.height + 0.72;
      this.brazierFlames.push(flame);

      pillarGroup.add(lowerBase, upperBase, shaft, lowCollar, topCollar, cap, flame);
      this.group.add(pillarGroup);
    }
  }

  private buildSurroundingTerrainAndMountains(): void {
    const groundMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#1b2029',
        roughness: 0.95,
        metalness: 0.04,
      }),
    );
    const valleyGeo = this.assets.trackGeometry(new THREE.RingGeometry(ARENA_RADIUS + 1.5, 245, 48));
    valleyGeo.rotateX(-Math.PI / 2);
    const valley = new THREE.Mesh(valleyGeo, groundMat);
    valley.position.y = -6.8;
    valley.receiveShadow = true;
    this.group.add(valley);

    const peakCount = 52;
    const peakGeo = this.assets.trackGeometry(new THREE.ConeGeometry(30, 64, 5));
    const peakMat = this.assets.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#202736',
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

      tint.setHSL(0.61, 0.16, layer === 0 ? 0.17 + (i % 3) * 0.02 : 0.12 + (i % 3) * 0.02);
      peakInst.setColorAt(i, tint);
    }
    peakInst.computeBoundingSphere();
    this.outerDetailGroup.add(peakInst);

    const rockCount = 26;
    const rockGeo = this.assets.trackGeometry(new THREE.DodecahedronGeometry(3.4, 0));
    const rockMat = this.assets.trackMaterial(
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
    this.outerDetailGroup.add(rockInst);
  }

  applyQualityPreset(quality: GraphicsQuality): void {
    const preset = GRAPHICS_PRESETS[quality];
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = preset.fogDensity;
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

  applyArenaTheme(spec?: import('../core/types').CosmeticAppearanceSpec): void {
    const horizonHex = spec?.arenaSkyHorizonHex || '#473028';
    const flameHex = spec?.arenaFlameHex;
    const floorHex = spec?.arenaFloorHex || '#ffffff';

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
      const defaults = ['#ff6b1a', '#38bdf8', '#d97706', '#2dd4bf'];
      this.flameShaderMats.forEach((m, i) => m.uniforms.uColor.value.set(defaults[i % 4]));
      this.brazierLights.forEach((pt, i) => pt.color.set(defaults[(i * 2) % 4]));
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
  }
}
