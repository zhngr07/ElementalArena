import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import type { ElementId } from '../core/types';
import type { AssetFactory, ArenaTextures } from '../engine/AssetFactory';

export interface FighterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  chest: THREE.Group;
  headGroup: THREE.Group;
  capeTop: THREE.Group;
  capeMid: THREE.Group;
  tassetFront: THREE.Group;
  tassetLeft: THREE.Group;
  tassetRight: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist: THREE.Group;
  leftFingers: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist: THREE.Group;
  rightFingers: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  shieldMesh: THREE.Mesh;
  telegraphRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  auraGroup: THREE.Group;
  coreMaterial: THREE.MeshStandardMaterial;
  armorMaterials: THREE.MeshStandardMaterial[];
  setElement: (element: ElementId) => void;
  applyCosmetics: (
    element: ElementId,
    skinSpec?: import('../core/types').CosmeticAppearanceSpec,
    auraSpec?: import('../core/types').CosmeticAppearanceSpec,
  ) => void;
  setHitFlash: (active: boolean) => void;
  setFistCurl: (curlAmount: number) => void;
}

function makeLatheProfile(
  radii: Array<[number, number]>,
  segments = 14,
): THREE.LatheGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedCapeGeo(
  topWidth: number,
  bottomWidth: number,
  height: number,
  foldDepth: number,
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(1, height, 10, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i); // -0.5 .. 0.5
    const y = pos.getY(i); // -height/2 .. +height/2
    const t = 0.5 - y / height; // 0 at top, 1 at bottom
    const width = topWidth + (bottomWidth - topWidth) * t;
    const x = nx * width;
    // Wrap gently around shoulders and carve vertical fabric pleats
    const wrapZ = 0.045 * (nx * nx * 4);
    const pleats = Math.cos(nx * Math.PI * 5) * foldDepth * (0.35 + 0.65 * t);
    // Pointed medieval hem notch at bottom center
    const hemY = y - Math.cos(nx * Math.PI) * 0.055 * t;
    pos.setXYZ(i, x, hemY - height * 0.5, wrapZ + pleats);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Optional async GLTF/GLB character hook preserved for future external skeletal models.
 */
export async function loadOptionalGLTFCharacter(url: string): Promise<THREE.Group | null> {
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  } catch {
    return null;
  }
}

