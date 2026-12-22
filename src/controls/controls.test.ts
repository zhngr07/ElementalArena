import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KeyboardInput,
  findKeybindingConflicts,
  formatKeyCode,
  resolveKeyBindings,
} from './KeyboardInput.ts';
import { TouchInput } from './TouchInput.ts';
import { DEFAULT_KEYBINDINGS } from '../core/Constants.ts';
import { detectPlatform, shouldShowTouchControls } from '../platform/PlatformDetector.ts';

test('resolveKeyBindings merges overrides with defaults', () => {
  const resolved = resolveKeyBindings({ jump: 'KeyJ', abilityQ: 'Digit1' });
  assert.equal(resolved.jump, 'KeyJ');
  assert.equal(resolved.abilityQ, 'Digit1');
  assert.equal(resolved.forward, DEFAULT_KEYBINDINGS.forward);
  assert.equal(resolved.pause, DEFAULT_KEYBINDINGS.pause);
});

test('findKeybindingConflicts detects duplicate key codes', () => {
  assert.deepEqual(findKeybindingConflicts(DEFAULT_KEYBINDINGS), []);

  const conflicted = resolveKeyBindings({ jump: 'KeyQ' });
  const conflicts = findKeybindingConflicts(conflicted);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].code, 'KeyQ');
  assert.ok(conflicts[0].actions.includes('jump'));
  assert.ok(conflicts[0].actions.includes('abilityQ'));
});

test('formatKeyCode produces concise labels', () => {
  assert.equal(formatKeyCode('KeyW'), 'W');
  assert.equal(formatKeyCode('Digit3'), '3');
  assert.equal(formatKeyCode('Space'), 'SPACE');
  assert.equal(formatKeyCode('ShiftLeft'), 'L-SHIFT');
  assert.equal(formatKeyCode('ControlLeft'), 'L-CTRL');
  assert.equal(formatKeyCode('ArrowUp'), '↑');
  assert.equal(formatKeyCode(''), '—');
});

test('KeyboardInput respects custom rebound keys and pause aliases', () => {
  const kb = new KeyboardInput();
  kb.setKeyBindings({
    forward: 'KeyI',
    jump: 'KeyJ',
    dodge: 'KeyK',
    block: 'KeyL',
    heavyAttack: 'KeyU',
    abilityQ: 'Digit1',
    pause: 'KeyO',
  });

  kb.handleKeyDown('KeyI');
  assert.equal(kb.getMovementAxes().z, -1);
  kb.handleKeyUp('KeyI');

  kb.handleKeyDown('KeyJ');
  assert.equal(kb.isJumpBuffered(), true);
  kb.consumeJump();
  assert.equal(kb.isJumpBuffered(), false);

  kb.handleKeyDown('KeyK');
  assert.equal(kb.isDodgeBuffered(), true);
  kb.consumeDodge();

  kb.handleKeyDown('KeyU');
  assert.equal(kb.isHeavyBuffered(), true);
  kb.consumeAttack();

  kb.handleKeyDown('Digit1');
  assert.equal(kb.getAbilityBuffered(), 'Q');
  kb.consumeAbility();

  kb.handleKeyDown('KeyL');
  assert.equal(kb.isBlockHeld(), true);
  kb.handleKeyUp('KeyL');
  assert.equal(kb.isBlockHeld(), false);

  assert.equal(kb.isPauseCode('KeyO'), true);
  assert.equal(kb.isPauseCode('Escape'), true);
  assert.equal(kb.isPauseCode('KeyP'), true);
  assert.equal(kb.isPauseCode('KeyW'), false);
});

test('detectPlatform classifies desktop, android, ios, and tablet profiles', () => {
  const desktop = detectPlatform({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    maxTouchPoints: 0,
    width: 1920,
    height: 1080,
    hardwareConcurrency: 8,
    deviceMemory: 16,
  });
  assert.equal(desktop.platform, 'desktop');
  assert.equal(desktop.isMobile, false);
  assert.equal(desktop.isTablet, false);
  assert.equal(shouldShowTouchControls('auto', desktop), false);
  assert.equal(shouldShowTouchControls('always', desktop), true);

  const androidLow = detectPlatform({
    userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 5) Mobile',
    maxTouchPoints: 5,
    width: 844,
    height: 390,
    hardwareConcurrency: 4,
    deviceMemory: 3,
  });
  assert.equal(androidLow.platform, 'android');
  assert.equal(androidLow.isMobile, true);
  assert.equal(androidLow.recommendedQuality, 'low');
  assert.equal(androidLow.recommendedResolutionScale, 0.75);
  assert.equal(shouldShowTouchControls('auto', androidLow), true);
  assert.equal(shouldShowTouchControls('off', androidLow), false);

  const ios = detectPlatform({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    maxTouchPoints: 5,
    width: 844,
    height: 390,
    hardwareConcurrency: 6,
    deviceMemory: 6,
  });
  assert.equal(ios.platform, 'ios');
  assert.equal(ios.isMobile, true);

  const tablet = detectPlatform({
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)',
    maxTouchPoints: 5,
    width: 1024,
    height: 768,
    hardwareConcurrency: 8,
    deviceMemory: 8,
  });
  assert.equal(tablet.platform, 'tablet');
  assert.equal(tablet.isTablet, true);
  assert.equal(tablet.recommendedQuality, 'medium');
});

test('TouchInput supports simultaneous multi-touch joystick, look, block, and ability buffers', () => {
  const touch = new TouchInput();
  touch.setMoveVector(1, -1);
  touch.addCameraDelta(12, -5);
  touch.setBlockHeld(true);
  touch.triggerAbility('E');
  touch.triggerDodge();

  const axes = touch.getMovementAxes();
  assert.ok(Math.abs(Math.hypot(axes.x, axes.z) - 1) < 1e-6);
  assert.equal(touch.isSprintHeld(), true);
  assert.equal(touch.isBlockHeld(), true);
  assert.equal(touch.getAbilityBuffered(), 'E');
  assert.equal(touch.isDodgeBuffered(), true);

  const look = touch.consumeCameraDeltas();
  assert.equal(look.dx, 12);
  assert.equal(look.dy, -5);
  assert.deepEqual(touch.consumeCameraDeltas(), { dx: 0, dy: 0 });

  touch.tick(0.2);
  assert.equal(touch.isDodgeBuffered(), false);
  assert.equal(touch.getAbilityBuffered(), null);
});
