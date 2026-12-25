import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ElementId } from '../core/types';
import { AssetFactory } from '../engine/AssetFactory';
import { buildHumanoidFighter, type FighterRig } from '../characters/FighterBuilder';
import { ELEMENT_DEFINITIONS, ELEMENT_ORDER } from '../elements/ElementDefinitions';
import type { HubPlayerPresence } from '../../shared/multiplayerProtocol';

export interface ProjectedHubLabel {
  playerId: string;
  displayName: string;
  element: ElementId;
  level: number;
  mmr: number;
  rankTierLabel: string;
  clanTag?: string | null;
  selectedTitleId?: string;
  selectedFrameId?: string;
  screenX: number;
  screenY: number;
  isLocal: boolean;
  emoteLabel?: string | null;
}

export interface HubLocalState {
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
}

interface RemoteHubAvatar {
  playerId: string;
  element: ElementId;
  rig: FighterRig;
  targetX: number;
  targetZ: number;
  targetYaw: number;
  moving: boolean;
  data: HubPlayerPresence;
  emoteTimer: number;
  emoteText: string | null;
}

const HUB_RADIUS = 15.5;

/**
 * Lightweight 3D interactive Elemental Sanctuary Hub.
 * Reuses Character System V4 fighter meshes & stylized-realism lighting.
 * Displays ONLY real connected players received from the server — ZERO fake NPCs.
 */
