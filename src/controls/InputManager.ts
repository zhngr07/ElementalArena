import type { AbilitySlot } from '../core/types';

export interface InputSnapshot {
  moveX: number; // -1 (left) to +1 (right)
  moveZ: number; // -1 (forward) to +1 (backward)
  walkHeld: boolean;
  sprintHeld: boolean;
  blockHeld: boolean;
  jumpBuffered: boolean;
  dodgeBuffered: boolean;
  lightAttackBuffered: boolean;
  heavyAttackBuffered: boolean;
  abilityBuffered: AbilitySlot | null;
  mouseDeltaX: number;
  mouseDeltaY: number;
  wheelDelta: number;
  pointerLocked: boolean;
}

const HEAVY_HOLD_THRESHOLD_SEC = 0.22;

export class InputManager {
  private heldKeys = new Set<string>();
  private mouseLeftHeld = false;
  private mouseLeftHoldTime = 0;
  private leftClickFiredHeavy = false;
  private mouseRightHeld = false;
  private mouseDx = 0;
  private mouseDy = 0;
  private wheelDeltaAccum = 0;
  private pointerLocked = false;
  private targetElement: HTMLElement | null = null;
  private enabled = false;

  // Input buffers (0.14s window so slightly early clicks/presses feel ultra-responsive)
  private jumpBufferTimer = 0;
  private dodgeBufferTimer = 0;
  private lightAttackBufferTimer = 0;
  private heavyAttackBufferTimer = 0;
  private abilityBufferSlot: AbilitySlot | null = null;
  private abilityBufferTimer = 0;

  private onPauseRequested: (() => void) | null = null;
  private onPointerLockChange: ((locked: boolean) => void) | null = null;

  constructor(
    onPauseRequested: () => void,
    onPointerLockChange: (locked: boolean) => void,
  ) {
    this.onPauseRequested = onPauseRequested;
    this.onPointerLockChange = onPointerLockChange;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('blur', this.clearHeldInputs);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  attachCanvas(el: HTMLElement): void {
    this.targetElement = el;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearHeldInputs();
    }
  }

  requestPointerLock(): void {
    if (!this.targetElement) return;
    try {
      this.targetElement.requestPointerLock?.();
    } catch {
      // Headless browsers or sandboxed iframes may reject pointer lock gracefully
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  clearHeldInputs = (): void => {
    this.heldKeys.clear();
    this.mouseLeftHeld = false;
    this.mouseLeftHoldTime = 0;
    this.leftClickFiredHeavy = false;
    this.mouseRightHeld = false;
    this.mouseDx = 0;
    this.mouseDy = 0;
    this.wheelDeltaAccum = 0;
    this.jumpBufferTimer = 0;
    this.dodgeBufferTimer = 0;
    this.lightAttackBufferTimer = 0;
    this.heavyAttackBufferTimer = 0;
    this.abilityBufferSlot = null;
    this.abilityBufferTimer = 0;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.targetElement;
    this.onPointerLockChange?.(this.pointerLocked);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.enabled) {
      e.preventDefault();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (code === 'Tab' || code === 'KeyP' || code === 'Escape') {
      if (this.enabled) {
        if (code === 'Tab') e.preventDefault();
        this.onPauseRequested?.();
        return;
      }
    }

    if (!this.enabled) return;

    if (code === 'Space') {
      e.preventDefault();
    }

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
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.enabled) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, select, a')) {
      return;
    }

    if (!this.pointerLocked && this.targetElement && e.target === this.targetElement) {
      this.requestPointerLock();
    }

    if (e.button === 0) {
      this.mouseLeftHeld = true;
      this.mouseLeftHoldTime = 0;
      this.leftClickFiredHeavy = false;
    } else if (e.button === 2) {
      this.mouseRightHeld = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      if (this.mouseLeftHeld && !this.leftClickFiredHeavy) {
        // Quick tap (< 0.22s) triggers crisp Light Attack without misfiring before a Heavy Hold
        this.lightAttackBufferTimer = 0.14;
      }
      this.mouseLeftHeld = false;
      this.mouseLeftHoldTime = 0;
      this.leftClickFiredHeavy = false;
    }
    if (e.button === 2) {
      this.mouseRightHeld = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.enabled) return;
    if (this.pointerLocked || this.mouseLeftHeld || e.buttons > 0) {
      this.mouseDx += e.movementX || 0;
      this.mouseDy += e.movementY || 0;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    this.wheelDeltaAccum += Math.sign(e.deltaY) * Math.min(120, Math.abs(e.deltaY));
  };

  tickAndRead(dt: number): InputSnapshot {
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);
    this.lightAttackBufferTimer = Math.max(0, this.lightAttackBufferTimer - dt);
    this.heavyAttackBufferTimer = Math.max(0, this.heavyAttackBufferTimer - dt);
    this.abilityBufferTimer = Math.max(0, this.abilityBufferTimer - dt);
    if (this.abilityBufferTimer === 0) {
      this.abilityBufferSlot = null;
    }

    // Holding LMB >= 0.22s triggers a standalone Heavy Attack directly
    if (this.mouseLeftHeld && !this.leftClickFiredHeavy) {
      this.mouseLeftHoldTime += dt;
      if (this.mouseLeftHoldTime >= HEAVY_HOLD_THRESHOLD_SEC) {
        this.heavyAttackBufferTimer = 0.14;
        this.leftClickFiredHeavy = true;
      }
    }

    let moveX = 0;
    let moveZ = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveZ -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveZ += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const snap: InputSnapshot = {
      moveX,
      moveZ,
      walkHeld: this.heldKeys.has('AltLeft') || this.heldKeys.has('AltRight'),
      sprintHeld: this.heldKeys.has('ControlLeft') || this.heldKeys.has('ControlRight'),
      blockHeld: this.mouseRightHeld || this.heldKeys.has('KeyB'),
      jumpBuffered: this.jumpBufferTimer > 0,
      dodgeBuffered: this.dodgeBufferTimer > 0,
      lightAttackBuffered: this.lightAttackBufferTimer > 0,
      heavyAttackBuffered: this.heavyAttackBufferTimer > 0,
      abilityBuffered: this.abilityBufferSlot,
      mouseDeltaX: this.mouseDx,
      mouseDeltaY: this.mouseDy,
      wheelDelta: this.wheelDeltaAccum,
      pointerLocked: this.pointerLocked,
    };

    this.mouseDx = 0;
    this.mouseDy = 0;
    this.wheelDeltaAccum = 0;
    return snap;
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

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('blur', this.clearHeldInputs);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
  }
}
