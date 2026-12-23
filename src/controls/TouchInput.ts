import type { AbilitySlot } from '../core/types.ts';

export class TouchInput {
  private moveX = 0;
  private moveZ = 0;
  private lookDx = 0;
  private lookDy = 0;
  private blockHeld = false;
  private sprintHeld = false;
  private jumpBufferTimer = 0;
  private dodgeBufferTimer = 0;
  private lightAttackBufferTimer = 0;
  private heavyAttackBufferTimer = 0;
  private abilityBufferSlot: AbilitySlot | null = null;
  private abilityBufferTimer = 0;
  private trapBufferTimer = 0;
  private decoyBufferTimer = 0;
  private awakeningBufferTimer = 0;
  private ultimateBufferTimer = 0;

  setMoveVector(x: number, z: number): void {
    const len = Math.hypot(x, z);
    if (len > 1) {
      this.moveX = x / len;
      this.moveZ = z / len;
    } else {
      this.moveX = x;
      this.moveZ = z;
    }
    this.sprintHeld = len >= 0.92;
  }

  addCameraDelta(dx: number, dy: number): void {
    this.lookDx += dx;
    this.lookDy += dy;
  }

  setBlockHeld(held: boolean): void {
    this.blockHeld = held;
  }

  triggerJump(): void {
    this.jumpBufferTimer = 0.16;
  }

  triggerDodge(): void {
    this.dodgeBufferTimer = 0.16;
  }

  triggerLightAttack(): void {
    this.lightAttackBufferTimer = 0.16;
  }

  triggerHeavyAttack(): void {
    this.heavyAttackBufferTimer = 0.16;
  }

  triggerAbility(slot: AbilitySlot): void {
    this.abilityBufferSlot = slot;
    this.abilityBufferTimer = 0.16;
  }

  triggerTrap(): void {
    this.trapBufferTimer = 0.18;
  }

  triggerDecoy(): void {
    this.decoyBufferTimer = 0.18;
  }

  triggerAwakening(): void {
    this.awakeningBufferTimer = 0.2;
  }

  triggerUltimate(): void {
    this.ultimateBufferTimer = 0.2;
  }

  tick(dt: number): void {
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);
    this.lightAttackBufferTimer = Math.max(0, this.lightAttackBufferTimer - dt);
    this.heavyAttackBufferTimer = Math.max(0, this.heavyAttackBufferTimer - dt);
    this.abilityBufferTimer = Math.max(0, this.abilityBufferTimer - dt);
    this.trapBufferTimer = Math.max(0, this.trapBufferTimer - dt);
    this.decoyBufferTimer = Math.max(0, this.decoyBufferTimer - dt);
    this.awakeningBufferTimer = Math.max(0, this.awakeningBufferTimer - dt);
    this.ultimateBufferTimer = Math.max(0, this.ultimateBufferTimer - dt);
    if (this.abilityBufferTimer === 0) {
      this.abilityBufferSlot = null;
    }
  }

  getMovementAxes(): { x: number; z: number } {
    return { x: this.moveX, z: this.moveZ };
  }

  consumeCameraDeltas(): { dx: number; dy: number } {
    const out = { dx: this.lookDx, dy: this.lookDy };
    this.lookDx = 0;
    this.lookDy = 0;
    return out;
  }

  isSprintHeld(): boolean {
    return this.sprintHeld;
  }

  isBlockHeld(): boolean {
    return this.blockHeld;
  }

  isJumpBuffered(): boolean {
    return this.jumpBufferTimer > 0;
  }

  isDodgeBuffered(): boolean {
    return this.dodgeBufferTimer > 0;
  }

  isLightBuffered(): boolean {
    return this.lightAttackBufferTimer > 0;
  }

  isHeavyBuffered(): boolean {
    return this.heavyAttackBufferTimer > 0;
  }

  getAbilityBuffered(): AbilitySlot | null {
    return this.abilityBufferSlot;
  }

  consumeJump(): void {
    this.jumpBufferTimer = 0;
  }

  consumeDodge(): void {
    this.dodgeBufferTimer = 0;
  }

  consumeAttack(): void {
    this.lightAttackBufferTimer = 0;
    this.heavyAttackBufferTimer = 0;
  }

  consumeAbility(): void {
    this.abilityBufferTimer = 0;
    this.abilityBufferSlot = null;
  }

  clear(): void {
    this.moveX = 0;
    this.moveZ = 0;
    this.lookDx = 0;
    this.lookDy = 0;
    this.blockHeld = false;
    this.sprintHeld = false;
    this.jumpBufferTimer = 0;
    this.dodgeBufferTimer = 0;
    this.lightAttackBufferTimer = 0;
    this.heavyAttackBufferTimer = 0;
    this.abilityBufferSlot = null;
    this.abilityBufferTimer = 0;
    this.trapBufferTimer = 0;
    this.decoyBufferTimer = 0;
    this.awakeningBufferTimer = 0;
    this.ultimateBufferTimer = 0;
  }

  isTrapBuffered(): boolean {
    return this.trapBufferTimer > 0;
  }

  isDecoyBuffered(): boolean {
    return this.decoyBufferTimer > 0;
  }

  isAwakeningBuffered(): boolean {
    return this.awakeningBufferTimer > 0;
  }

  isUltimateBuffered(): boolean {
    return this.ultimateBufferTimer > 0;
  }

  consumeEvolutionActions(): void {
    this.trapBufferTimer = 0;
    this.decoyBufferTimer = 0;
    this.awakeningBufferTimer = 0;
    this.ultimateBufferTimer = 0;
  }
}
