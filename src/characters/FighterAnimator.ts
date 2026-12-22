import * as THREE from 'three';
import type { ElementId, FighterActionState } from '../core/types';
import { damp } from '../utils/math';
import type { FighterRig } from './FighterBuilder';

function makeQuatTrack(
  nodePath: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodePath}.quaternion`, times, values);
}

type ElementalVariantKey = 'idle' | 'light_attack' | 'heavy_attack' | 'cast';

interface SharedClipBundle {
  base: Record<Exclude<FighterActionState, ElementalVariantKey>, THREE.AnimationClip>;
  elemental: Record<ElementId, Record<ElementalVariantKey, THREE.AnimationClip>>;
}

function buildElementalVariantClips(element: ElementId): Record<ElementalVariantKey, THREE.AnimationClip> {
  if (element === 'fire') {
    // FIRE: Aggressive low-shoulder brawler guard, explosive haymaker, two-handed volcanic smash, twin fireball thrust
    return {
      idle: new THREE.AnimationClip('fire_idle', 1.35, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.68, 1.35], [0, 0.94, 0, 0, 0.98, 0, 0, 0.94, 0]),
        makeQuatTrack('torso', [0, 0.68, 1.35], [
          [0.14, -0.24, 0],
          [0.19, -0.22, 0],
          [0.14, -0.24, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.68, 1.35], [
          [-0.65, 0.22, 0.24],
          [-0.75, 0.24, 0.28],
          [-0.65, 0.22, 0.24],
        ]),
        makeQuatTrack('leftElbow', [0, 1.35], [
          [-1.32, 0, 0],
          [-1.32, 0, 0],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.68, 1.35], [
          [-0.55, -0.18, -0.22],
          [-0.64, -0.2, -0.26],
          [-0.55, -0.18, -0.22],
        ]),
        makeQuatTrack('rightElbow', [0, 1.35], [
          [-1.25, 0, 0],
          [-1.25, 0, 0],
        ]),
        makeQuatTrack('leftHip', [0, 1.35], [
          [-0.2, 0, 0.08],
          [-0.2, 0, 0.08],
        ]),
        makeQuatTrack('rightHip', [0, 1.35], [
          [0.2, 0, -0.08],
          [0.2, 0, -0.08],
        ]),
        makeQuatTrack('leftKnee', [0, 1.35], [
          [0.28, 0, 0],
          [0.28, 0, 0],
        ]),
        makeQuatTrack('rightKnee', [0, 1.35], [
          [0.24, 0, 0],
          [0.24, 0, 0],
        ]),
      ]),
      light_attack: new THREE.AnimationClip('fire_light', 0.34, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.14, 0.34], [0, 0.92, 0, 0, 0.9, 0.14, 0, 0.94, 0]),
        makeQuatTrack('torso', [0, 0.08, 0.17, 0.34], [
          [0.08, -0.58, 0],
          [0.24, 0.68, 0],
          [0.26, 0.72, 0],
          [0.14, -0.24, 0],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.08, 0.17, 0.34], [
          [0.42, 0, -0.45],
          [-1.65, -0.28, -0.1],
          [-1.5, -0.18, -0.15],
          [-0.55, -0.18, -0.22],
        ]),
        makeQuatTrack('rightElbow', [0, 0.08, 0.17, 0.34], [
          [-1.3, 0, 0],
          [-0.08, 0, 0],
          [-0.25, 0, 0],
          [-1.25, 0, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.17, 0.34], [
          [-0.65, 0.2, 0.24],
          [0.55, 0, 0.32],
          [-0.65, 0.22, 0.24],
        ]),
      ]),
      heavy_attack: new THREE.AnimationClip('fire_heavy', 0.52, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.16, 0.3, 0.52], [0, 0.98, 0, 0, 1.04, -0.06, 0, 0.84, 0.18, 0, 0.94, 0]),
        makeQuatTrack('torso', [0, 0.16, 0.3, 0.52], [
          [-0.22, 0, 0],
          [-0.32, 0, 0],
          [0.48, 0, 0],
          [0.14, -0.24, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.16, 0.3, 0.52], [
          [-0.65, 0.2, 0.24],
          [-2.65, 0.18, 0.18],
          [-0.55, 0.22, 0.1],
          [-0.65, 0.22, 0.24],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.16, 0.3, 0.52], [
          [-0.55, -0.18, -0.22],
          [-2.65, -0.18, -0.18],
          [-0.55, -0.22, -0.1],
          [-0.55, -0.18, -0.22],
        ]),
        makeQuatTrack('leftElbow', [0, 0.16, 0.3, 0.52], [
          [-1.1, 0, 0],
          [-0.35, 0, 0],
          [-0.15, 0, 0],
          [-1.32, 0, 0],
        ]),
        makeQuatTrack('rightElbow', [0, 0.16, 0.3, 0.52], [
          [-1.1, 0, 0],
          [-0.35, 0, 0],
          [-0.15, 0, 0],
          [-1.25, 0, 0],
        ]),
      ]),
      cast: new THREE.AnimationClip('fire_cast', 0.38, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.14, 0.38], [0, 0.92, -0.04, 0, 0.9, 0.14, 0, 0.94, 0]),
        makeQuatTrack('torso', [0, 0.1, 0.22, 0.38], [
          [-0.18, 0, 0],
          [0.28, 0, 0],
          [0.24, 0, 0],
          [0.14, -0.24, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.1, 0.22, 0.38], [
          [0.35, 0, 0.32],
          [-1.55, 0.18, 0.08],
          [-1.42, 0.12, 0.1],
          [-0.65, 0.22, 0.24],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.1, 0.22, 0.38], [
          [0.35, 0, -0.32],
          [-1.55, -0.18, -0.08],
          [-1.42, -0.12, -0.1],
          [-0.55, -0.18, -0.22],
        ]),
        makeQuatTrack('leftElbow', [0, 0.16, 0.38], [
          [-1.15, 0, 0],
          [-0.08, 0, 0],
          [-1.32, 0, 0],
        ]),
        makeQuatTrack('rightElbow', [0, 0.16, 0.38], [
          [-1.15, 0, 0],
          [-0.08, 0, 0],
          [-1.25, 0, 0],
        ]),
      ]),
    };
  }

  if (element === 'water') {
    // WATER: Flowing tai-chi crane poise, sweeping circular arm waves, fluid arc strikes
    return {
      idle: new THREE.AnimationClip('water_idle', 2.0, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 1.0, 2.0], [0, 0.96, 0, 0, 1.0, 0, 0, 0.96, 0]),
        makeQuatTrack('torso', [0, 1.0, 2.0], [
          [0.03, 0.18, 0.04],
          [0.06, 0.1, -0.04],
          [0.03, 0.18, 0.04],
        ]),
        makeQuatTrack('leftShoulder', [0, 1.0, 2.0], [
          [-0.52, 0.28, 0.48],
          [-0.68, 0.18, 0.36],
          [-0.52, 0.28, 0.48],
        ]),
        makeQuatTrack('leftElbow', [0, 1.0, 2.0], [
          [-0.65, 0, 0],
          [-0.45, 0, 0],
          [-0.65, 0, 0],
        ]),
        makeQuatTrack('rightShoulder', [0, 1.0, 2.0], [
          [-0.25, -0.22, -0.45],
          [-0.42, -0.1, -0.58],
          [-0.25, -0.22, -0.45],
        ]),
        makeQuatTrack('rightElbow', [0, 1.0, 2.0], [
          [-0.78, 0, 0],
          [-0.52, 0, 0],
          [-0.78, 0, 0],
        ]),
        makeQuatTrack('leftHip', [0, 2.0], [
          [-0.12, 0, 0.06],
          [-0.12, 0, 0.06],
        ]),
        makeQuatTrack('rightHip', [0, 2.0], [
          [0.12, 0, -0.06],
          [0.12, 0, -0.06],
        ]),
        makeQuatTrack('leftKnee', [0, 2.0], [
          [0.18, 0, 0],
          [0.18, 0, 0],
        ]),
        makeQuatTrack('rightKnee', [0, 2.0], [
          [0.16, 0, 0],
          [0.16, 0, 0],
        ]),
      ]),
      light_attack: new THREE.AnimationClip('water_light', 0.36, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.18, 0.36], [0, 0.95, 0, 0, 0.93, 0.1, 0, 0.96, 0]),
        makeQuatTrack('torso', [0, 0.1, 0.22, 0.36], [
          [0.05, -0.4, -0.08],
          [0.12, 0.65, 0.1],
          [0.1, 0.55, 0.08],
          [0.03, 0.18, 0.04],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.1, 0.22, 0.36], [
          [-0.3, 0.4, -0.95],
          [-1.25, -0.65, -0.4],
          [-1.0, -0.9, -0.25],
          [-0.25, -0.22, -0.45],
        ]),
        makeQuatTrack('rightElbow', [0, 0.18, 0.36], [
          [-0.5, 0, 0],
          [-0.18, 0, 0],
          [-0.78, 0, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.18, 0.36], [
          [-0.52, 0.28, 0.48],
          [0.32, 0.15, 0.55],
          [-0.52, 0.28, 0.48],
        ]),
      ]),
      heavy_attack: new THREE.AnimationClip('water_heavy', 0.52, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.2, 0.34, 0.52], [0, 0.96, 0, 0, 1.02, 0, 0, 0.88, 0.14, 0, 0.96, 0]),
        makeQuatTrack('torso', [0, 0.16, 0.32, 0.52], [
          [0, -0.75, -0.1],
          [0.14, 0.85, 0.12],
          [0.2, 0.92, 0.1],
          [0.03, 0.18, 0.04],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.16, 0.32, 0.52], [
          [-0.85, 0.6, 0.75],
          [-1.35, -0.45, 0.35],
          [-1.15, -0.55, 0.2],
          [-0.52, 0.28, 0.48],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.16, 0.32, 0.52], [
          [-0.85, -0.6, -0.75],
          [-1.35, 0.45, -0.35],
          [-1.15, 0.55, -0.2],
          [-0.25, -0.22, -0.45],
        ]),
        makeQuatTrack('leftElbow', [0, 0.24, 0.52], [
          [-0.35, 0, 0],
          [-0.18, 0, 0],
          [-0.65, 0, 0],
        ]),
        makeQuatTrack('rightElbow', [0, 0.24, 0.52], [
          [-0.35, 0, 0],
          [-0.18, 0, 0],
          [-0.78, 0, 0],
        ]),
      ]),
      cast: new THREE.AnimationClip('water_cast', 0.42, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.2, 0.42], [0, 0.95, 0, 0, 0.91, 0.08, 0, 0.96, 0]),
        makeQuatTrack('torso', [0, 0.14, 0.28, 0.42], [
          [-0.08, -0.35, 0],
          [0.18, 0.35, 0],
          [0.16, 0.22, 0],
          [0.03, 0.18, 0.04],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.14, 0.28, 0.42], [
          [-0.2, 0.45, 0.95],
          [-1.4, 0.4, 0.25],
          [-1.25, 0.15, 0.18],
          [-0.52, 0.28, 0.48],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.14, 0.28, 0.42], [
          [-0.2, -0.45, -0.95],
          [-1.4, -0.4, -0.25],
          [-1.25, -0.15, -0.18],
          [-0.25, -0.22, -0.45],
        ]),
        makeQuatTrack('leftElbow', [0, 0.22, 0.42], [
          [-0.4, 0, 0],
          [-0.12, 0, 0],
          [-0.65, 0, 0],
        ]),
        makeQuatTrack('rightElbow', [0, 0.22, 0.42], [
          [-0.4, 0, 0],
          [-0.12, 0, 0],
          [-0.78, 0, 0],
        ]),
      ]),
    };
  }

  if (element === 'earth') {
    // EARTH: Wide grounded monolith stance, crushing haymakers, seismic earth-raising heave
    return {
      idle: new THREE.AnimationClip('earth_idle', 1.8, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.9, 1.8], [0, 0.89, 0, 0, 0.92, 0, 0, 0.89, 0]),
        makeQuatTrack('torso', [0, 0.9, 1.8], [
          [0.1, 0, 0],
          [0.13, 0, 0],
          [0.1, 0, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.9, 1.8], [
          [-0.32, 0.12, 0.36],
          [-0.36, 0.12, 0.4],
          [-0.32, 0.12, 0.36],
        ]),
        makeQuatTrack('leftElbow', [0, 1.8], [
          [-1.08, 0, 0],
          [-1.08, 0, 0],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.9, 1.8], [
          [-0.32, -0.12, -0.36],
          [-0.36, -0.12, -0.4],
          [-0.32, -0.12, -0.36],
        ]),
        makeQuatTrack('rightElbow', [0, 1.8], [
          [-1.08, 0, 0],
          [-1.08, 0, 0],
        ]),
        makeQuatTrack('leftHip', [0, 1.8], [
          [-0.24, 0, 0.18],
          [-0.24, 0, 0.18],
        ]),
        makeQuatTrack('rightHip', [0, 1.8], [
          [-0.18, 0, -0.18],
          [-0.18, 0, -0.18],
        ]),
        makeQuatTrack('leftKnee', [0, 1.8], [
          [0.42, 0, 0],
          [0.42, 0, 0],
        ]),
        makeQuatTrack('rightKnee', [0, 1.8], [
          [0.42, 0, 0],
          [0.42, 0, 0],
        ]),
      ]),
      light_attack: new THREE.AnimationClip('earth_light', 0.38, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.18, 0.38], [0, 0.88, 0, 0, 0.85, 0.1, 0, 0.89, 0]),
        makeQuatTrack('torso', [0, 0.1, 0.22, 0.38], [
          [0.12, -0.52, -0.06],
          [0.24, 0.58, 0.08],
          [0.22, 0.52, 0.06],
          [0.1, 0, 0],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.1, 0.22, 0.38], [
          [0.45, 0, -0.65],
          [-1.48, -0.45, -0.35],
          [-1.35, -0.35, -0.3],
          [-0.32, -0.12, -0.36],
        ]),
        makeQuatTrack('rightElbow', [0, 0.18, 0.38], [
          [-0.95, 0, 0],
          [-0.35, 0, 0],
          [-1.08, 0, 0],
        ]),
      ]),
      heavy_attack: new THREE.AnimationClip('earth_heavy', 0.54, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.18, 0.34, 0.54], [0, 0.89, 0, 0, 0.98, -0.05, 0, 0.72, 0.14, 0, 0.89, 0]),
        makeQuatTrack('torso', [0, 0.18, 0.34, 0.54], [
          [-0.18, 0, 0],
          [-0.28, 0, 0],
          [0.62, 0, 0],
          [0.1, 0, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.18, 0.34, 0.54], [
          [-0.4, 0, 0.4],
          [-2.5, 0.1, 0.25],
          [-0.3, 0.1, 0.2],
          [-0.32, 0.12, 0.36],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.18, 0.34, 0.54], [
          [-0.4, 0, -0.4],
          [-2.5, -0.1, -0.25],
          [-0.3, -0.1, -0.2],
          [-0.32, -0.12, -0.36],
        ]),
        makeQuatTrack('leftElbow', [0, 0.18, 0.34, 0.54], [
          [-1.0, 0, 0],
          [-0.55, 0, 0],
          [-0.2, 0, 0],
          [-1.08, 0, 0],
        ]),
        makeQuatTrack('rightElbow', [0, 0.18, 0.34, 0.54], [
          [-1.0, 0, 0],
          [-0.55, 0, 0],
          [-0.2, 0, 0],
          [-1.08, 0, 0],
        ]),
      ]),
      cast: new THREE.AnimationClip('earth_cast', 0.42, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.16, 0.3, 0.42], [0, 0.78, 0, 0, 0.95, 0.05, 0, 0.92, 0.05, 0, 0.89, 0]),
        makeQuatTrack('torso', [0, 0.16, 0.3, 0.42], [
          [0.38, 0, 0],
          [-0.18, 0, 0],
          [-0.1, 0, 0],
          [0.1, 0, 0],
        ]),
        makeQuatTrack('leftShoulder', [0, 0.16, 0.3, 0.42], [
          [-0.55, 0.1, 0.35],
          [-2.15, 0.2, 0.3],
          [-1.95, 0.15, 0.25],
          [-0.32, 0.12, 0.36],
        ]),
        makeQuatTrack('rightShoulder', [0, 0.16, 0.3, 0.42], [
          [-0.55, -0.1, -0.35],
          [-2.15, -0.2, -0.3],
          [-1.95, -0.15, -0.25],
          [-0.32, -0.12, -0.36],
        ]),
      ]),
    };
  }

  // AIR: Agile upright tempo stance, snapping strikes, spinning cyclone cleave & tempest cast
  return {
    idle: new THREE.AnimationClip('air_idle', 1.25, [
      new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.62, 1.25], [0, 0.98, 0, 0, 1.03, 0, 0, 0.98, 0]),
      makeQuatTrack('torso', [0, 0.62, 1.25], [
        [0.06, -0.28, 0],
        [0.09, -0.22, 0],
        [0.06, -0.28, 0],
      ]),
      makeQuatTrack('leftShoulder', [0, 0.62, 1.25], [
        [-0.72, 0.35, 0.22],
        [-0.82, 0.32, 0.26],
        [-0.72, 0.35, 0.22],
      ]),
      makeQuatTrack('leftElbow', [0, 1.25], [
        [-1.18, 0, 0],
        [-1.18, 0, 0],
      ]),
      makeQuatTrack('rightShoulder', [0, 0.62, 1.25], [
        [-0.35, -0.25, -0.38],
        [-0.44, -0.22, -0.44],
        [-0.35, -0.25, -0.38],
      ]),
      makeQuatTrack('rightElbow', [0, 1.25], [
        [-0.95, 0, 0],
        [-0.95, 0, 0],
      ]),
      makeQuatTrack('leftHip', [0, 1.25], [
        [-0.1, 0, 0.05],
        [-0.1, 0, 0.05],
      ]),
      makeQuatTrack('rightHip', [0, 1.25], [
        [0.14, 0, -0.05],
        [0.14, 0, -0.05],
      ]),
      makeQuatTrack('leftKnee', [0, 1.25], [
        [0.14, 0, 0],
        [0.14, 0, 0],
      ]),
      makeQuatTrack('rightKnee', [0, 1.25], [
        [0.18, 0, 0],
        [0.18, 0, 0],
      ]),
    ]),
    light_attack: new THREE.AnimationClip('air_light', 0.3, [
      new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.14, 0.3], [0, 0.98, 0, 0, 1.0, 0.12, 0, 0.98, 0]),
      makeQuatTrack('torso', [0, 0.08, 0.16, 0.3], [
        [0.06, -0.5, 0],
        [0.16, 0.72, 0],
        [0.12, 0.55, 0],
        [0.06, -0.28, 0],
      ]),
      makeQuatTrack('rightShoulder', [0, 0.08, 0.16, 0.3], [
        [0.2, 0, -0.4],
        [-1.62, -0.15, -0.15],
        [-1.4, -0.1, -0.2],
        [-0.35, -0.25, -0.38],
      ]),
      makeQuatTrack('rightElbow', [0, 0.12, 0.3], [
        [-1.1, 0, 0],
        [-0.05, 0, 0],
        [-0.95, 0, 0],
      ]),
    ]),
    heavy_attack: new THREE.AnimationClip('air_heavy', 0.48, [
      new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.16, 0.3, 0.48], [0, 0.98, 0, 0, 1.12, 0.06, 0, 0.96, 0.16, 0, 0.98, 0]),
      makeQuatTrack('pelvis', [0, 0.16, 0.32, 0.48], [
        [0, 0, 0],
        [0, Math.PI, 0],
        [0, Math.PI * 2, 0],
        [0, 0, 0],
      ]),
      makeQuatTrack('torso', [0, 0.24, 0.48], [
        [0.12, 0.25, 0],
        [0.24, 0.45, 0],
        [0.06, -0.28, 0],
      ]),
      makeQuatTrack('rightShoulder', [0, 0.2, 0.48], [
        [-1.3, 0, -0.9],
        [-1.55, -0.35, -0.25],
        [-0.35, -0.25, -0.38],
      ]),
      makeQuatTrack('leftShoulder', [0, 0.2, 0.48], [
        [-0.9, 0, 0.9],
        [-1.1, 0.3, 0.4],
        [-0.72, 0.35, 0.22],
      ]),
    ]),
    cast: new THREE.AnimationClip('air_cast', 0.36, [
      new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.14, 0.36], [0, 0.98, 0, 0, 1.08, 0.08, 0, 0.98, 0]),
      makeQuatTrack('torso', [0, 0.12, 0.24, 0.36], [
        [0.05, -0.65, 0],
        [0.16, 0.55, 0],
        [0.12, 0.25, 0],
        [0.06, -0.28, 0],
      ]),
      makeQuatTrack('leftShoulder', [0, 0.12, 0.24, 0.36], [
        [-0.9, 0.2, 0.85],
        [-1.5, 0.2, 0.15],
        [-1.3, 0.2, 0.25],
        [-0.72, 0.35, 0.22],
      ]),
      makeQuatTrack('rightShoulder', [0, 0.12, 0.24, 0.36], [
        [-0.9, -0.2, -0.85],
        [-1.5, -0.2, -0.15],
        [-1.3, -0.2, -0.25],
        [-0.35, -0.25, -0.38],
      ]),
    ]),
  };
}

function buildSharedClipBundle(): SharedClipBundle {
  // 1. WALK
  const walk = new THREE.AnimationClip('walk', 0.8, [
    new THREE.VectorKeyframeTrack(
      'pelvis.position',
      [0, 0.2, 0.4, 0.6, 0.8],
      [0, 0.95, 0, 0, 0.99, 0, 0, 0.95, 0, 0, 0.99, 0, 0, 0.95, 0],
    ),
    makeQuatTrack('torso', [0, 0.4, 0.8], [
      [0.08, 0.06, 0],
      [0.08, -0.06, 0],
      [0.08, 0.06, 0],
    ]),
    makeQuatTrack('leftHip', [0, 0.2, 0.4, 0.6, 0.8], [
      [-0.45, 0, 0],
      [0, 0, 0],
      [0.42, 0, 0],
      [0, 0, 0],
      [-0.45, 0, 0],
    ]),
    makeQuatTrack('rightHip', [0, 0.2, 0.4, 0.6, 0.8], [
      [0.42, 0, 0],
      [0, 0, 0],
      [-0.45, 0, 0],
      [0, 0, 0],
      [0.42, 0, 0],
    ]),
    makeQuatTrack('leftKnee', [0, 0.2, 0.4, 0.6, 0.8], [
      [0.15, 0, 0],
      [0.55, 0, 0],
      [0.2, 0, 0],
      [0.05, 0, 0],
      [0.15, 0, 0],
    ]),
    makeQuatTrack('rightKnee', [0, 0.2, 0.4, 0.6, 0.8], [
      [0.2, 0, 0],
      [0.05, 0, 0],
      [0.15, 0, 0],
      [0.55, 0, 0],
      [0.2, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.4, 0.8], [
      [0.35, 0, 0.14],
      [-0.42, 0, 0.14],
      [0.35, 0, 0.14],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.4, 0.8], [
      [-0.42, 0, -0.14],
      [0.35, 0, -0.14],
      [-0.42, 0, -0.14],
    ]),
    makeQuatTrack('leftElbow', [0, 0.8], [
      [-0.55, 0, 0],
      [-0.55, 0, 0],
    ]),
    makeQuatTrack('rightElbow', [0, 0.8], [
      [-0.55, 0, 0],
      [-0.55, 0, 0],
    ]),
  ]);

  // 2. RUN
  const run = new THREE.AnimationClip('run', 0.56, [
    new THREE.VectorKeyframeTrack(
      'pelvis.position',
      [0, 0.14, 0.28, 0.42, 0.56],
      [0, 0.92, 0, 0, 1.02, 0, 0, 0.92, 0, 0, 1.02, 0, 0, 0.92, 0],
    ),
    makeQuatTrack('torso', [0, 0.28, 0.56], [
      [0.26, 0.1, 0],
      [0.26, -0.1, 0],
      [0.26, 0.1, 0],
    ]),
    makeQuatTrack('leftHip', [0, 0.14, 0.28, 0.42, 0.56], [
      [-0.78, 0, 0],
      [0, 0, 0],
      [0.72, 0, 0],
      [0, 0, 0],
      [-0.78, 0, 0],
    ]),
    makeQuatTrack('rightHip', [0, 0.14, 0.28, 0.42, 0.56], [
      [0.72, 0, 0],
      [0, 0, 0],
      [-0.78, 0, 0],
      [0, 0, 0],
      [0.72, 0, 0],
    ]),
    makeQuatTrack('leftKnee', [0, 0.14, 0.28, 0.42, 0.56], [
      [0.25, 0, 0],
      [0.95, 0, 0],
      [0.3, 0, 0],
      [0.12, 0, 0],
      [0.25, 0, 0],
    ]),
    makeQuatTrack('rightKnee', [0, 0.14, 0.28, 0.42, 0.56], [
      [0.3, 0, 0],
      [0.12, 0, 0],
      [0.25, 0, 0],
      [0.95, 0, 0],
      [0.3, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.28, 0.56], [
      [0.68, 0, 0.15],
      [-0.82, 0, 0.15],
      [0.68, 0, 0.15],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.28, 0.56], [
      [-0.82, 0, -0.15],
      [0.68, 0, -0.15],
      [-0.82, 0, -0.15],
    ]),
    makeQuatTrack('leftElbow', [0, 0.56], [
      [-1.05, 0, 0],
      [-1.05, 0, 0],
    ]),
    makeQuatTrack('rightElbow', [0, 0.56], [
      [-1.05, 0, 0],
      [-1.05, 0, 0],
    ]),
  ]);

  // 3. SPRINT (Low forward lean, powerful full stride)
  const sprint = new THREE.AnimationClip('sprint', 0.42, [
    new THREE.VectorKeyframeTrack(
      'pelvis.position',
      [0, 0.105, 0.21, 0.315, 0.42],
      [0, 0.88, 0, 0, 1.0, 0, 0, 0.88, 0, 0, 1.0, 0, 0, 0.88, 0],
    ),
    makeQuatTrack('torso', [0, 0.21, 0.42], [
      [0.44, 0.12, 0],
      [0.44, -0.12, 0],
      [0.44, 0.12, 0],
    ]),
    makeQuatTrack('head', [0, 0.42], [
      [-0.3, 0, 0],
      [-0.3, 0, 0],
    ]),
    makeQuatTrack('leftHip', [0, 0.105, 0.21, 0.315, 0.42], [
      [-0.95, 0, 0],
      [0, 0, 0],
      [0.88, 0, 0],
      [0, 0, 0],
      [-0.95, 0, 0],
    ]),
    makeQuatTrack('rightHip', [0, 0.105, 0.21, 0.315, 0.42], [
      [0.88, 0, 0],
      [0, 0, 0],
      [-0.95, 0, 0],
      [0, 0, 0],
      [0.88, 0, 0],
    ]),
    makeQuatTrack('leftKnee', [0, 0.105, 0.21, 0.315, 0.42], [
      [0.2, 0, 0],
      [1.15, 0, 0],
      [0.3, 0, 0],
      [0.12, 0, 0],
      [0.2, 0, 0],
    ]),
    makeQuatTrack('rightKnee', [0, 0.105, 0.21, 0.315, 0.42], [
      [0.3, 0, 0],
      [0.12, 0, 0],
      [0.2, 0, 0],
      [1.15, 0, 0],
      [0.3, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.21, 0.42], [
      [0.95, 0, 0.16],
      [-1.05, 0, 0.16],
      [0.95, 0, 0.16],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.21, 0.42], [
      [-1.05, 0, -0.16],
      [0.95, 0, -0.16],
      [-1.05, 0, -0.16],
    ]),
    makeQuatTrack('leftElbow', [0, 0.42], [
      [-1.25, 0, 0],
      [-1.25, 0, 0],
    ]),
    makeQuatTrack('rightElbow', [0, 0.42], [
      [-1.25, 0, 0],
      [-1.25, 0, 0],
    ]),
  ]);

  // 4. JUMP (Ascending knee tuck)
  const jump = new THREE.AnimationClip('jump', 0.45, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.45], [0, 0.98, 0, 0, 0.98, 0]),
    makeQuatTrack('torso', [0, 0.45], [
      [0.15, 0, 0],
      [0.12, 0, 0],
    ]),
    makeQuatTrack('leftHip', [0, 0.45], [
      [-0.65, 0, 0.1],
      [-0.55, 0, 0.1],
    ]),
    makeQuatTrack('rightHip', [0, 0.45], [
      [-0.25, 0, -0.1],
      [-0.2, 0, -0.1],
    ]),
    makeQuatTrack('leftKnee', [0, 0.45], [
      [0.95, 0, 0],
      [0.85, 0, 0],
    ]),
    makeQuatTrack('rightKnee', [0, 0.45], [
      [0.45, 0, 0],
      [0.4, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.45], [
      [-1.05, 0, 0.42],
      [-0.95, 0, 0.42],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.45], [
      [-1.05, 0, -0.42],
      [-0.95, 0, -0.42],
    ]),
  ]);

  // 5. FALL (Airborne descent balance)
  const fall = new THREE.AnimationClip('fall', 0.5, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.5], [0, 0.96, 0, 0, 0.96, 0]),
    makeQuatTrack('torso', [0, 0.25, 0.5], [
      [0.18, 0.05, 0],
      [0.22, -0.05, 0],
      [0.18, 0.05, 0],
    ]),
    makeQuatTrack('leftHip', [0, 0.5], [
      [-0.35, 0, 0.14],
      [-0.3, 0, 0.14],
    ]),
    makeQuatTrack('rightHip', [0, 0.5], [
      [-0.18, 0, -0.14],
      [-0.22, 0, -0.14],
    ]),
    makeQuatTrack('leftKnee', [0, 0.5], [
      [0.5, 0, 0],
      [0.45, 0, 0],
    ]),
    makeQuatTrack('rightKnee', [0, 0.5], [
      [0.35, 0, 0],
      [0.4, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.25, 0.5], [
      [-0.55, 0, 0.85],
      [-0.65, 0, 0.95],
      [-0.55, 0, 0.85],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.25, 0.5], [
      [-0.55, 0, -0.85],
      [-0.65, 0, -0.95],
      [-0.55, 0, -0.85],
    ]),
    makeQuatTrack('leftElbow', [0, 0.5], [
      [-0.45, 0, 0],
      [-0.45, 0, 0],
    ]),
    makeQuatTrack('rightElbow', [0, 0.5], [
      [-0.45, 0, 0],
      [-0.45, 0, 0],
    ]),
  ]);

  // 6. LAND
  const land = new THREE.AnimationClip('land', 0.28, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.12, 0.28], [0, 0.78, 0, 0, 0.82, 0, 0, 0.96, 0]),
    makeQuatTrack('torso', [0, 0.14, 0.28], [
      [0.34, 0, 0],
      [0.24, 0, 0],
      [0.06, 0, 0],
    ]),
    makeQuatTrack('leftHip', [0, 0.28], [
      [-0.6, 0, 0.08],
      [-0.1, 0, 0.05],
    ]),
    makeQuatTrack('rightHip', [0, 0.28], [
      [-0.6, 0, -0.08],
      [0.1, 0, -0.05],
    ]),
    makeQuatTrack('leftKnee', [0, 0.28], [
      [1.05, 0, 0],
      [0.18, 0, 0],
    ]),
    makeQuatTrack('rightKnee', [0, 0.28], [
      [1.05, 0, 0],
      [0.18, 0, 0],
    ]),
  ]);

  // 7. BLOCK
  const block = new THREE.AnimationClip('block', 0.4, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.4], [0, 0.88, 0, 0, 0.88, 0]),
    makeQuatTrack('torso', [0, 0.4], [
      [0.16, -0.2, 0],
      [0.16, -0.2, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.4], [
      [-1.12, 0.58, 0.15],
      [-1.12, 0.58, 0.15],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.4], [
      [-1.12, -0.58, -0.15],
      [-1.12, -0.58, -0.15],
    ]),
    makeQuatTrack('leftElbow', [0, 0.4], [
      [-1.38, 0, 0],
      [-1.38, 0, 0],
    ]),
    makeQuatTrack('rightElbow', [0, 0.4], [
      [-1.38, 0, 0],
      [-1.38, 0, 0],
    ]),
  ]);

  // 8. DODGE
  const dodge = new THREE.AnimationClip('dodge', 0.34, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.17, 0.34], [0, 0.82, 0, 0, 0.78, 0, 0, 0.94, 0]),
    makeQuatTrack('torso', [0, 0.17, 0.34], [
      [0.52, 0, 0],
      [0.56, 0, 0],
      [0.1, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.34], [
      [0.75, 0, 0.35],
      [-0.35, 0, 0.18],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.34], [
      [0.75, 0, -0.35],
      [-0.28, 0, -0.18],
    ]),
  ]);

  // 9. HIT (Light flinch)
  const hit = new THREE.AnimationClip('hit', 0.3, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.1, 0.3], [0, 0.92, 0, 0, 0.88, -0.08, 0, 0.96, 0]),
    makeQuatTrack('torso', [0, 0.1, 0.3], [
      [-0.1, 0, 0],
      [-0.38, 0.18, -0.1],
      [0.05, 0, 0],
    ]),
    makeQuatTrack('head', [0, 0.1, 0.3], [
      [0, 0, 0],
      [-0.34, 0, 0],
      [0, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.1, 0.3], [
      [-0.35, 0, 0.2],
      [-0.75, 0, 0.65],
      [-0.35, 0, 0.18],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.1, 0.3], [
      [-0.28, 0, -0.2],
      [-0.75, 0, -0.65],
      [-0.28, 0, -0.18],
    ]),
  ]);

  // 10. KNOCKBACK (Heavy backward stagger + brace step)
  const knockback = new THREE.AnimationClip('knockback', 0.42, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.14, 0.3, 0.42], [0, 0.9, -0.05, 0, 0.78, -0.24, 0, 0.86, -0.12, 0, 0.95, 0]),
    makeQuatTrack('torso', [0, 0.14, 0.3, 0.42], [
      [-0.25, 0, 0],
      [-0.62, 0.22, -0.14],
      [-0.35, 0.1, 0],
      [0.06, 0, 0],
    ]),
    makeQuatTrack('head', [0, 0.14, 0.42], [
      [-0.2, 0, 0],
      [-0.45, 0, 0],
      [0, 0, 0],
    ]),
    makeQuatTrack('leftHip', [0, 0.16, 0.42], [
      [-0.3, 0, 0.1],
      [-0.65, 0, 0.15],
      [-0.1, 0, 0.06],
    ]),
    makeQuatTrack('rightHip', [0, 0.16, 0.42], [
      [0.35, 0, -0.1],
      [0.55, 0, -0.15],
      [0.1, 0, -0.06],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.16, 0.42], [
      [-0.4, 0, 0.4],
      [-1.05, 0, 0.95],
      [-0.35, 0, 0.2],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.16, 0.42], [
      [-0.4, 0, -0.4],
      [-1.05, 0, -0.95],
      [-0.3, 0, -0.2],
    ]),
  ]);

  // 11. VICTORY (Triumphant raised elemental fist salute)
  const victory = new THREE.AnimationClip('victory', 1.5, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.35, 1.5], [0, 0.96, 0, 0, 1.0, 0, 0, 1.0, 0]),
    makeQuatTrack('torso', [0, 0.4, 1.5], [
      [0.05, 0, 0],
      [-0.14, 0.18, 0],
      [-0.1, 0.15, 0],
    ]),
    makeQuatTrack('head', [0, 0.4, 1.5], [
      [0, 0, 0],
      [-0.16, 0, 0],
      [-0.12, 0, 0],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.35, 0.8, 1.5], [
      [-0.4, 0, -0.2],
      [-2.75, 0.1, -0.22],
      [-2.62, 0.1, -0.24],
      [-2.68, 0.1, -0.22],
    ]),
    makeQuatTrack('rightElbow', [0, 0.35, 1.5], [
      [-0.9, 0, 0],
      [-0.22, 0, 0],
      [-0.25, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.4, 1.5], [
      [-0.3, 0, 0.2],
      [0.25, 0, 0.35],
      [0.25, 0, 0.35],
    ]),
  ]);

  // 12. KO COLLAPSE (Defeat)
  const ko = new THREE.AnimationClip('ko', 0.72, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.32, 0.72], [0, 0.92, 0, 0, 0.44, -0.16, 0, 0.18, -0.28]),
    makeQuatTrack('pelvis', [0, 0.32, 0.72], [
      [0, 0, 0],
      [-0.72, 0, 0.15],
      [-1.48, 0, 0.22],
    ]),
    makeQuatTrack('torso', [0, 0.72], [
      [0, 0, 0],
      [-0.25, 0, 0],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.72], [
      [-0.3, 0, 0.2],
      [-0.2, 0, 0.85],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.72], [
      [-0.3, 0, -0.2],
      [-0.2, 0, -0.85],
    ]),
  ]);

  // 13. STUNNED (Dazed guard-broken stagger sway)
  const stunned = new THREE.AnimationClip('stunned', 0.65, [
    new THREE.VectorKeyframeTrack('pelvis.position', [0, 0.32, 0.65], [0, 0.86, 0, 0, 0.83, -0.04, 0, 0.86, 0]),
    makeQuatTrack('torso', [0, 0.16, 0.48, 0.65], [
      [0.24, -0.18, 0.14],
      [0.28, 0.18, -0.14],
      [0.22, -0.14, 0.1],
      [0.24, -0.18, 0.14],
    ]),
    makeQuatTrack('head', [0, 0.18, 0.46, 0.65], [
      [0.22, -0.25, 0.18],
      [0.26, 0.25, -0.18],
      [0.2, -0.2, 0.14],
      [0.22, -0.25, 0.18],
    ]),
    makeQuatTrack('leftShoulder', [0, 0.65], [
      [-0.15, 0, 0.55],
      [-0.15, 0, 0.55],
    ]),
    makeQuatTrack('rightShoulder', [0, 0.65], [
      [-0.15, 0, -0.55],
      [-0.15, 0, -0.55],
    ]),
  ]);

  return {
    base: { walk, run, sprint, jump, fall, land, block, dodge, hit, stunned, knockback, victory, ko },
    elemental: {
      fire: buildElementalVariantClips('fire'),
      water: buildElementalVariantClips('water'),
      earth: buildElementalVariantClips('earth'),
      air: buildElementalVariantClips('air'),
    },
  };
}

let sharedBundle: SharedClipBundle | null = null;

const ELEMENTAL_STATES: ElementalVariantKey[] = ['idle', 'light_attack', 'heavy_attack', 'cast'];

export class FighterAnimator {
  readonly mixer: THREE.AnimationMixer;
  private actions: Record<FighterActionState, THREE.AnimationAction>;
  private elementalActions: Record<ElementId, Record<ElementalVariantKey, THREE.AnimationAction>>;
  private currentState: FighterActionState = 'idle';
  private currentElement: ElementId;
  private flashTimer = 0;
  private scaleX = 1;
  private scaleY = 1;
  private targetScaleX = 1;
  private targetScaleY = 1;
  private fistCurl = 0.65;

  constructor(private rig: FighterRig, element: ElementId = 'fire') {
    if (!sharedBundle) {
      sharedBundle = buildSharedClipBundle();
    }
    this.currentElement = element;
    this.mixer = new THREE.AnimationMixer(this.rig.bodyPivot);

    const actionsMap = {} as Record<FighterActionState, THREE.AnimationAction>;
    for (const [state, clip] of Object.entries(sharedBundle.base) as Array<
      [Exclude<FighterActionState, ElementalVariantKey>, THREE.AnimationClip]
    >) {
      const act = this.mixer.clipAction(clip);
      if (
        state === 'ko' ||
        state === 'victory' ||
        state === 'hit' ||
        state === 'knockback' ||
        state === 'land' ||
        state === 'dodge'
      ) {
        act.loop = THREE.LoopOnce;
        act.clampWhenFinished = state === 'ko' || state === 'victory';
      } else {
        act.loop = THREE.LoopRepeat;
      }
      actionsMap[state] = act;
    }

    const elemMap = {} as Record<ElementId, Record<ElementalVariantKey, THREE.AnimationAction>>;
    (['fire', 'water', 'earth', 'air'] as ElementId[]).forEach((el) => {
      const variants = {} as Record<ElementalVariantKey, THREE.AnimationAction>;
      for (const k of ELEMENTAL_STATES) {
        const act = this.mixer.clipAction(sharedBundle!.elemental[el][k]);
        act.loop = k === 'idle' ? THREE.LoopRepeat : THREE.LoopOnce;
        variants[k] = act;
      }
      elemMap[el] = variants;
    });
    this.elementalActions = elemMap;

    for (const k of ELEMENTAL_STATES) {
      actionsMap[k] = this.elementalActions[element][k];
    }

    this.actions = actionsMap;
    this.actions.idle.play();
  }

  setElement(element: ElementId): void {
    if (element === this.currentElement) return;
    const prevAction = this.actions[this.currentState];
    this.currentElement = element;
    for (const k of ELEMENTAL_STATES) {
      this.actions[k] = this.elementalActions[element][k];
    }
    if ((ELEMENTAL_STATES as string[]).includes(this.currentState)) {
      const nextAction = this.actions[this.currentState];
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.setEffectiveWeight(1);
      nextAction.play();
      prevAction.crossFadeTo(nextAction, 0.18, false);
    }
  }

  triggerHitFlash(): void {
    this.flashTimer = 0.085;
    this.rig.setHitFlash(true);
  }

  triggerJumpSquash(): void {
    this.scaleX = 0.86;
    this.scaleY = 1.18;
  }

  triggerLandSquash(): void {
    this.scaleX = 1.22;
    this.scaleY = 0.78;
  }

  setState(nextState: FighterActionState, speedRatio = 1, forceRetrigger = false): void {
    if (nextState !== this.currentState || forceRetrigger) {
      const prev = this.actions[this.currentState];
      const next = this.actions[nextState];
      const fadeTime =
        nextState === 'hit' ||
        nextState === 'stunned' ||
        nextState === 'knockback' ||
        nextState === 'light_attack' ||
        nextState === 'heavy_attack' ||
        nextState === 'dodge'
          ? 0.07
          : 0.14;

      next.reset();
      next.enabled = true;
      next.setEffectiveTimeScale(
        nextState === 'walk' || nextState === 'run' || nextState === 'sprint'
          ? Math.max(0.75, speedRatio)
          : 1,
      );
      next.setEffectiveWeight(1);
      next.play();
      if (prev !== next) {
        prev.crossFadeTo(next, fadeTime, false);
      }
      this.currentState = nextState;
    } else if (nextState === 'walk' || nextState === 'run' || nextState === 'sprint') {
      this.actions[nextState].setEffectiveTimeScale(Math.max(0.75, speedRatio));
    }
  }

  update(dt: number, elapsed: number, moveSpeed: number, shieldVisible: boolean, verticalVel = 0): void {
    this.mixer.update(dt);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.rig.setHitFlash(false);
      }
    }

    // Squash & stretch exponential damping back to 1
    this.scaleX = damp(this.scaleX, this.targetScaleX, 16, dt);
    this.scaleY = damp(this.scaleY, this.targetScaleY, 16, dt);
    this.rig.bodyPivot.scale.set(this.scaleX, this.scaleY, this.scaleX);

    // Dynamic hand finger curl: open hands during elemental casting/falling, clenched fists in melee
    let targetCurl = 0.68;
    if (this.currentState === 'cast' || this.currentState === 'fall' || this.currentState === 'jump') {
      targetCurl = 0.12;
    } else if (
      this.currentState === 'light_attack' ||
      this.currentState === 'heavy_attack' ||
      this.currentState === 'block' ||
      this.currentState === 'victory'
    ) {
      targetCurl = 0.96;
    }
    this.fistCurl = damp(this.fistCurl, targetCurl, 18, dt);
    this.rig.setFistCurl(this.fistCurl);

    // Two-segment War-Cape, flowing scarf tails, back hair & tassets secondary motion driven by velocity, gravity & wind
    const windWave = Math.sin(elapsed * 4.4) * 0.065;
    const secondaryWave = Math.sin(elapsed * 6.2 - 0.9) * 0.09;
    const dashSurge = this.currentState === 'dodge' ? 0.52 : this.currentState === 'sprint' ? 0.22 : 0;
    const speedLift = Math.min(0.68, moveSpeed * 0.058) + dashSurge;
    const fallLift = verticalVel < -1 ? Math.min(0.45, -verticalVel * 0.04) : 0;

    this.rig.capeTop.rotation.x = 0.12 + speedLift + fallLift + windWave;
    this.rig.capeMid.rotation.x = 0.08 + speedLift * 0.45 + secondaryWave;

    // Prominent dual crimson scarf tails flutter independently in wind and trail behind dashes
    this.rig.scarfTailL.rotation.x = 0.24 + speedLift * 0.85 + fallLift + Math.sin(elapsed * 5.6) * 0.14;
    this.rig.scarfTailL.rotation.z = -0.14 + Math.cos(elapsed * 3.8) * 0.08;
    this.rig.scarfTailR.rotation.x = 0.28 + speedLift * 0.78 + fallLift + Math.sin(elapsed * 6.3 + 1.1) * 0.16;
    this.rig.scarfTailR.rotation.z = 0.18 + Math.sin(elapsed * 4.1 + 0.6) * 0.09;

    // Water & Air long flowing hair responds softly to wind and rapid movement
    this.rig.hairBack.rotation.x = 0.08 + speedLift * 0.62 + fallLift * 0.7 + Math.sin(elapsed * 4.2 + 0.4) * 0.07;
    this.rig.hairBack.rotation.z = Math.sin(elapsed * 2.9) * 0.045;

    this.rig.tassetFront.rotation.x = -0.06 - speedLift * 0.35 + windWave * 0.5;
    this.rig.tassetLeft.rotation.z = 0.04 + speedLift * 0.16 + Math.abs(windWave) * 0.5;
    this.rig.tassetRight.rotation.z = -0.04 - speedLift * 0.16 - Math.abs(windWave) * 0.5;

    // Elemental shield visual
    this.rig.shieldMesh.visible = shieldVisible;
    if (shieldVisible) {
      this.rig.shieldMesh.rotation.y += dt * 1.6;
      this.rig.shieldMesh.rotation.x = Math.sin(elapsed * 2.5) * 0.15;
    }

    // Cosmetic aura ring & orb rotation
    if (this.rig.auraGroup.visible) {
      this.rig.auraGroup.rotation.y += dt * 1.35;
      this.rig.auraGroup.position.y = Math.sin(elapsed * 2.6) * 0.08;
    }
  }
}