export class ElementalHubScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private assets: AssetFactory;
  private localRig: FighterRig;
  private remoteAvatars = new Map<string, RemoteHubAvatar>();
  private resizeObserver: ResizeObserver;
  private keys = new Set<string>();
  private localState: HubLocalState = { x: 0, z: 4.5, yaw: Math.PI, moving: false };
  private cameraYaw = 0;
  private inspectMode = false;
  private dragging = false;
  private lastPointerX = 0;
  private rafId = 0;
  private lastMs = 0;
  private elapsed = 0;
  private netSendTimer = 0;
  private portalCrystal!: THREE.Mesh;
  private portalRing!: THREE.Mesh;
  private localEmoteTimer = 0;
  private localEmoteText: string | null = null;
  private disposed = false;

  private onLocalMove?: (state: HubLocalState) => void;
  private onLabelsUpdate?: (labels: ProjectedHubLabel[]) => void;
  private localMeta: {
    playerId: string;
    displayName: string;
    element: ElementId;
    level: number;
    mmr: number;
    rankTierLabel: string;
    clanTag?: string | null;
    selectedTitleId?: string;
    selectedFrameId?: string;
  };

  constructor(
    private container: HTMLElement,
    initialLocal: ElementalHubScene['localMeta'],
    callbacks: {
      onLocalMove?: (state: HubLocalState) => void;
      onLabelsUpdate?: (labels: ProjectedHubLabel[]) => void;
    },
  ) {
    this.localMeta = { ...initialLocal };
    this.onLocalMove = callbacks.onLocalMove;
    this.onLabelsUpdate = callbacks.onLabelsUpdate;

    const isSoftware = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftware,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(isSoftware ? 1 : Math.min(2, window.devicePixelRatio || 1));

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'hub-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#273b56');
    this.scene.fog = new THREE.FogExp2('#4b6787', 0.011);

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.2, 260);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.assets = new AssetFactory();
    this.buildEnvironment();

    const dummyTextures = this.buildSimpleTextures();
    this.localRig = buildHumanoidFighter('HubLocal', initialLocal.element, this.assets, dummyTextures, isSoftware);
    this.localRig.root.position.set(this.localState.x, 0, this.localState.z);
    this.localRig.root.rotation.y = this.localState.yaw;
    this.scene.add(this.localRig.root);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastMs = performance.now();
    this.loop();
  }

  private buildSimpleTextures() {
    // Minimal clean canvas PBR set to reuse Character System V4 without loading all combat arena textures
    const makeTex = (fill: string) => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };
    const cloth = makeTex('#ffffff');
    const bump = makeTex('#808080');
    const rough = makeTex('#a8a8a8');
    return {
      contactShadowMap: cloth,
      armorRoughnessMap: rough,
      fabricBumpMap: bump,
      leatherBumpMap: bump,
    };
  }

  private buildEnvironment(): void {
    // Warm sunlit sanctuary lighting matching the Elemental Arena stylized-realism visual identity
    const hemi = new THREE.HemisphereLight('#c8e2ff', '#5d4a3a', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff1d0', 2.0);
    sun.position.set(18, 28, 16);
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight('#7dd3fc', 0.65);
    fill.position.set(-16, 12, -18);
    this.scene.add(fill);

    // Circular carved sanctuary plaza floor
    const floorGeo = new THREE.CylinderGeometry(HUB_RADIUS + 1.2, HUB_RADIUS + 2.2, 1.4, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#6b6f78',
      roughness: 0.72,
      metalness: 0.14,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.7;
    this.scene.add(floor);

    // Golden brass sanctuary inlay rings
    for (const r of [3.4, 8.2, 14.6]) {
      const ringGeo = new THREE.RingGeometry(r - 0.14, r + 0.14, 64);
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#d9b166',
        roughness: 0.35,
        metalness: 0.75,
        emissive: '#5a3f15',
        emissiveIntensity: 0.22,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      this.scene.add(ring);
    }

    // Central Floating Portal Obelisk (Citadel energy beam homage)
    const crystalGeo = new THREE.OctahedronGeometry(0.9, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 1.4,
      roughness: 0.18,
      metalness: 0.4,
    });
    this.portalCrystal = new THREE.Mesh(crystalGeo, crystalMat);
    this.portalCrystal.position.set(0, 3.0, 0);
    this.scene.add(this.portalCrystal);

    const pRingGeo = new THREE.TorusGeometry(2.1, 0.08, 12, 48);
    const pRingMat = new THREE.MeshStandardMaterial({
      color: '#d9b166',
      emissive: '#38bdf8',
      emissiveIntensity: 0.45,
      metalness: 0.8,
      roughness: 0.25,
    });
    this.portalRing = new THREE.Mesh(pRingGeo, pRingMat);
    this.portalRing.position.set(0, 3.0, 0);
    this.scene.add(this.portalRing);

    const beamGeo = new THREE.CylinderGeometry(0.28, 0.55, 65, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 32, 0);
    this.scene.add(beam);

    // 4 Elemental Pedestals arranged symmetrically around the Sanctuary Hub
    ELEMENT_ORDER.forEach((el, idx) => {
      const ang = (idx * Math.PI) / 2 + Math.PI / 4;
      const px = Math.cos(ang) * 10.5;
      const pz = Math.sin(ang) * 10.5;
      const def = ELEMENT_DEFINITIONS[el];

      const pedGroup = new THREE.Group();
      pedGroup.position.set(px, 0, pz);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.35, 0.7, 8),
        new THREE.MeshStandardMaterial({ color: '#474c56', roughness: 0.78, metalness: 0.18 }),
      );
      base.position.y = 0.35;
      pedGroup.add(base);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.42, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: '#787b84', roughness: 0.62, metalness: 0.22 }),
      );
      pillar.position.y = 1.65;
      pedGroup.add(pillar);

      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.42, 1),
        new THREE.MeshStandardMaterial({
          color: def.primaryHex,
          emissive: def.glowHex,
          emissiveIntensity: 1.25,
          roughness: 0.2,
          metalness: 0.3,
        }),
      );
      orb.position.y = 3.25;
      pedGroup.add(orb);

      this.scene.add(pedGroup);
    });

    // Outer Sanctuary stone arches framing the sky horizon
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8;
      const px = Math.cos(ang) * (HUB_RADIUS + 0.4);
      const pz = Math.sin(ang) * (HUB_RADIUS + 0.4);
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 6.2, 1.2),
        new THREE.MeshStandardMaterial({ color: '#585c66', roughness: 0.8, metalness: 0.12 }),
      );
      col.position.set(px, 3.1, pz);
      col.rotation.y = -ang;
      this.scene.add(col);
    }

    // Floating distant citadel spires
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6 + 0.2;
      const dist = 34 + (i % 2) * 14;
      const island = new THREE.Mesh(
        new THREE.ConeGeometry(4.5, 11, 7),
        new THREE.MeshStandardMaterial({ color: '#455469', roughness: 0.88 }),
      );
      island.position.set(Math.cos(ang) * dist, 8 + (i % 3) * 4, Math.sin(ang) * dist);
      island.rotation.x = Math.PI;
      this.scene.add(island);
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
      return;
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.cameraYaw -= dx * 0.008;
  };

  private onPointerUp = () => {
    this.dragging = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setInspectMode(enabled: boolean): void {
    this.inspectMode = enabled;
  }

  updateLocalMeta(meta: ElementalHubScene['localMeta']): void {
    const elChanged = meta.element !== this.localMeta.element;
    this.localMeta = { ...meta };
    if (elChanged) {
      this.localRig.setElement(meta.element);
    }
  }

  triggerLocalEmote(emoteLabel: string): void {
    this.localEmoteText = emoteLabel;
    this.localEmoteTimer = 2.6;
  }

  syncRemotePlayers(players: HubPlayerPresence[]): void {
    const keepIds = new Set<string>();
    const textures = this.buildSimpleTextures();

    for (const p of players) {
      if (p.playerId === this.localMeta.playerId) continue;
      keepIds.add(p.playerId);

      const existing = this.remoteAvatars.get(p.playerId);
      if (existing) {
        existing.targetX = p.x;
        existing.targetZ = p.z;
        existing.targetYaw = p.yaw;
        existing.moving = p.moving;
        if (existing.element !== p.element) {
          existing.element = p.element;
          existing.rig.setElement(p.element);
        }
        existing.data = p;
      } else {
        const rig = buildHumanoidFighter(`HubRemote_${p.playerId}`, p.element, this.assets, textures, true);
        rig.root.position.set(p.x, 0, p.z);
        rig.root.rotation.y = p.yaw;
        this.scene.add(rig.root);
        this.remoteAvatars.set(p.playerId, {
          playerId: p.playerId,
          element: p.element,
          rig,
          targetX: p.x,
          targetZ: p.z,
          targetYaw: p.yaw,
          moving: p.moving,
          data: p,
          emoteTimer: 0,
          emoteText: null,
        });
      }
    }

    for (const [id, avatar] of this.remoteAvatars.entries()) {
      if (!keepIds.has(id)) {
        this.scene.remove(avatar.rig.root);
        this.remoteAvatars.delete(id);
      }
    }
  }

  triggerRemoteEmote(playerId: string, emoteLabel: string): void {
    const av = this.remoteAvatars.get(playerId);
    if (av) {
      av.emoteText = emoteLabel;
      av.emoteTimer = 2.6;
    }
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastMs) / 1000);
    this.lastMs = now;
    this.elapsed += dt;

    // Animate central sanctuary crystal & portal ring
    this.portalCrystal.rotation.y = this.elapsed * 0.7;
    this.portalCrystal.position.y = 3.0 + Math.sin(this.elapsed * 1.4) * 0.25;
    this.portalRing.rotation.x = Math.PI * 0.25 + Math.sin(this.elapsed * 0.5) * 0.15;
    this.portalRing.rotation.y = -this.elapsed * 0.45;

    // Local WASD movement relative to camera yaw
    let ix = 0;
    let iz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    const moving = ix !== 0 || iz !== 0;
    if (moving && !this.inspectMode) {
      const len = Math.hypot(ix, iz);
      ix /= len;
      iz /= len;
      const sin = Math.sin(this.cameraYaw);
      const cos = Math.cos(this.cameraYaw);
      const wx = ix * cos + iz * sin;
      const wz = -ix * sin + iz * cos;
      const speed = 5.4;
      this.localState.x += wx * speed * dt;
      this.localState.z += wz * speed * dt;
      const dist = Math.hypot(this.localState.x, this.localState.z);
      if (dist > HUB_RADIUS - 0.8) {
        const s = (HUB_RADIUS - 0.8) / dist;
        this.localState.x *= s;
        this.localState.z *= s;
      }
      // Keep out of central crystal core
      const centerDist = Math.hypot(this.localState.x, this.localState.z);
      if (centerDist < 1.9) {
        const s = 1.9 / Math.max(0.01, centerDist);
        this.localState.x *= s;
        this.localState.z *= s;
      }
      this.localState.yaw = Math.atan2(wx, wz);
    }
    this.localState.moving = moving && !this.inspectMode;

    this.localRig.root.position.set(this.localState.x, 0, this.localState.z);
    this.localRig.root.rotation.y = this.localState.yaw;
    // Gentle idle/walk pose
    const bob = this.localState.moving ? Math.abs(Math.sin(this.elapsed * 9)) * 0.08 : Math.sin(this.elapsed * 2.1) * 0.02;
    this.localRig.bodyPivot.position.y = bob;
    if (this.localEmoteTimer > 0) {
      this.localEmoteTimer = Math.max(0, this.localEmoteTimer - dt);
      this.localRig.rightShoulder.rotation.z = -1.2 + Math.sin(this.elapsed * 10) * 0.25;
      if (this.localEmoteTimer === 0) this.localEmoteText = null;
    } else {
      this.localRig.rightShoulder.rotation.z *= 0.88;
    }

    // Interpolate real connected remote players
    for (const av of this.remoteAvatars.values()) {
      av.rig.root.position.x += (av.targetX - av.rig.root.position.x) * Math.min(1, dt * 8);
      av.rig.root.position.z += (av.targetZ - av.rig.root.position.z) * Math.min(1, dt * 8);
      av.rig.root.rotation.y = av.targetYaw;
      av.rig.bodyPivot.position.y = av.moving ? Math.abs(Math.sin(this.elapsed * 9)) * 0.08 : Math.sin(this.elapsed * 2) * 0.02;
      if (av.emoteTimer > 0) {
        av.emoteTimer = Math.max(0, av.emoteTimer - dt);
        av.rig.rightShoulder.rotation.z = -1.2 + Math.sin(this.elapsed * 10) * 0.25;
        if (av.emoteTimer === 0) av.emoteText = null;
      } else {
        av.rig.rightShoulder.rotation.z *= 0.88;
      }
    }

    // Camera follow or character inspect close-up
    const dist = this.inspectMode ? 3.5 : 8.2;
    const height = this.inspectMode ? 1.85 : 3.9;
    const camX = this.localState.x + Math.sin(this.cameraYaw) * dist;
    const camZ = this.localState.z + Math.cos(this.cameraYaw) * dist;
    this.camera.position.lerp(new THREE.Vector3(camX, height, camZ), Math.min(1, dt * 7));
    this.camera.lookAt(this.localState.x, this.inspectMode ? 1.35 : 1.55, this.localState.z);

    this.renderer.render(this.scene, this.camera);

    // Sync local coordinates to server at ~10Hz
    this.netSendTimer += dt;
    if (this.netSendTimer >= 0.1) {
      this.netSendTimer = 0;
      this.onLocalMove?.({ ...this.localState });
    }

    // Project clean floating labels for real players
    if (this.onLabelsUpdate) {
      const labels: ProjectedHubLabel[] = [];
      const project = (x: number, y: number, z: number) => {
        const v = new THREE.Vector3(x, y, z).project(this.camera);
        if (v.z > 1) return null;
        return {
          screenX: (v.x * 0.5 + 0.5) * 100,
          screenY: (-v.y * 0.5 + 0.5) * 100,
        };
      };
      const lp = project(this.localState.x, 2.55, this.localState.z);
      if (lp) {
        labels.push({
          ...this.localMeta,
          screenX: lp.screenX,
          screenY: lp.screenY,
          isLocal: true,
          emoteLabel: this.localEmoteText,
        });
      }
      for (const av of this.remoteAvatars.values()) {
        const rp = project(av.rig.root.position.x, 2.55, av.rig.root.position.z);
        if (rp) {
          labels.push({
            playerId: av.playerId,
            displayName: av.data.displayName,
            element: av.element,
            level: av.data.level,
            mmr: av.data.mmr,
            rankTierLabel: av.data.rankTierLabel,
            clanTag: av.data.clanTag,
            selectedTitleId: av.data.selectedTitleId,
            selectedFrameId: av.data.selectedFrameId,
            screenX: rp.screenX,
            screenY: rp.screenY,
            isLocal: false,
            emoteLabel: av.emoteText,
          });
        }
      }
      this.onLabelsUpdate(labels);
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const matField = mesh.material;
      if (matField) {
        const mats = Array.isArray(matField) ? matField : [matField];
        for (const mat of mats) {
          if (disposedMats.has(mat)) continue;
          disposedMats.add(mat);
          const rec = mat as unknown as Record<string, unknown>;
          for (const key of Object.keys(rec)) {
            const val = rec[key];
            if (val && val instanceof THREE.Texture && !disposedTex.has(val)) {
              disposedTex.add(val);
              val.dispose();
            }
          }
          mat.dispose();
        }
      }
    });

    this.envRT?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
