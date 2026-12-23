import type { AbilitySlot, KeyBindings } from '../core/types';
import { GamepadInput } from './GamepadInput';
import { KeyboardInput } from './KeyboardInput';
import { MouseInput } from './MouseInput';
import { TouchInput } from './TouchInput';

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
  trapBuffered: boolean;
  decoyBuffered: boolean;
  awakeningBuffered: boolean;
  ultimateBuffered: boolean;
  mouseDeltaX: number;
  mouseDeltaY: number;
  wheelDelta: number;
  pointerLocked: boolean;
}

export class InputManager {
  readonly keyboard = new KeyboardInput();
  readonly mouse = new MouseInput();
  readonly touch = new TouchInput();
  readonly gamepad = new GamepadInput();

  private pointerLocked = false;
  private targetElement: HTMLElement | null = null;
  private enabled = false;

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

  setKeyBindings(bindings?: Partial<KeyBindings>): void {
    this.keyboard.setKeyBindings(bindings);
  }

  requestPointerLock(): void {
    if (!this.targetElement) return;
    try {
      this.targetElement.requestPointerLock?.();
    } catch {
      // Headless browsers or mobile/sandboxed iframes may reject pointer lock gracefully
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
    this.keyboard.clear();
    this.mouse.clear();
    this.touch.clear();
    this.gamepad.clear();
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

    if (this.keyboard.isPauseCode(code)) {
      if (this.enabled) {
        if (code === 'Tab') e.preventDefault();
        this.onPauseRequested?.();
        return;
      }
    }

    if (!this.enabled) return;

    if (code === this.keyboard.getKeyBindings().jump || code === 'Space') {
      e.preventDefault();
    }

    this.keyboard.handleKeyDown(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keyboard.handleKeyUp(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.enabled) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, select, a, [data-touch-control="true"]')) {
      return;
    }

    if (!this.pointerLocked && this.targetElement && e.target === this.targetElement) {
      this.requestPointerLock();
    }

    this.mouse.handleMouseDown(e.button);
  };

  private handleMouseUp = (e: MouseEvent): void => {
    this.mouse.handleMouseUp(e.button);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.enabled) return;
    this.mouse.handleMouseMove(e.movementX || 0, e.movementY || 0, this.pointerLocked, e.buttons);
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    this.mouse.handleWheel(e.deltaY);
  };

  tickAndRead(dt: number): InputSnapshot {
    this.keyboard.tick(dt);
    this.mouse.tick(dt);
    this.touch.tick(dt);
    const pad = this.gamepad.poll(dt);

    const kMove = this.keyboard.getMovementAxes();
    const tMove = this.touch.getMovementAxes();
    const mDelta = this.mouse.consumeDeltas();
    const tDelta = this.touch.consumeCameraDeltas();

    let moveX = kMove.x + tMove.x + pad.moveX;
    let moveZ = kMove.z + tMove.z + pad.moveZ;
    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    return {
      moveX,
      moveZ,
      walkHeld: this.keyboard.isWalkHeld(),
      sprintHeld: this.keyboard.isSprintHeld() || this.touch.isSprintHeld() || pad.sprintHeld,
      blockHeld: this.mouse.isBlockHeld() || this.keyboard.isBlockHeld() || this.touch.isBlockHeld() || pad.blockHeld,
      jumpBuffered: this.keyboard.isJumpBuffered() || this.touch.isJumpBuffered() || pad.jumpPressed,
      dodgeBuffered: this.keyboard.isDodgeBuffered() || this.touch.isDodgeBuffered() || pad.dodgePressed,
      lightAttackBuffered: this.mouse.isLightBuffered() || this.touch.isLightBuffered() || pad.lightPressed,
      heavyAttackBuffered:
        this.keyboard.isHeavyBuffered() ||
        this.mouse.isHeavyBuffered() ||
        this.touch.isHeavyBuffered() ||
        pad.heavyPressed,
      abilityBuffered:
        this.keyboard.getAbilityBuffered() ?? this.touch.getAbilityBuffered() ?? pad.abilitySlot,
      trapBuffered: this.keyboard.isTrapBuffered() || this.touch.isTrapBuffered(),
      decoyBuffered: this.keyboard.isDecoyBuffered() || this.touch.isDecoyBuffered(),
      awakeningBuffered: this.keyboard.isAwakeningBuffered() || this.touch.isAwakeningBuffered(),
      ultimateBuffered: this.keyboard.isUltimateBuffered() || this.touch.isUltimateBuffered(),
      mouseDeltaX: mDelta.dx + tDelta.dx + pad.lookDx,
      mouseDeltaY: mDelta.dy + tDelta.dy + pad.lookDy,
      wheelDelta: mDelta.wheel,
      pointerLocked: this.pointerLocked,
    };
  }

  consumeJump(): void {
    this.keyboard.consumeJump();
    this.touch.consumeJump();
  }

  consumeDodge(): void {
    this.keyboard.consumeDodge();
    this.touch.consumeDodge();
  }

  consumeAttack(): void {
    this.keyboard.consumeAttack();
    this.mouse.consumeAttack();
    this.touch.consumeAttack();
  }

  consumeAbility(): void {
    this.keyboard.consumeAbility();
    this.touch.consumeAbility();
  }

  consumeEvolutionActions(): void {
    this.keyboard.consumeEvolutionActions();
    this.touch.consumeEvolutionActions();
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
