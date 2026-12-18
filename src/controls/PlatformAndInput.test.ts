import assert from 'node:assert/strict';
import test from 'node:test';
import { detectPlatform, shouldShowTouchControls } from '../platform/PlatformDetector.ts';
import { TouchInput } from './TouchInput.ts';
import { KeyboardInput } from './KeyboardInput.ts';

test('PlatformDetector classifies desktop, Android, and iOS accurately', () => {
  const desk = detectPlatform({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    maxTouchPoints: 0,
    width: 1440,
    height: 900,
    hardwareConcurrency: 8,
    deviceMemory: 16,
  });
  assert.equal(desk.platform, 'desktop');
  assert.equal(desk.isMobile, false);
  assert.equal(shouldShowTouchControls('auto', desk), false);
  assert.equal(shouldShowTouchControls('always', desk), true);

  const android = detectPlatform({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
    maxTouchPoints: 5,
    width: 844,
    height: 390,
    hardwareConcurrency: 8,
    deviceMemory: 8,
  });
  assert.equal(android.platform, 'android');
  assert.equal(android.isMobile, true);
  assert.equal(android.isLandscape, true);
  assert.equal(android.recommendedQuality, 'medium');
  assert.equal(shouldShowTouchControls('auto', android), true);
  assert.equal(shouldShowTouchControls('off', android), false);

  const ios = detectPlatform({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)',
    maxTouchPoints: 5,
    width: 390,
    height: 844,
    hardwareConcurrency: 4,
    deviceMemory: 3,
  });
  assert.equal(ios.platform, 'ios');
  assert.equal(ios.recommendedQuality, 'low');
  assert.equal(ios.isLandscape, false);
});

test('TouchInput clamps joystick vector, triggers sprint at edge, and buffers actions', () => {
  const touch = new TouchInput();
  touch.setMoveVector(2, 0);
  const axes = touch.getMovementAxes();
  assert.equal(axes.x, 1);
  assert.equal(touch.isSprintHeld(), true);

  touch.triggerAbility('Q');
  touch.triggerDodge();
  touch.addCameraDelta(12, -4);

  assert.equal(touch.getAbilityBuffered(), 'Q');
  assert.equal(touch.isDodgeBuffered(), true);
  assert.deepEqual(touch.consumeCameraDeltas(), { dx: 12, dy: -4 });
  assert.deepEqual(touch.consumeCameraDeltas(), { dx: 0, dy: 0 });

  touch.tick(0.25);
  assert.equal(touch.getAbilityBuffered(), null);
  assert.equal(touch.isDodgeBuffered(), false);
});

test('KeyboardInput maps WASD/Arrows and buffers Shift dash + QERF abilities', () => {
  const kb = new KeyboardInput();
  kb.handleKeyDown('KeyW');
  kb.handleKeyDown('KeyD');
  assert.deepEqual(kb.getMovementAxes(), { x: 1, z: -1 });
  kb.handleKeyDown('ShiftLeft');
  kb.handleKeyDown('KeyE');
  assert.equal(kb.isDodgeBuffered(), true);
  assert.equal(kb.getAbilityBuffered(), 'E');
  kb.consumeDodge();
  kb.consumeAbility();
  assert.equal(kb.isDodgeBuffered(), false);
  assert.equal(kb.getAbilityBuffered(), null);
});
