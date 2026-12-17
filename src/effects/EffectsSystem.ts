import * as THREE from 'three';
import type { AbilityDefinition } from '../abilities/AbilityTypes';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';

export interface BuiltAbilityVisual {
  group: THREE.Group;
  shaderMaterials: THREE.ShaderMaterial[];
  spinTargets: Array<{ obj: THREE.Object3D; speedX: number; speedY: number; speedZ: number }>;
  growYTargets: THREE.Object3D[];
}

export function createFirePlasmaShader(primaryHex: string, glowHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#fef08a') },
      uMidColor: { value: new THREE.Color(glowHex) },
      uOuterColor: { value: new THREE.Color(primaryHex) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPos;
      uniform float uTime;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec3 p = position;
        float disp = sin(p.x * 8.0 + uTime * 11.0) * cos(p.y * 8.0 - uTime * 9.0) * 0.06;
        p += normal * disp;
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vPos;
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uOuterColor;
      void main() {
        float pulse = 0.5 + 0.5 * sin(vPos.y * 12.0 - uTime * 14.0 + vPos.x * 7.0);
        float rim = 1.0 - abs(vNormal.z);
        vec3 col = mix(uCoreColor, uMidColor, clamp(rim * 1.15, 0.0, 1.0));
        col = mix(col, uOuterColor, pulse * 0.45);
        gl_FragColor = vec4(col * 1.35, 0.9);
      }
    `,
  });
}

export function createWaterFlowShader(primaryHex: string, glowHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(primaryHex) },
      uFoamColor: { value: new THREE.Color(glowHex) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec3 p = position;
        p += normal * (sin(uv.x * 16.0 + uTime * 9.0) * 0.035);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      void main() {
        float fresnel = pow(1.0 - abs(vNormal.z), 1.8);
        float ripple = 0.5 + 0.5 * sin(vUv.x * 22.0 - uTime * 12.0 + vUv.y * 12.0);
        vec3 col = mix(uDeepColor, uFoamColor, clamp(fresnel * 0.8 + ripple * 0.4, 0.0, 1.0));
        gl_FragColor = vec4(col, 0.72 + fresnel * 0.22);
      }
    `,
  });
}

