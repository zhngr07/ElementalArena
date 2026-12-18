import type { AbilitySlot } from '../core/types.ts';

export class KeyboardInput {
  private heldKeys = new Set<string>();
  private jumpBufferTimer = 0;
  private dodgeBufferTimer = 0;
  private heavyAttackBufferTimer = 0;
  private abilityBufferSlot: AbilitySlot | null = null;
  private abilityBufferTimer = 0;

  handleKeyDown(code: string): void {
    const wasHeld = this.heldKeys.has(code);
    this.heldKeys.add(code);
    if (!wasHeld) {
      if (code === 'Space') {
        this.jumpBufferTimer = 0.14;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.dodgeBufferTimer = 0.14;
      } else if (code === 'KeyV') {
        this.heavyAttackBufferTimer = 0.15;
      } else if (code === 'KeyQ') {
        this.abilityBufferSlot = 'Q';
        this.abilityBufferTimer = 0.14;
      } else if (code === 'KeyE') {
        this.abilityBufferSlot = 'E';
        this.abilityBufferTimer = 0.14;
      } else if (code === 'KeyR') {
        this.abilityBufferSlot = 'R';
        this.abilityBufferTimer = 0.14;
      } else if (code === 'KeyF') {
        this.abilityBufferSlot = 'F';
        this.abilityBufferTimer = 0.14;
      }
    }
  }

  handleKeyUp(code: string): void {
    this.heldKeys.delete(code);
  }

  clear(): void {
    this.heldKeys.clear();
    this.jumpBufferTimer = 0;
    this.dodgeBufferTimer = 0;
    this.heavyAttackBufferTimer = 0;
    this.abilityBufferSlot = null;
    this.abilityBufferTimer = 0;
  }

  tick(dt: number): void {
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);
    this.heavyAttackBufferTimer = Math.max(0, this.heavyAttackBufferTimer - dt);
    this.abilityBufferTimer = Math.max(0, this.abilityBufferTimer - dt);
    if (this.abilityBufferTimer === 0) {
      this.abilityBufferSlot = null;
    }
  }

  getMovementAxes(): { x: number; z: number } {
    let x = 0;
    let z = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) x -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) x += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) z -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) z += 1;
    return { x, z };
  }

  isWalkHeld(): boolean {
    return this.heldKeys.has('AltLeft') || this.heldKeys.has('AltRight');
  }

  isSprintHeld(): boolean {
    return this.heldKeys.has('ControlLeft') || this.heldKeys.has('ControlRight');
  }

  isBlockHeld(): boolean {
    return this.heldKeys.has('KeyB');
  }

  isJumpBuffered(): boolean {
    return this.jumpBufferTimer > 0;
  }

  isDodgeBuffered(): boolean {
    return this.dodgeBufferTimer > 0;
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
    this.heavyAttackBufferTimer = 0;
  }

  consumeAbility(): void {
    this.abilityBufferTimer = 0;
    this.abilityBufferSlot = null;
  }
}
