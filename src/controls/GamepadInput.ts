import type { AbilitySlot } from '../core/types.ts';

export interface GamepadSample {
  moveX: number;
  moveZ: number;
  lookDx: number;
  lookDy: number;
  blockHeld: boolean;
  sprintHeld: boolean;
  jumpPressed: boolean;
  dodgePressed: boolean;
  lightPressed: boolean;
  heavyPressed: boolean;
  abilitySlot: AbilitySlot | null;
}

const DEADZONE = 0.16;

function applyDeadzone(value: number): number {
  if (Math.abs(value) < DEADZONE) return 0;
  const sign = Math.sign(value);
  return sign * Math.min(1, (Math.abs(value) - DEADZONE) / (1 - DEADZONE));
}

export class GamepadInput {
  private prevButtons: boolean[] = [];

  poll(dt: number): GamepadSample {
    const empty: GamepadSample = {
      moveX: 0,
      moveZ: 0,
      lookDx: 0,
      lookDy: 0,
      blockHeld: false,
      sprintHeld: false,
      jumpPressed: false,
      dodgePressed: false,
      lightPressed: false,
      heavyPressed: false,
      abilitySlot: null,
    };

    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return empty;
    }

    const pads = navigator.getGamepads();
    const pad = pads.find((p) => p && p.connected);
    if (!pad) {
      this.prevButtons = [];
      return empty;
    }

    const pressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number) => pressed(idx) && !this.prevButtons[idx];

    const moveX = applyDeadzone(pad.axes[0] ?? 0);
    const moveZ = applyDeadzone(pad.axes[1] ?? 0);
    const lookX = applyDeadzone(pad.axes[2] ?? 0);
    const lookY = applyDeadzone(pad.axes[3] ?? 0);

    let abilitySlot: AbilitySlot | null = null;
    if (justPressed(12)) abilitySlot = 'Q';
    else if (justPressed(13)) abilitySlot = 'E';
    else if (justPressed(14)) abilitySlot = 'R';
    else if (justPressed(15)) abilitySlot = 'F';

    const sample: GamepadSample = {
      moveX,
      moveZ,
      lookDx: lookX * dt * 420,
      lookDy: lookY * dt * 260,
      blockHeld: pressed(6), // LT
      sprintHeld: pressed(10), // L3
      jumpPressed: justPressed(0), // A
      dodgePressed: justPressed(1) || justPressed(4), // B or LB
      lightPressed: justPressed(2) || justPressed(7), // X or RT
      heavyPressed: justPressed(3) || justPressed(5), // Y or RB
      abilitySlot,
    };

    this.prevButtons = pad.buttons.map((b) => Boolean(b?.pressed));
    return sample;
  }

  clear(): void {
    this.prevButtons = [];
  }
}