export function createEarthCrackShader(glowHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uGlowColor: { value: new THREE.Color(glowHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uProgress;
      uniform vec3 uGlowColor;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = atan(p.y, p.x);
        float cracks = pow(abs(sin(angle * 7.0 + r * 8.0)), 14.0);
        float ring = smoothstep(0.95, 0.72, r) * smoothstep(0.15, 0.4, r);
        float alpha = (cracks * 0.85 + ring * 0.25) * (1.0 - uProgress);
        if (r > 1.0) alpha = 0.0;
        vec3 col = mix(vec3(0.45, 0.28, 0.14), uGlowColor * 1.4, cracks);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

export function createAirVortexShader(primaryHex: string, glowHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(primaryHex) },
      uColorB: { value: new THREE.Color(glowHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      uniform float uTime;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec3 p = position;
        float twist = p.y * 2.4 + uTime * 8.0;
        float s = sin(twist);
        float c = cos(twist);
        p.xz = mat2(c, -s, s, c) * p.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      void main() {
        float streak = sin(vUv.x * 28.0 - uTime * 14.0 + vUv.y * 12.0) * 0.5 + 0.5;
        float band = smoothstep(0.35, 0.95, streak);
        float edgeFade = smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
        vec3 col = mix(uColorA, uColorB, band);
        gl_FragColor = vec4(col, band * edgeFade * 0.62);
      }
    `,
  });
}

export function buildAbilityVisual(
  ability: AbilityDefinition,
  tintHex?: string,
  secondaryTintHex?: string,
): BuiltAbilityVisual {
  const palette = ELEMENT_DEFINITIONS[ability.element];
  const primaryHex = tintHex || palette.primaryHex;
  const glowHex = secondaryTintHex || palette.glowHex;

  const group = new THREE.Group();
  const shaderMaterials: THREE.ShaderMaterial[] = [];
  const spinTargets: BuiltAbilityVisual['spinTargets'] = [];
  const growYTargets: THREE.Object3D[] = [];

  const solidMat = () =>
    new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: glowHex,
      emissiveIntensity: 1.75,
      roughness: 0.26,
      metalness: 0.18,
    });

  // 1. FIRE ABILITIES
  if (ability.id === 'fireball') {
    const plasmaMat = createFirePlasmaShader(primaryHex, glowHex);
    shaderMaterials.push(plasmaMat);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(ability.radius * 0.55, 2), solidMat());
    const corona = new THREE.Mesh(new THREE.SphereGeometry(ability.radius * 0.92, 16, 12), plasmaMat);
    const heatRing = new THREE.Mesh(
      new THREE.TorusGeometry(ability.radius * 1.12, 0.07, 8, 24),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.58, depthWrite: false }),
    );
    spinTargets.push({ obj: heatRing, speedX: 9, speedY: 6, speedZ: 0 });
    group.add(core, corona, heatRing);
  } else if (ability.id === 'flame_wave') {
    const plasmaMat = createFirePlasmaShader(primaryHex, glowHex);
    shaderMaterials.push(plasmaMat);
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(ability.radius * 0.65, 0.24, 8, 22, Math.PI * 0.85),
      solidMat(),
    );
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.425;
    arc.position.y = 0.55;
    const coronaArc = new THREE.Mesh(
      new THREE.TorusGeometry(ability.radius * 0.72, 0.48, 10, 24, Math.PI * 0.9),
      plasmaMat,
    );
    coronaArc.rotation.x = Math.PI / 2;
    coronaArc.rotation.z = -Math.PI * 0.45;
    coronaArc.position.y = 0.5;
    // Ground-hugging flame carpet sheet
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(ability.radius * 1.35, 2.2), plasmaMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.y = 0.08;
    group.add(arc, coronaArc, carpet);
  } else if (ability.id === 'fire_dash') {
    const plasmaMat = createFirePlasmaShader(primaryHex, glowHex);
    shaderMaterials.push(plasmaMat);
    const wake = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.4, 12, 2, true), plasmaMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.y = 0.9;
    group.add(wake);
  } else if (ability.id === 'inferno') {
    const plasmaMat = createFirePlasmaShader(primaryHex, glowHex);
    shaderMaterials.push(plasmaMat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, ability.radius * 0.9, 32), plasmaMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    const vortexCol = new THREE.Mesh(
      new THREE.CylinderGeometry(ability.radius * 0.58, ability.radius * 0.36, 3.2, 20, 4, true),
      plasmaMat,
    );
    vortexCol.position.y = 1.6;
    spinTargets.push({ obj: vortexCol, speedX: 0, speedY: 6, speedZ: 0 });
    group.add(ring, vortexCol);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 8, 2, true), plasmaMat);
      pillar.position.set(Math.cos(a) * (ability.radius * 0.56), 1.2, Math.sin(a) * (ability.radius * 0.56));
      growYTargets.push(pillar);
      group.add(pillar);
    }
  }
  // 2. WATER ABILITIES
  else if (ability.id === 'water_projectile') {
    const waterMat = createWaterFlowShader(primaryHex, glowHex);
    shaderMaterials.push(waterMat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(ability.radius * 0.54, 14, 10), solidMat());
    const outer = new THREE.Mesh(new THREE.SphereGeometry(ability.radius * 0.95, 16, 12), waterMat);
    const crestRing = new THREE.Mesh(new THREE.TorusGeometry(ability.radius * 1.05, 0.06, 8, 22), waterMat);
    spinTargets.push({ obj: crestRing, speedX: 4, speedY: 10, speedZ: 5 });
    group.add(core, outer, crestRing);
  } else if (ability.id === 'ice_spear') {
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: glowHex,
      emissive: primaryHex,
      emissiveIntensity: 0.75,
      roughness: 0.12,
      metalness: 0.1,
      transmission: 0.35,
      transparent: true,
      opacity: 0.92,
    });
    const mainLance = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.2, 6), iceMat);
    mainLance.rotation.x = Math.PI / 2;
    const shardL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.15, 5), iceMat);
    shardL.rotation.x = Math.PI / 2;
    shardL.position.set(-0.22, 0.05, -0.2);
    const shardR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.15, 5), iceMat);
    shardR.rotation.x = Math.PI / 2;
    shardR.position.set(0.22, -0.05, -0.2);
    group.add(mainLance, shardL, shardR);
    spinTargets.push({ obj: group, speedX: 0, speedY: 0, speedZ: 12 });
  } else if (ability.id === 'water_shield') {
    const waterMat = createWaterFlowShader(primaryHex, glowHex);
    shaderMaterials.push(waterMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.36, 18, 12), waterMat);
    dome.position.y = 1.05;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.1, 8, 28), waterMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.05;
    spinTargets.push({ obj: ring, speedX: 0, speedY: 5, speedZ: 0.6 });
    group.add(dome, ring);
  } else if (ability.id === 'ice_prison') {
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: glowHex,
      emissive: primaryHex,
      emissiveIntensity: 0.85,
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.86,
    });
    const waterMat = createWaterFlowShader(primaryHex, glowHex);
    shaderMaterials.push(waterMat);
    const cageRadius = 2.35;
    const iceFloor = new THREE.Mesh(new THREE.CircleGeometry(cageRadius * 1.05, 28), waterMat);
    iceFloor.rotation.x = -Math.PI / 2;
    iceFloor.position.y = 0.06;
    const iceRing = new THREE.Mesh(new THREE.TorusGeometry(cageRadius, 0.12, 8, 28), iceMat);
    iceRing.rotation.x = Math.PI / 2;
    iceRing.position.y = 1.5;
    group.add(iceFloor, iceRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.35, 5), iceMat);
      crystal.position.set(Math.cos(a) * cageRadius, 1.1, Math.sin(a) * cageRadius);
      crystal.rotation.z = Math.cos(a) * 0.22;
      crystal.rotation.x = -Math.sin(a) * 0.22;
      growYTargets.push(crystal);
      group.add(crystal);
    }
  }
  // 3. EARTH ABILITIES
  else if (ability.id === 'rock_throw') {
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#57534e',
      emissive: primaryHex,
      emissiveIntensity: 0.25,
      roughness: 0.9,
      metalness: 0.06,
      flatShading: true,
    });
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(ability.radius * 0.78, 1), rockMat);
    const orbitGroup = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), rockMat);
      chip.position.set(Math.cos(a) * 0.95, i % 2 === 0 ? 0.2 : -0.2, Math.sin(a) * 0.95);
      orbitGroup.add(chip);
    }
    spinTargets.push({ obj: boulder, speedX: 6, speedY: 5, speedZ: 0 });
    spinTargets.push({ obj: orbitGroup, speedX: 0, speedY: 9, speedZ: 3 });
    group.add(boulder, orbitGroup);
  } else if (ability.id === 'earth_wall') {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#44403c',
      emissive: primaryHex,
      emissiveIntensity: 0.28,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    });
    const crackMat = createEarthCrackShader(glowHex);
    shaderMaterials.push(crackMat);
    const crackDisc = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.2), crackMat);
    crackDisc.rotation.x = -Math.PI / 2;
    crackDisc.position.y = 0.05;
    group.add(crackDisc);

    // Solid central blocking slab + jagged flanking monoliths
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.55, 0.95), stoneMat);
    slab.position.set(0, 1.25, 0);
    growYTargets.push(slab);
    group.add(slab);

    for (let i = -2; i <= 2; i++) {
      const h = 2.0 + (2 - Math.abs(i)) * 0.55;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.48, h, 5), stoneMat);
      spire.position.set(i * 0.82, h * 0.48, (Math.abs(i) % 2) * 0.22);
      spire.rotation.z = -i * 0.06;
      growYTargets.push(spire);
      group.add(spire);
    }
  } else if (ability.id === 'stone_spikes') {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#44403c',
      emissive: primaryHex,
      emissiveIntensity: 0.35,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    });
    const crackMat = createEarthCrackShader(glowHex);
    shaderMaterials.push(crackMat);
    const crackDisc = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), crackMat);
    crackDisc.rotation.x = -Math.PI / 2;
    crackDisc.position.y = 0.05;
    group.add(crackDisc);

    for (let i = -2; i <= 2; i++) {
      const h = 1.6 + (2 - Math.abs(i)) * 0.55;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42, h, 5), stoneMat);
      spire.position.set(i * 0.65, h * 0.48, (Math.abs(i) % 2) * 0.25);
      spire.rotation.z = -i * 0.08;
      growYTargets.push(spire);
      group.add(spire);
    }
  } else if (ability.id === 'earthquake') {
    const crackMat = createEarthCrackShader(glowHex);
    shaderMaterials.push(crackMat);
    const crackDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(ability.radius * 2.0, ability.radius * 2.0),
      crackMat,
    );
    crackDisc.rotation.x = -Math.PI / 2;
    crackDisc.position.y = 0.06;
    group.add(crackDisc);
  }
  // 4. AIR ABILITIES
  else if (ability.id === 'air_blast') {
    const windMat = createAirVortexShader(primaryHex, glowHex);
    shaderMaterials.push(windMat);
    const core = new THREE.Mesh(new THREE.TorusGeometry(ability.radius * 0.68, 0.16, 8, 22), windMat);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(ability.radius * 0.45, 12, 10), windMat);
    spinTargets.push({ obj: core, speedX: 0, speedY: 0, speedZ: 14 });
    group.add(core, inner);
  } else if (ability.id === 'wind_dash') {
    const windMat = createAirVortexShader(primaryHex, glowHex);
    shaderMaterials.push(windMat);
    const slip = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.35, 2.4, 14, 2, true), windMat);
    slip.rotation.x = Math.PI / 2;
    slip.position.y = 0.95;
    group.add(slip);
  } else if (ability.id === 'tornado') {
    const windMat = createAirVortexShader(primaryHex, glowHex);
    shaderMaterials.push(windMat);
    const outerFunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 0.45, 4.0, 18, 6, true),
      windMat,
    );
    outerFunnel.position.y = 2.0;
    const innerFunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 0.25, 3.5, 14, 4, true),
      windMat,
    );
    innerFunnel.position.y = 1.75;
    spinTargets.push({ obj: outerFunnel, speedX: 0, speedY: 11, speedZ: 0 });
    spinTargets.push({ obj: innerFunnel, speedX: 0, speedY: -15, speedZ: 0 });
    group.add(outerFunnel, innerFunnel);
  } else if (ability.id === 'wind_barrier') {
    const windMat = createAirVortexShader(primaryHex, glowHex);
    shaderMaterials.push(windMat);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35 + i * 0.32, 0.13, 8, 26), windMat);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.24;
      ring.position.y = 1.05;
      spinTargets.push({ obj: ring, speedX: 0, speedY: i % 2 === 0 ? 8 : -8, speedZ: 0 });
      group.add(ring);
    }
  }

  return { group, shaderMaterials, spinTargets, growYTargets };
}

export function updateAbilityVisual(
  visual: BuiltAbilityVisual,
  dt: number,
  elapsed: number,
  lifeProgress: number,
): void {
  for (const mat of visual.shaderMaterials) {
    if (mat.uniforms.uTime) mat.uniforms.uTime.value = elapsed;
    if (mat.uniforms.uProgress) mat.uniforms.uProgress.value = lifeProgress;
  }
  for (const s of visual.spinTargets) {
    s.obj.rotation.x += s.speedX * dt;
    s.obj.rotation.y += s.speedY * dt;
    s.obj.rotation.z += s.speedZ * dt;
  }
  if (visual.growYTargets.length > 0) {
    const grow = Math.min(1, lifeProgress * 6.5);
    const shrink = lifeProgress > 0.84 ? Math.max(0, 1 - (lifeProgress - 0.84) / 0.16) : 1;
    const scaleY = Math.max(0.05, grow * shrink);
    for (const obj of visual.growYTargets) {
      obj.scale.y = scaleY;
    }
  }
}

export function disposeAbilityVisual(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}
