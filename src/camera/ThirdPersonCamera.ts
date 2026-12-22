import * as THREE from 'three';
import { computeCameraCollisionDistance } from '../physics/ArenaBounds';
import { clamp, damp } from '../utils/math';

const _pivot = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _dir = new THREE.Vector3();

export class ThirdPersonCamera {
  yaw = Math.PI; // Facing -Z toward opponent on spawn
  pitch = 0.24;
  private userZoomOffset = 0;
  private currentDistance = 7.4;
  private currentPos = new THREE.Vector3(0, 4.5, 16);
  private currentLookAt = new THREE.Vector3(0, 1.5, 0);
  private trauma = 0;
  private shakeIntensity = 1.0;
  private baseFov = 54;
  private currentFov = 54;
  private orbitPhase = 0;

  constructor(private camera: THREE.PerspectiveCamera) {
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  setShakeIntensity(intensity: number): void {
    this.shakeIntensity = clamp(intensity, 0, 2.0);
  }

  resetBehindPlayer(playerX: number, playerZ: number, opponentX: number, opponentZ: number): void {
    const dx = opponentX - playerX;
    const dz = opponentZ - playerZ;
    this.yaw = Math.atan2(dx, dz);
    this.pitch = 0.22;
    this.userZoomOffset = 0;
    this.currentDistance = 7.6;
    this.trauma = 0;
    this.currentFov = this.baseFov;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    const offsetX = Math.sin(this.yaw) * Math.cos(this.pitch) * this.currentDistance;
    const offsetZ = Math.cos(this.yaw) * Math.cos(this.pitch) * this.currentDistance;
    const offsetY = Math.sin(this.pitch) * this.currentDistance;
    this.currentPos.set(playerX - offsetX, 1.7 + offsetY, playerZ - offsetZ);
    this.currentLookAt.set((playerX * 0.72) + (opponentX * 0.28), 1.45, (playerZ * 0.72) + (opponentZ * 0.28));
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  addTrauma(amount: number): void {
    // Cap trauma smoothly so impacts feel weighty without jarring camera spin
    this.trauma = clamp(this.trauma + Math.min(0.45, amount), 0, 0.75);
  }

  updateTitleOrbit(dt: number): void {
    this.orbitPhase += dt * 0.14;
    const radius = 22.5;
    const cx = Math.cos(this.orbitPhase) * radius;
    const cz = Math.sin(this.orbitPhase) * radius;
    const cy = 6.8 + Math.sin(this.orbitPhase * 1.4) * 1.2;

    this.currentPos.x = damp(this.currentPos.x, cx, 4, dt);
    this.currentPos.y = damp(this.currentPos.y, cy, 4, dt);
    this.currentPos.z = damp(this.currentPos.z, cz, 4, dt);
    this.currentLookAt.set(
      damp(this.currentLookAt.x, 0, 5, dt),
      damp(this.currentLookAt.y, 1.75, 5, dt),
      damp(this.currentLookAt.z, 0, 5, dt),
    );
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  updateIntroSweep(
    dt: number,
    progress01: number,
    playerX: number,
    playerZ: number,
    opponentX: number,
    opponentZ: number,
  ): void {
    const t = clamp(progress01, 0, 1);
    const midX = (playerX + opponentX) * 0.5;
    const midZ = (playerZ + opponentZ) * 0.5;

    // Sweep smoothly from wide opponent reveal -> side clash framing -> behind player
    let desiredX: number;
    let desiredY: number;
    let desiredZ: number;
    let lookX: number;
    let lookY: number;
    let lookZ: number;

    if (t < 0.45) {
      const p = t / 0.45;
      const angle = -Math.PI * 0.25 + p * 0.75;
      desiredX = opponentX + Math.sin(angle) * 6.5;
      desiredY = 2.6 - p * 0.35;
      desiredZ = opponentZ + Math.cos(angle) * 6.5;
      lookX = opponentX;
      lookY = 1.45;
      lookZ = opponentZ;
    } else if (t < 0.75) {
      const p = (t - 0.45) / 0.3;
      desiredX = 11.5 - p * 3.5;
      desiredY = 4.2 - p * 0.8;
      desiredZ = midZ + 4.5 * (1 - p);
      lookX = midX;
      lookY = 1.4;
      lookZ = midZ;
    } else {
      const p = (t - 0.75) / 0.25;
      const dx = opponentX - playerX;
      const dz = opponentZ - playerZ;
      const duelYaw = Math.atan2(dx, dz);
      const backX = playerX - Math.sin(duelYaw) * Math.cos(0.22) * 7.6;
      const backY = 1.7 + Math.sin(0.22) * 7.6;
      const backZ = playerZ - Math.cos(duelYaw) * Math.cos(0.22) * 7.6;
      desiredX = 8.0 * (1 - p) + backX * p;
      desiredY = 3.4 * (1 - p) + backY * p;
      desiredZ = midZ * (1 - p) + backZ * p;
      lookX = midX * (1 - p) + (playerX * 0.72 + opponentX * 0.28) * p;
      lookY = 1.45;
      lookZ = midZ * (1 - p) + (playerZ * 0.72 + opponentZ * 0.28) * p;
    }

    this.currentPos.x = damp(this.currentPos.x, desiredX, 6.5, dt);
    this.currentPos.y = damp(this.currentPos.y, desiredY, 6.5, dt);
    this.currentPos.z = damp(this.currentPos.z, desiredZ, 6.5, dt);
    this.currentLookAt.set(
      damp(this.currentLookAt.x, lookX, 7.5, dt),
      damp(this.currentLookAt.y, lookY, 7.5, dt),
      damp(this.currentLookAt.z, lookZ, 7.5, dt),
    );
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  updateFinisherKO(
    dt: number,
    elapsed: number,
    winnerX: number,
    winnerZ: number,
    loserX: number,
    loserZ: number,
  ): void {
    const focusX = winnerX * 0.65 + loserX * 0.35;
    const focusZ = winnerZ * 0.65 + loserZ * 0.35;
    const angle = elapsed * 0.55 + Math.PI * 0.3;
    const dist = 7.4;
    const desiredX = focusX + Math.sin(angle) * dist;
    const desiredY = 2.85 + Math.sin(elapsed * 0.9) * 0.25;
    const desiredZ = focusZ + Math.cos(angle) * dist;

    this.currentPos.x = damp(this.currentPos.x, desiredX, 4.5, dt);
    this.currentPos.y = damp(this.currentPos.y, desiredY, 4.5, dt);
    this.currentPos.z = damp(this.currentPos.z, desiredZ, 4.5, dt);
    this.currentLookAt.set(
      damp(this.currentLookAt.x, focusX, 6, dt),
      damp(this.currentLookAt.y, 1.38, 6, dt),
      damp(this.currentLookAt.z, focusZ, 6, dt),
    );
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  private computeShowcaseVectors(targetX: number, targetZ: number, facingYaw: number) {
    const fwdX = Math.sin(facingYaw);
    const fwdZ = Math.cos(facingYaw);
    // Camera faces -fwd; screen-right = (-fwd) x up = (+cos(yaw), 0, -sin(yaw))
    const camRightX = Math.cos(facingYaw);
    const camRightZ = -Math.sin(facingYaw);

    // Shift camera & look target slightly to screen-left so fighter stands cleanly on right ~72% X
    const desiredCamX = targetX + fwdX * 3.85 - camRightX * 0.72;
    const desiredCamY = 1.66;
    const desiredCamZ = targetZ + fwdZ * 3.85 - camRightZ * 0.72;

    const lookX = targetX - camRightX * 0.96;
    const lookY = 1.34;
    const lookZ = targetZ - camRightZ * 0.96;

    return { desiredCamX, desiredCamY, desiredCamZ, lookX, lookY, lookZ };
  }

  snapShowcaseFocus(targetX: number, targetZ: number, facingYaw: number): void {
    const v = this.computeShowcaseVectors(targetX, targetZ, facingYaw);
    this.currentPos.set(v.desiredCamX, v.desiredCamY, v.desiredCamZ);
    this.currentLookAt.set(v.lookX, v.lookY, v.lookZ);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  updateShowcaseFocus(dt: number, targetX: number, targetZ: number, facingYaw: number): void {
    const v = this.computeShowcaseVectors(targetX, targetZ, facingYaw);

    this.currentPos.x = damp(this.currentPos.x, v.desiredCamX, 10, dt);
    this.currentPos.y = damp(this.currentPos.y, v.desiredCamY, 10, dt);
    this.currentPos.z = damp(this.currentPos.z, v.desiredCamZ, 10, dt);

    this.currentLookAt.set(
      damp(this.currentLookAt.x, v.lookX, 10, dt),
      damp(this.currentLookAt.y, v.lookY, 10, dt),
      damp(this.currentLookAt.z, v.lookZ, 10, dt),
    );
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  updateGameplay(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    opponentX: number,
    opponentY: number,
    opponentZ: number,
    mouseDeltaX: number,
    mouseDeltaY: number,
    wheelDelta: number,
    sensitivity: number,
    playerSpeed: number,
    isDashing: boolean,
    isCasting = false,
    invertX = false,
    invertY = false,
  ): void {
    // 1. Apply mouse yaw/pitch rotation & scroll wheel zoom
    const sensScale = 0.0024 * sensitivity;
    const dx = invertX ? -mouseDeltaX : mouseDeltaX;
    const dy = invertY ? -mouseDeltaY : mouseDeltaY;
    this.yaw -= dx * sensScale;
    this.pitch = clamp(this.pitch + dy * sensScale, -0.22, 0.92);
    if (wheelDelta !== 0) {
      this.userZoomOffset = clamp(this.userZoomOffset + wheelDelta * 0.0065, -2.0, 3.8);
    }

    // 2. Dynamic camera distance & FOV kick based on combat spacing, sprint, dashes & casts
    const distToOpp = Math.hypot(opponentX - playerX, opponentZ - playerZ);
    const desiredDist = clamp(
      6.6 + distToOpp * 0.075 + this.userZoomOffset + (isDashing ? 1.15 : 0) + (isCasting ? 0.55 : 0),
      4.8,
      11.8,
    );
    this.currentDistance = damp(this.currentDistance, desiredDist, 6.5, dt);

    const targetFov =
      this.baseFov +
      (isDashing ? 6 : Math.min(4.2, playerSpeed * 0.34)) +
      (isCasting ? 2.0 : 0);
    this.currentFov = damp(this.currentFov, targetFov, 8, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // 3. Pivot over center-back shoulder height
    _pivot.set(playerX, playerY + 1.68, playerZ);

    const cosP = Math.cos(this.pitch);
    _dir.set(-Math.sin(this.yaw) * cosP, Math.sin(this.pitch), -Math.cos(this.yaw) * cosP).normalize();

    // 4. Camera collision pull-in against pillars, floor, and arena rim
    const safeDist = computeCameraCollisionDistance(
      _pivot.x,
      _pivot.y,
      _pivot.z,
      _dir.x,
      _dir.y,
      _dir.z,
      this.currentDistance,
    );

    _desiredPos.copy(_pivot).addScaledVector(_dir, safeDist);

    // 5. Keep opponent readable in combat by blending look target gently toward opponent
    const oppWeight = clamp(1 - distToOpp / 38, 0.14, 0.34);
    _lookTarget.set(
      playerX * (1 - oppWeight) + opponentX * oppWeight,
      playerY + 1.45 * (1 - oppWeight) + (opponentY + 1.35) * oppWeight,
      playerZ * (1 - oppWeight) + opponentZ * oppWeight,
    );

    // 6. Smooth exponential damping
    this.currentPos.x = damp(this.currentPos.x, _desiredPos.x, 14, dt);
    this.currentPos.y = damp(this.currentPos.y, _desiredPos.y, 14, dt);
    this.currentPos.z = damp(this.currentPos.z, _desiredPos.z, 14, dt);

    this.currentLookAt.x = damp(this.currentLookAt.x, _lookTarget.x, 16, dt);
    this.currentLookAt.y = damp(this.currentLookAt.y, _lookTarget.y, 16, dt);
    this.currentLookAt.z = damp(this.currentLookAt.z, _lookTarget.z, 16, dt);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);

    // 7. Capped decaying trauma^2 camera shake on heavy impacts
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma * this.shakeIntensity;
      const rx = (Math.random() * 2 - 1) * 0.028 * shake;
      const ry = (Math.random() * 2 - 1) * 0.028 * shake;
      const rz = (Math.random() * 2 - 1) * 0.02 * shake;
      this.camera.rotation.x += rx;
      this.camera.rotation.y += ry;
      this.camera.rotation.z += rz;
      this.trauma = Math.max(0, this.trauma - dt * 2.6);
    }
  }
}
