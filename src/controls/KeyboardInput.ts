import { DEFAULT_KEYBINDINGS } from '../core/Constants.ts';
import type { AbilitySlot, KeyActionId, KeyBindings } from '../core/types.ts';

export function resolveKeyBindings(custom?: Partial<KeyBindings>): KeyBindings {
  return {
    ...DEFAULT_KEYBINDINGS,
    ...(custom ?? {}),
  };
}

export interface KeybindingConflict {
  code: string;
  actions: KeyActionId[];
}

export function findKeybindingConflicts(bindings: KeyBindings): KeybindingConflict[] {
  const byCode = new Map<string, KeyActionId[]>();
  for (const action of Object.keys(bindings) as KeyActionId[]) {
    const code = bindings[action];
    if (!code) continue;
    const list = byCode.get(code) ?? [];
    list.push(action);
    byCode.set(code, list);
  }
  const conflicts: KeybindingConflict[] = [];
  for (const [code, actions] of byCode.entries()) {
    if (actions.length > 1) {
      conflicts.push({ code, actions });
    }
  }
  return conflicts;
}

export function formatKeyCode(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = {
    Space: 'SPACE',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    Tab: 'TAB',
    Escape: 'ESC',
    Enter: 'ENTER',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Backspace: 'BKSP',
  };
  return map[code] ?? code.toUpperCase();
}

function matchesShiftOrCtrlAlias(boundCode: string, inputCode: string): boolean {
  if (inputCode === boundCode) return true;
  if (boundCode === 'ShiftLeft' && inputCode === 'ShiftRight') return true;
  if (boundCode === 'ControlLeft' && inputCode === 'ControlRight') return true;
  return false;
}

export class KeyboardInput {
  private heldKeys = new Set<string>();
  private bindings: KeyBindings = { ...DEFAULT_KEYBINDINGS };
  private jumpBufferTimer = 0;
  private dodgeBufferTimer = 0;
  private heavyAttackBufferTimer = 0;
  private abilityBufferSlot: AbilitySlot | null = null;
  private abilityBufferTimer = 0;
  private trapBufferTimer = 0;
  private decoyBufferTimer = 0;
  private awakeningBufferTimer = 0;
  private ultimateBufferTimer = 0;

  setKeyBindings(bindings?: Partial<KeyBindings>): void {
    this.bindings = resolveKeyBindings(bindings);
  }

  getKeyBindings(): KeyBindings {
    return { ...this.bindings };
  }

  isPauseCode(code: string): boolean {
    return code === this.bindings.pause || code === 'Escape' || code === 'KeyP';
  }

  handleKeyDown(code: string): void {
    const wasHeld = this.heldKeys.has(code);
    this.heldKeys.add(code);
    if (!wasHeld) {
      if (code === this.bindings.jump) {
        this.jumpBufferTimer = 0.14;
      } else if (matchesShiftOrCtrlAlias(this.bindings.dodge, code)) {
        this.dodgeBufferTimer = 0.14;
      } else if (code === this.bindings.heavyAttack) {
        this.heavyAttackBufferTimer = 0.15;
      } else if (code === this.bindings.abilityQ) {
        this.abilityBufferSlot = 'Q';
        this.abilityBufferTimer = 0.14;
      } else if (code === this.bindings.abilityE) {
        this.abilityBufferSlot = 'E';
        this.abilityBufferTimer = 0.14;
      } else if (code === this.bindings.abilityR) {
        this.abilityBufferSlot = 'R';
        this.abilityBufferTimer = 0.14;
      } else if (code === this.bindings.abilityF) {
        this.abilityBufferSlot = 'F';
        this.abilityBufferTimer = 0.14;
      } else if (code === this.bindings.trap) {
        this.trapBufferTimer = 0.18;
      } else if (code === this.bindings.decoy) {
        this.decoyBufferTimer = 0.18;
      } else if (code === this.bindings.awakening) {
        this.awakeningBufferTimer = 0.2;
      } else if (code === this.bindings.ultimate) {
        this.ultimateBufferTimer = 0.2;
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
    this.trapBufferTimer = 0;
    this.decoyBufferTimer = 0;
    this.awakeningBufferTimer = 0;
    this.ultimateBufferTimer = 0;
  }

  tick(dt: number): void {
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);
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
    let x = 0;
    let z = 0;
    if (this.heldKeys.has(this.bindings.left) || this.heldKeys.has('ArrowLeft')) x -= 1;
    if (this.heldKeys.has(this.bindings.right) || this.heldKeys.has('ArrowRight')) x += 1;
    if (this.heldKeys.has(this.bindings.forward) || this.heldKeys.has('ArrowUp')) z -= 1;
    if (this.heldKeys.has(this.bindings.backward) || this.heldKeys.has('ArrowDown')) z += 1;
    return { x, z };
  }

  isWalkHeld(): boolean {
    return this.heldKeys.has('AltLeft') || this.heldKeys.has('AltRight');
  }

  isSprintHeld(): boolean {
    return (
      this.heldKeys.has(this.bindings.sprint) ||
      (this.bindings.sprint === 'ControlLeft' && this.heldKeys.has('ControlRight'))
    );
  }

  isBlockHeld(): boolean {
    return this.heldKeys.has(this.bindings.block);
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
