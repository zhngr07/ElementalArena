import * as THREE from 'three';

const STONE_FLOOR_URL = '/src/assets/images/arena_stone_tile_1797412419470.jpg';
const PILLAR_STONE_URL = '/src/assets/images/arena_pillar_stone_1797412421894.jpg';

export interface ArenaTextures {
  floorColorMap: THREE.Texture;
  floorBumpMap: THREE.CanvasTexture;
  pillarColorMap: THREE.Texture;
  pillarBumpMap: THREE.CanvasTexture;
  runeRingMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  armorRoughnessMap: THREE.CanvasTexture;
  fabricBumpMap: THREE.CanvasTexture;
  leatherBumpMap: THREE.CanvasTexture;
}

export class AssetFactory {
  private textures: THREE.Texture[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  trackGeometry<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  trackMaterial<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  trackTexture<T extends THREE.Texture>(tex: T): T {
    this.textures.push(tex);
    return tex;
  }

  createArenaTextures(maxAnisotropy: number): ArenaTextures {
    const loader = new THREE.TextureLoader();

    const floorColorMap = this.trackTexture(loader.load(STONE_FLOOR_URL));
    floorColorMap.colorSpace = THREE.SRGBColorSpace;
    floorColorMap.wrapS = THREE.RepeatWrapping;
    floorColorMap.wrapT = THREE.RepeatWrapping;
    floorColorMap.repeat.set(9, 9);
    floorColorMap.anisotropy = maxAnisotropy;

    const pillarColorMap = this.trackTexture(loader.load(PILLAR_STONE_URL));
    pillarColorMap.colorSpace = THREE.SRGBColorSpace;
    pillarColorMap.wrapS = THREE.RepeatWrapping;
    pillarColorMap.wrapT = THREE.RepeatWrapping;
    pillarColorMap.repeat.set(2, 4);
    pillarColorMap.anisotropy = maxAnisotropy;

    const floorBumpMap = this.trackTexture(this.buildStoneNoiseBumpTexture(256, 9, 9));
    const pillarBumpMap = this.trackTexture(this.buildStoneNoiseBumpTexture(256, 2, 4));
    const runeRingMap = this.trackTexture(this.buildArenaRuneTexture(512));
    const contactShadowMap = this.trackTexture(this.buildRadialShadowTexture(128));
    const armorRoughnessMap = this.trackTexture(this.buildBrushedMetalTexture(128));
    const fabricBumpMap = this.trackTexture(this.buildWovenFabricTexture(128));
    const leatherBumpMap = this.trackTexture(this.buildLeatherTexture(128));

    return {
      floorColorMap,
      floorBumpMap,
      pillarColorMap,
      pillarBumpMap,
      runeRingMap,
      contactShadowMap,
      armorRoughnessMap,
      fabricBumpMap,
      leatherBumpMap,
    };
  }

  private buildStoneNoiseBumpTexture(
    size: number,
    repeatX: number,
    repeatY: number,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 2400; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const px = Math.abs(x) * size;
      const py = Math.abs(y) * size;
      const v = 96 + ((i * 29) % 64);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(px, py, 3, 3);
    }

    ctx.strokeStyle = 'rgba(30, 30, 30, 0.45)';
    ctx.lineWidth = 3;
    const step = size / 4;
    for (let k = 0; k <= 4; k++) {
      ctx.beginPath();
      ctx.moveTo(0, k * step);
      ctx.lineTo(size, k * step);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(k * step, 0);
      ctx.lineTo(k * step, size);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  }

  private buildArenaRuneTexture(size: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cx = size / 2;
    const cy = size / 2;

    ctx.clearRect(0, 0, size, size);

    // Outer antique-brass sanctuary borders
    ctx.strokeStyle = 'rgba(186, 146, 74, 0.72)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 184, 112, 0.48)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.435, 0, Math.PI * 2);
    ctx.stroke();

    // Inner interlocking orbital brass rings (matching courtyard inlay)
    ctx.strokeStyle = 'rgba(196, 158, 86, 0.62)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.28, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(186, 146, 74, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.145, 0, Math.PI * 2);
    ctx.stroke();

    // 4 overlapping subtle astrolabe arcs
    ctx.strokeStyle = 'rgba(202, 168, 98, 0.44)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const ox = cx + Math.cos(a) * size * 0.165;
      const oy = cy + Math.sin(a) * size * 0.165;
      ctx.beginPath();
      ctx.arc(ox, oy, size * 0.145, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 8 crisp cardinal & diagonal rays
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const isMajor = i % 3 === 0;
      const r1 = isMajor ? size * 0.28 : size * 0.415;
      const r2 = size * 0.465;
      ctx.strokeStyle = isMajor ? 'rgba(218, 178, 102, 0.72)' : 'rgba(180, 150, 96, 0.34)';
      ctx.lineWidth = isMajor ? 3.5 : 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildRadialShadowTexture(size: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildBrushedMetalTexture(size: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const lum = 115 + ((y * 17) % 52);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(0, y, size, 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private buildWovenFabricTexture(size: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const even = ((x + y) / 4) % 2 === 0;
        ctx.fillStyle = even ? '#9b9b9b' : '#6a6a6a';
        ctx.fillRect(x, y, 3, 3);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  private buildLeatherTexture(size: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#7e7e7e';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const px = Math.abs((Math.sin(i * 19.3) * 43758.5) % 1) * size;
      const py = Math.abs((Math.sin(i * 41.7) * 43758.5) % 1) * size;
      const v = 105 + ((i * 23) % 46);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(px, py, 2, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  dispose(): void {
    for (const tex of this.textures) tex.dispose();
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
    this.textures = [];
    this.geometries = [];
    this.materials = [];
  }
}