export function buildHumanoidFighter(
  name: string,
  element: ElementId,
  assets: AssetFactory,
  textures: Pick<ArenaTextures, 'contactShadowMap' | 'armorRoughnessMap' | 'fabricBumpMap' | 'leatherBumpMap'>,
  isSoftwareGl: boolean,
): FighterRig {
  const palette = ELEMENT_DEFINITIONS[element];

  const root = new THREE.Group();
  root.name = name;

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'bodyPivot';
  root.add(bodyPivot);

  // Grounded radial contact shadow
  const shadowGeo = assets.trackGeometry(new THREE.CircleGeometry(1.02, 24));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = assets.trackMaterial(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Ground attack telegraph ring (visible during AI heavy/ability windup)
  const teleGeo = assets.trackGeometry(new THREE.RingGeometry(0.88, 1.04, 32));
  teleGeo.rotateX(-Math.PI / 2);
  const teleMat = assets.trackMaterial(
    new THREE.MeshBasicMaterial({
      color: palette.glowHex,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const telegraphRing = new THREE.Mesh(teleGeo, teleMat);
  telegraphRing.position.y = 0.035;
  telegraphRing.visible = false;
  root.add(telegraphRing);

  // Calibrated PBR Materials (distinct roughness & metalness contrast for crisp daylight readability)
  const armorMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.armorHex,
      roughnessMap: textures.armorRoughnessMap,
      roughness: 0.34,
      metalness: 0.68,
    }),
  );
  const clothMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.clothHex,
      bumpMap: textures.fabricBumpMap,
      bumpScale: 0.032,
      roughness: 0.91,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const trimClothMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.trimClothHex,
      bumpMap: textures.fabricBumpMap,
      bumpScale: 0.026,
      roughness: 0.74,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  const leatherMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.leatherHex,
      bumpMap: textures.leatherBumpMap,
      bumpScale: 0.032,
      roughness: 0.68,
      metalness: 0.1,
    }),
  );
  const metalTrimMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.metalHex,
      roughness: 0.2,
      metalness: 0.92,
    }),
  );
  const skinMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.skinHex,
      roughness: 0.58,
      metalness: 0.02,
    }),
  );
  const coreMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.primaryHex,
      emissive: palette.glowHex,
      emissiveIntensity: 1.55,
      roughness: 0.18,
      metalness: 0.16,
    }),
  );

  // ================= PELVIS & BELT & TASSETS (y = 0.98) =================
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.98, 0);
  bodyPivot.add(pelvis);

  const pelvisMesh = new THREE.Mesh(
    assets.trackGeometry(
      makeLatheProfile([
        [0.01, -0.1],
        [0.16, -0.07],
        [0.2, 0.03],
        [0.18, 0.12],
        [0.01, 0.14],
      ]),
    ),
    leatherMat,
  );
  pelvisMesh.scale.set(1.16, 1, 0.82);
  pelvisMesh.castShadow = !isSoftwareGl;
  pelvis.add(pelvisMesh);

  // Ornate belt + elemental buckle
  const belt = new THREE.Mesh(
    assets.trackGeometry(new THREE.CylinderGeometry(0.205, 0.215, 0.08, 14)),
    leatherMat,
  );
  belt.scale.set(1.18, 1, 0.84);
  belt.position.y = 0.09;
  pelvis.add(belt);

  const beltBuckle = new THREE.Mesh(
    assets.trackGeometry(new THREE.BoxGeometry(0.11, 0.09, 0.05)),
    metalTrimMat,
  );
  beltBuckle.position.set(0, 0.09, 0.175);
  pelvis.add(beltBuckle);

  const beltGem = new THREE.Mesh(
    assets.trackGeometry(new THREE.OctahedronGeometry(0.034, 0)),
    coreMat,
  );
  beltGem.position.set(0, 0.09, 0.2);
  pelvis.add(beltGem);

  // Front & Side Cloth Tassets (skirt armor panels)
  const tassetFront = new THREE.Group();
  tassetFront.name = 'tassetFront';
  tassetFront.position.set(0, 0.05, 0.16);
  pelvis.add(tassetFront);

  const frontTabard = new THREE.Mesh(
    assets.trackGeometry(new THREE.BoxGeometry(0.16, 0.36, 0.025)),
    trimClothMat,
  );
  frontTabard.position.set(0, -0.18, 0.01);
  frontTabard.rotation.x = -0.08;
  frontTabard.castShadow = !isSoftwareGl;
  tassetFront.add(frontTabard);

  const tassetLeft = new THREE.Group();
  tassetLeft.position.set(-0.22, 0.04, 0);
  pelvis.add(tassetLeft);
  const leftSkirt = new THREE.Mesh(
    assets.trackGeometry(new THREE.BoxGeometry(0.03, 0.34, 0.24)),
    clothMat,
  );
  leftSkirt.position.set(-0.02, -0.17, 0);
  leftSkirt.rotation.z = 0.18;
  tassetLeft.add(leftSkirt);

  const tassetRight = new THREE.Group();
  tassetRight.position.set(0.22, 0.04, 0);
  pelvis.add(tassetRight);
  const rightSkirt = new THREE.Mesh(
    assets.trackGeometry(new THREE.BoxGeometry(0.03, 0.34, 0.24)),
    clothMat,
  );
  rightSkirt.position.set(0.02, -0.17, 0);
  rightSkirt.rotation.z = -0.18;
  tassetRight.add(rightSkirt);

  // ================= TORSO & SCULPTED CHESTPLATE =================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.13, 0);
  pelvis.add(torso);

  const abdomen = new THREE.Mesh(
    assets.trackGeometry(
      makeLatheProfile([
        [0.16, 0.0],
        [0.175, 0.14],
        [0.215, 0.28],
      ]),
    ),
    clothMat,
  );
  abdomen.scale.set(1.12, 1, 0.8);
  abdomen.castShadow = !isSoftwareGl;
  torso.add(abdomen);

  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.set(0, 0.26, 0);
  torso.add(chest);

  const chestSculpt = new THREE.Mesh(
    assets.trackGeometry(
      makeLatheProfile([
        [0.19, 0.0],
        [0.255, 0.12],
        [0.265, 0.24],
        [0.18, 0.31],
        [0.09, 0.34],
      ]),
    ),
    armorMat,
  );
  chestSculpt.scale.set(1.16, 1, 0.78);
  chestSculpt.castShadow = !isSoftwareGl;
  chest.add(chestSculpt);

  // Sculpted pectoral breastplate & metallic collar gorget
  const breastplate = new THREE.Mesh(
    assets.trackGeometry(new THREE.CylinderGeometry(0.24, 0.19, 0.22, 10, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
    metalTrimMat,
  );
  breastplate.position.set(0, 0.17, 0.04);
  breastplate.scale.set(1.12, 1, 0.78);
  chest.add(breastplate);

  const gorget = new THREE.Mesh(
    assets.trackGeometry(new THREE.TorusGeometry(0.125, 0.032, 8, 16)),
    metalTrimMat,
  );
  gorget.rotation.x = Math.PI / 2;
  gorget.position.set(0, 0.31, 0.01);
  chest.add(gorget);

  // Glowing chest rune core
  const coreHousing = new THREE.Mesh(
    assets.trackGeometry(new THREE.CylinderGeometry(0.068, 0.078, 0.04, 6)),
    metalTrimMat,
  );
  coreHousing.rotation.x = Math.PI / 2;
  coreHousing.position.set(0, 0.18, 0.215);
  chest.add(coreHousing);

  const coreGem = new THREE.Mesh(
    assets.trackGeometry(new THREE.OctahedronGeometry(0.052, 0)),
    coreMat,
  );
  coreGem.position.set(0, 0.18, 0.235);
  chest.add(coreGem);

  // Multi-segment sculpted pleated War-Cape
  const capeTop = new THREE.Group();
  capeTop.name = 'capeTop';
  capeTop.position.set(0, 0.29, -0.185);
  chest.add(capeTop);

  const upperCapeMesh = new THREE.Mesh(
    assets.trackGeometry(makeSculptedCapeGeo(0.36, 0.48, 0.48, 0.022)),
    clothMat,
  );
  upperCapeMesh.castShadow = !isSoftwareGl;
  capeTop.add(upperCapeMesh);

  // Draped shoulder cloak clasp bridging cape to gorget
  const capeMantle = new THREE.Mesh(
    assets.trackGeometry(new THREE.CylinderGeometry(0.2, 0.24, 0.09, 12, 1, false, Math.PI * 0.55, Math.PI * 0.9)),
    trimClothMat,
  );
  capeMantle.position.set(0, 0.01, 0.04);
  capeTop.add(capeMantle);

  const capeMid = new THREE.Group();
  capeMid.name = 'capeMid';
  capeMid.position.set(0, -0.45, 0);
  capeTop.add(capeMid);

  const lowerCapeMesh = new THREE.Mesh(
    assets.trackGeometry(makeSculptedCapeGeo(0.47, 0.62, 0.52, 0.03)),
    clothMat,
  );
  lowerCapeMesh.castShadow = !isSoftwareGl;
  capeMid.add(lowerCapeMesh);

  const capeHemTrim = new THREE.Mesh(
    assets.trackGeometry(makeSculptedCapeGeo(0.61, 0.63, 0.08, 0.03)),
    trimClothMat,
  );
  capeHemTrim.position.y = -0.45;
  capeMid.add(capeHemTrim);

  // ================= DETAILED HEAD, FACE & ELEMENTAL HEADGEAR =================
  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  headGroup.position.set(0, 0.34, 0);
  chest.add(headGroup);

  const neck = new THREE.Mesh(
    assets.trackGeometry(new THREE.CylinderGeometry(0.068, 0.082, 0.12, 10)),
    skinMat,
  );
  neck.position.y = 0.04;
  headGroup.add(neck);

  // Cranium + tapered jawline
  const cranium = new THREE.Mesh(
    assets.trackGeometry(new THREE.SphereGeometry(0.118, 14, 12)),
    skinMat,
  );
  cranium.position.set(0, 0.21, 0);
  cranium.scale.set(0.92, 1.08, 1.0);
  cranium.castShadow = !isSoftwareGl;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(
    assets.trackGeometry(new THREE.CylinderGeometry(0.095, 0.058, 0.1, 10)),
    skinMat,
  );
  jaw.position.set(0, 0.135, 0.015);
  jaw.scale.set(0.9, 1, 0.96);
  headGroup.add(jaw);

  // Nose bridge & brow ridge
  const nose = new THREE.Mesh(
    assets.trackGeometry(new THREE.ConeGeometry(0.018, 0.055, 5)),
    skinMat,
  );
  nose.rotation.x = Math.PI * 0.35;
  nose.position.set(0, 0.19, 0.118);
  headGroup.add(nose);

  const browRidge = new THREE.Mesh(
    assets.trackGeometry(new THREE.BoxGeometry(0.145, 0.025, 0.05)),
    skinMat,
  );
  browRidge.position.set(0, 0.228, 0.095);
  headGroup.add(browRidge);

  // Glowing elemental eyes
  const eyeGeo = assets.trackGeometry(new THREE.SphereGeometry(0.016, 8, 6));
  const leftEye = new THREE.Mesh(eyeGeo, coreMat);
  leftEye.position.set(-0.04, 0.205, 0.104);
  leftEye.scale.set(1.2, 0.7, 0.6);
  const rightEye = new THREE.Mesh(eyeGeo, coreMat);
  rightEye.position.set(0.04, 0.205, 0.104);
  rightEye.scale.set(1.2, 0.7, 0.6);
  headGroup.add(leftEye, rightEye);

  // Armored half-helm / hood base
  const helmHood = new THREE.Mesh(
    assets.trackGeometry(new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    armorMat,
  );
  helmHood.position.set(0, 0.22, -0.01);
  helmHood.rotation.x = -0.18;
  helmHood.castShadow = !isSoftwareGl;
  headGroup.add(helmHood);

  const circlet = new THREE.Mesh(
    assets.trackGeometry(new THREE.TorusGeometry(0.125, 0.016, 6, 18)),
    metalTrimMat,
  );
  circlet.rotation.x = Math.PI / 2 - 0.18;
  circlet.position.set(0, 0.245, 0);
  headGroup.add(circlet);

  // Element-specific costume accessories groups
  const fireAccessories = new THREE.Group();
  const waterAccessories = new THREE.Group();
  const earthAccessories = new THREE.Group();
  const airAccessories = new THREE.Group();

  // FIRE: Swept obsidian/gold flame horns + high collar crest
  const hornGeo = assets.trackGeometry(new THREE.ConeGeometry(0.032, 0.22, 6));
  const fHornL = new THREE.Mesh(hornGeo, metalTrimMat);
  fHornL.position.set(-0.1, 0.33, 0.02);
  fHornL.rotation.set(-0.35, 0, 0.48);
  const fHornR = new THREE.Mesh(hornGeo, metalTrimMat);
  fHornR.position.set(0.1, 0.33, 0.02);
  fHornR.rotation.set(-0.35, 0, -0.48);
  const fMask = new THREE.Mesh(
    assets.trackGeometry(new THREE.CylinderGeometry(0.108, 0.095, 0.085, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9)),
    trimClothMat,
  );
  fMask.position.set(0, 0.135, 0.015);
  fireAccessories.add(fHornL, fHornR, fMask);

  // WATER: Silver crescent tiara + flowing hydro crest
  const wCrest = new THREE.Mesh(
    assets.trackGeometry(new THREE.TorusGeometry(0.095, 0.018, 6, 14, Math.PI)),
    metalTrimMat,
  );
  wCrest.position.set(0, 0.33, 0.02);
  const wDrop = new THREE.Mesh(assets.trackGeometry(new THREE.OctahedronGeometry(0.035, 0)), coreMat);
  wDrop.position.set(0, 0.265, 0.13);
  waterAccessories.add(wCrest, wDrop);

  // EARTH: Heavy stone brow ridge + monolithic horn guards
  const ePlate = new THREE.Mesh(
    assets.trackGeometry(new THREE.BoxGeometry(0.24, 0.075, 0.08)),
    metalTrimMat,
  );
  ePlate.position.set(0, 0.26, 0.08);
  const eChin = new THREE.Mesh(
    assets.trackGeometry(new THREE.BoxGeometry(0.12, 0.09, 0.08)),
    armorMat,
  );
  eChin.position.set(0, 0.115, 0.065);
  earthAccessories.add(ePlate, eChin);

  // AIR: Twin swept feathered silver ear-wings + top plume
  const wingGeo = assets.trackGeometry(new THREE.BoxGeometry(0.02, 0.18, 0.09));
  const aWingL = new THREE.Mesh(wingGeo, metalTrimMat);
  aWingL.position.set(-0.135, 0.24, -0.03);
  aWingL.rotation.set(-0.5, -0.2, 0.22);
  const aWingR = new THREE.Mesh(wingGeo, metalTrimMat);
  aWingR.position.set(0.135, 0.24, -0.03);
  aWingR.rotation.set(-0.5, 0.2, -0.22);
  const aPlume = new THREE.Mesh(assets.trackGeometry(new THREE.ConeGeometry(0.04, 0.22, 6)), trimClothMat);
  aPlume.position.set(0, 0.35, -0.05);
  aPlume.rotation.x = -0.7;
  airAccessories.add(aWingL, aWingR, aPlume);

  headGroup.add(fireAccessories, waterAccessories, earthAccessories, airAccessories);

  // ================= ARTICULATED ARMS, HANDS & FINGERS =================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.name = side === -1 ? 'leftShoulder' : 'rightShoulder';
    shoulder.position.set(side * 0.32, 0.27, 0);
    chest.add(shoulder);

    // Layered Curved Pauldron
    const pauldronOuter = new THREE.Mesh(
      assets.trackGeometry(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      armorMat,
    );
    pauldronOuter.rotation.z = side * -0.52;
    pauldronOuter.castShadow = !isSoftwareGl;
    shoulder.add(pauldronOuter);

    const pauldronTrim = new THREE.Mesh(
      assets.trackGeometry(new THREE.TorusGeometry(0.125, 0.016, 6, 16)),
      metalTrimMat,
    );
    pauldronTrim.rotation.x = Math.PI / 2;
    pauldronTrim.rotation.y = side * 0.52;
    pauldronTrim.position.set(side * 0.02, -0.03, 0);
    shoulder.add(pauldronTrim);

    // Sculpted bicep / sleeve
    const bicep = new THREE.Mesh(
      assets.trackGeometry(
        makeLatheProfile([
          [0.056, -0.28],
          [0.068, -0.15],
          [0.064, -0.02],
        ]),
      ),
      clothMat,
    );
    bicep.castShadow = !isSoftwareGl;
    shoulder.add(bicep);

    const elbow = new THREE.Group();
    elbow.name = side === -1 ? 'leftElbow' : 'rightElbow';
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    // Elbow cop guard
    const elbowGuard = new THREE.Mesh(
      assets.trackGeometry(new THREE.SphereGeometry(0.062, 8, 6)),
      metalTrimMat,
    );
    elbowGuard.position.set(0, 0, -0.015);
    elbow.add(elbowGuard);

    // Sculpted forearm bracer / glove cuff
    const forearm = new THREE.Mesh(
      assets.trackGeometry(
        makeLatheProfile([
          [0.046, -0.26],
          [0.062, -0.1],
          [0.056, 0.0],
        ]),
      ),
      armorMat,
    );
    forearm.castShadow = !isSoftwareGl;
    elbow.add(forearm);

    const wrist = new THREE.Group();
    wrist.name = side === -1 ? 'leftWrist' : 'rightWrist';
    wrist.position.set(0, -0.26, 0);
    elbow.add(wrist);

    const gloveCuff = new THREE.Mesh(
      assets.trackGeometry(new THREE.CylinderGeometry(0.054, 0.048, 0.05, 10)),
      leatherMat,
    );
    gloveCuff.position.y = 0.01;
    wrist.add(gloveCuff);

    // Palm + glowing knuckle rune
    const palm = new THREE.Mesh(
      assets.trackGeometry(new THREE.BoxGeometry(0.072, 0.082, 0.045)),
      leatherMat,
    );
    palm.position.set(0, -0.042, 0);
    wrist.add(palm);

    const knuckleGlow = new THREE.Mesh(
      assets.trackGeometry(new THREE.BoxGeometry(0.052, 0.022, 0.02)),
      coreMat,
    );
    knuckleGlow.position.set(0, -0.06, 0.022);
    wrist.add(knuckleGlow);

    // Thumb
    const thumb = new THREE.Mesh(
      assets.trackGeometry(new THREE.CapsuleGeometry(0.012, 0.032, 3, 6)),
      skinMat,
    );
    thumb.position.set(side * -0.038, -0.048, 0.024);
    thumb.rotation.z = side * 0.45;
    wrist.add(thumb);

    // 4 Articulated Fingers
    const fingers = new THREE.Group();
    fingers.name = side === -1 ? 'leftFingers' : 'rightFingers';
    fingers.position.set(0, -0.082, 0);
    wrist.add(fingers);

    const fingerGeo = assets.trackGeometry(new THREE.CapsuleGeometry(0.0095, 0.04, 3, 6));
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(fingerGeo, skinMat);
      const xOff = (f - 1.5) * 0.017;
      finger.position.set(xOff, -0.025, 0);
      fingers.add(finger);
    }

    return { shoulder, elbow, wrist, fingers };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // ================= ARTICULATED LEGS & SCULPTED ARMORED BOOTS =================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.name = side === -1 ? 'leftHip' : 'rightHip';
    hip.position.set(side * 0.135, -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      assets.trackGeometry(
        makeLatheProfile([
          [0.068, -0.43],
          [0.088, -0.22],
          [0.098, -0.02],
        ]),
      ),
      clothMat,
    );
    thigh.castShadow = !isSoftwareGl;
    hip.add(thigh);

    // Leather thigh strap
    const thighStrap = new THREE.Mesh(
      assets.trackGeometry(new THREE.CylinderGeometry(0.086, 0.084, 0.045, 12)),
      leatherMat,
    );
    thighStrap.position.y = -0.22;
    hip.add(thighStrap);

    const knee = new THREE.Group();
    knee.name = side === -1 ? 'leftKnee' : 'rightKnee';
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    // Sculpted knee poleyn
    const kneeGuard = new THREE.Mesh(
      assets.trackGeometry(new THREE.SphereGeometry(0.074, 10, 8)),
      metalTrimMat,
    );
    kneeGuard.position.set(0, 0, 0.025);
    kneeGuard.scale.set(0.95, 1.05, 0.78);
    knee.add(kneeGuard);

    // Contoured shin greave
    const shin = new THREE.Mesh(
      assets.trackGeometry(
        makeLatheProfile([
          [0.052, -0.42],
          [0.072, -0.22],
          [0.068, -0.02],
        ]),
      ),
      armorMat,
    );
    shin.castShadow = !isSoftwareGl;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.name = side === -1 ? 'leftAnkle' : 'rightAnkle';
    ankle.position.set(0, -0.43, 0);
    knee.add(ankle);

    // Multi-part Armored Boot
    const bootCuff = new THREE.Mesh(
      assets.trackGeometry(new THREE.CylinderGeometry(0.062, 0.056, 0.08, 10)),
      leatherMat,
    );
    bootCuff.position.y = 0.03;
    ankle.add(bootCuff);

    const bootVamp = new THREE.Mesh(
      assets.trackGeometry(new THREE.BoxGeometry(0.105, 0.075, 0.19)),
      leatherMat,
    );
    bootVamp.position.set(0, -0.025, 0.045);
    bootVamp.castShadow = !isSoftwareGl;
    ankle.add(bootVamp);

    const bootToeCap = new THREE.Mesh(
      assets.trackGeometry(new THREE.SphereGeometry(0.054, 10, 6)),
      metalTrimMat,
    );
    bootToeCap.position.set(0, -0.035, 0.135);
    bootToeCap.scale.set(0.98, 0.65, 1.1);
    ankle.add(bootToeCap);

    const bootSole = new THREE.Mesh(
      assets.trackGeometry(new THREE.BoxGeometry(0.112, 0.028, 0.25)),
      armorMat,
    );
    bootSole.position.set(0, -0.062, 0.055);
    ankle.add(bootSole);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ================= ELEMENTAL SHIELD SPHERE =================
  const shieldMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.glowHex,
      emissive: palette.primaryHex,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.3,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const shieldMesh = new THREE.Mesh(
    assets.trackGeometry(new THREE.IcosahedronGeometry(1.24, 2)),
    shieldMat,
  );
  shieldMesh.position.y = 1.08;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // ================= COSMETIC AURA & ORNAMENT HOOKS =================
  const auraGroup = new THREE.Group();
  auraGroup.name = 'cosmeticAura';
  auraGroup.visible = false;
  root.add(auraGroup);

  const auraMat = assets.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: palette.glowHex,
      emissive: palette.glowHex,
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.54,
      roughness: 0.22,
      metalness: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const auraRingLower = new THREE.Mesh(
    assets.trackGeometry(new THREE.TorusGeometry(0.92, 0.032, 6, 28)),
    auraMat,
  );
  auraRingLower.rotation.x = Math.PI / 2;
  auraRingLower.position.y = 0.25;

  const auraRingUpper = new THREE.Mesh(
    assets.trackGeometry(new THREE.TorusGeometry(0.68, 0.025, 6, 24)),
    auraMat,
  );
  auraRingUpper.rotation.x = Math.PI / 2 + 0.28;
  auraRingUpper.position.y = 1.45;

  const auraOrbs = new THREE.Group();
  const orbGeo = assets.trackGeometry(new THREE.OctahedronGeometry(0.065, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const orb = new THREE.Mesh(orbGeo, auraMat);
    orb.position.set(Math.cos(a) * 0.85, 1.15 + (i % 2) * 0.25, Math.sin(a) * 0.85);
    auraOrbs.add(orb);
  }
  auraGroup.add(auraRingLower, auraRingUpper, auraOrbs);

  // Head/Chest Cosmetic Ornaments (Crown, Halo, Spikes, Wings)
  const cosmeticCrown = new THREE.Group();
  cosmeticCrown.visible = false;
  for (let i = 0; i < 5; i++) {
    const a = ((i - 2) / 5) * Math.PI * 0.85;
    const spike = new THREE.Mesh(assets.trackGeometry(new THREE.ConeGeometry(0.024, 0.14, 5)), metalTrimMat);
    spike.position.set(Math.sin(a) * 0.12, 0.34, Math.cos(a) * 0.11);
    spike.rotation.x = 0.18;
    cosmeticCrown.add(spike);
  }
  headGroup.add(cosmeticCrown);

  const cosmeticHalo = new THREE.Mesh(
    assets.trackGeometry(new THREE.TorusGeometry(0.24, 0.016, 6, 24)),
    coreMat,
  );
  cosmeticHalo.position.set(0, 0.34, -0.14);
  cosmeticHalo.rotation.x = 0.35;
  cosmeticHalo.visible = false;
  headGroup.add(cosmeticHalo);

  const cosmeticWings = new THREE.Group();
  cosmeticWings.visible = false;
  const wingBladeGeo = assets.trackGeometry(new THREE.BoxGeometry(0.03, 0.65, 0.22));
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 2; k++) {
      const blade = new THREE.Mesh(wingBladeGeo, metalTrimMat);
      blade.position.set(side * (0.28 + k * 0.14), 0.34 - k * 0.12, -0.22);
      blade.rotation.z = side * (-0.45 - k * 0.22);
      blade.rotation.y = side * 0.28;
      cosmeticWings.add(blade);
    }
  }
  chest.add(cosmeticWings);

  const cosmeticSpikes = new THREE.Group();
  cosmeticSpikes.visible = false;
  const spGeo = assets.trackGeometry(new THREE.ConeGeometry(0.04, 0.22, 5));
  for (const side of [-1, 1] as const) {
    const sp = new THREE.Mesh(spGeo, coreMat);
    sp.position.set(side * 0.35, 0.38, -0.02);
    sp.rotation.z = side * -0.55;
    cosmeticSpikes.add(sp);
  }
  chest.add(cosmeticSpikes);

  const armorMaterials = [armorMat, clothMat, trimClothMat, leatherMat, metalTrimMat];

  const applyAccessoryVisibility = (el: ElementId) => {
    fireAccessories.visible = el === 'fire';
    waterAccessories.visible = el === 'water';
    earthAccessories.visible = el === 'earth';
    airAccessories.visible = el === 'air';
  };
  applyAccessoryVisibility(element);

  let currentSkinSpec: import('../core/types').CosmeticAppearanceSpec | undefined;
  let currentAuraSpec: import('../core/types').CosmeticAppearanceSpec | undefined;

  const applyColorsAndOrnaments = (nextEl: ElementId) => {
    const p = ELEMENT_DEFINITIONS[nextEl];
    const s = currentSkinSpec;
    armorMat.color.set(s?.armorHex || p.armorHex);
    clothMat.color.set(s?.clothHex || p.clothHex);
    trimClothMat.color.set(s?.trimClothHex || p.trimClothHex);
    metalTrimMat.color.set(s?.metalHex || p.metalHex);
    leatherMat.color.set(p.leatherHex);
    skinMat.color.set(p.skinHex);
    coreMat.color.set(s?.primaryHex || p.primaryHex);
    coreMat.emissive.set(s?.glowHex || p.glowHex);
    shieldMat.color.set(s?.glowHex || p.glowHex);
    shieldMat.emissive.set(s?.primaryHex || p.primaryHex);
    teleMat.color.set(s?.glowHex || p.glowHex);
    applyAccessoryVisibility(nextEl);

    const orn = s?.ornamentStyle ?? 'none';
    cosmeticCrown.visible = orn === 'crown';
    cosmeticHalo.visible = orn === 'halo';
    cosmeticWings.visible = orn === 'wings';
    cosmeticSpikes.visible = orn === 'spikes' || orn === 'pauldrons';

    if (currentAuraSpec?.auraHex) {
      auraGroup.visible = true;
      auraMat.color.set(currentAuraSpec.auraHex);
      auraMat.emissive.set(currentAuraSpec.auraHex);
    } else {
      auraGroup.visible = false;
    }
  };

  const setElement = (nextEl: ElementId) => {
    applyColorsAndOrnaments(nextEl);
  };

  const applyCosmetics = (
    nextEl: ElementId,
    skinSpec?: import('../core/types').CosmeticAppearanceSpec,
    auraSpec?: import('../core/types').CosmeticAppearanceSpec,
  ) => {
    currentSkinSpec = skinSpec;
    currentAuraSpec = auraSpec;
    applyColorsAndOrnaments(nextEl);
  };

  const setHitFlash = (active: boolean) => {
    const em = active ? '#ffffff' : '#000000';
    const intensity = active ? 0.78 : 0;
    for (const m of armorMaterials) {
      m.emissive.set(em);
      m.emissiveIntensity = intensity;
    }
  };

  const setFistCurl = (curlAmount: number) => {
    const rot = Math.max(0, Math.min(1, curlAmount)) * 1.15;
    leftArm.fingers.rotation.x = rot;
    rightArm.fingers.rotation.x = rot;
  };

  return {
    root,
    bodyPivot,
    pelvis,
    torso,
    chest,
    headGroup,
    capeTop,
    capeMid,
    tassetFront,
    tassetLeft,
    tassetRight,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftWrist: leftArm.wrist,
    leftFingers: leftArm.fingers,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightWrist: rightArm.wrist,
    rightFingers: rightArm.fingers,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
    shieldMesh,
    telegraphRing,
    contactShadow,
    auraGroup,
    coreMaterial: coreMat,
    armorMaterials,
    setElement,
    applyCosmetics,
    setHitFlash,
    setFistCurl,
  };
}
