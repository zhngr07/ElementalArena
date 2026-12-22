import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PredictionReconciliationBuffer,
  RemoteSnapshotBuffer,
} from './SnapshotInterpolator.ts';
import type { NetworkFighterSync } from '../../shared/multiplayerProtocol.ts';

function makeFighter(x: number, z: number, vx = 0, vz = 0): NetworkFighterSync {
  return {
    playerId: 'p1',
    slotIndex: 0,
    displayName: 'Alpha',
    element: 'fire',
    characterSkinId: null,
    auraId: null,
    abilitySkinId: null,
    x,
    y: 0,
    z,
    vx,
    vy: 0,
    vz,
    yaw: 0,
    grounded: true,
    hp: 1000,
    maxHp: 1000,
    energy: 100,
    maxEnergy: 100,
    actionState: 'run',
    isBlocking: false,
    isInvulnerable: false,
    isShielded: false,
    isStunned: false,
    isSlowed: false,
    isImprisoned: false,
    castingSlot: null,
    castingAbilityId: null,
    castingProgress: 0,
    comboStage: 0,
    comboHits: 0,
    comboRouteLabel: null,
    perfectGuardActive: false,
    counterWindowActive: false,
    cooldowns: {
      attack: 0,
      dodge: 0,
      abilities: { Q: 0, E: 0, R: 0, F: 0 },
    },
  };
}

test('RemoteSnapshotBuffer adapts jitter delay smoothly within 45ms..135ms', () => {
  const buf = new RemoteSnapshotBuffer();
  buf.push(makeFighter(0, 0, 5, 0), 100);
  buf.push(makeFighter(0.2, 0, 5, 0), 133);
  buf.push(makeFighter(0.4, 0, 5, 0), 166);
  const steadyDelay = buf.getInterpDelayMs();
  assert.ok(steadyDelay >= 45 && steadyDelay <= 135);

  // Inject noisy jitter intervals
  buf.push(makeFighter(0.8, 0, 5, 0), 260);
  buf.push(makeFighter(1.2, 0, 5, 0), 270);
  buf.push(makeFighter(1.6, 0, 5, 0), 380);
  const jitteryDelay = buf.getInterpDelayMs();
  assert.ok(jitteryDelay > steadyDelay);
  assert.ok(jitteryDelay <= 135);

  const sample = buf.sample(320);
  assert.ok(sample !== null);
  assert.ok(Number.isFinite(sample.x));
});

test('PredictionReconciliationBuffer prunes acked inputs and replays unacked displacement', () => {
  const pred = new PredictionReconciliationBuffer();
  pred.record({ seq: 1, dt: 0.05, vx: 10, vz: 0 });
  pred.record({ seq: 2, dt: 0.05, vx: 10, vz: 0 });
  pred.record({ seq: 3, dt: 0.05, vx: 18, vz: 0 }); // dash burst

  // Server acknowledged up to seq 1 at x=0.5 -> replay seq 2 (+0.5) and seq 3 (+0.9) => x=1.9
  const res = pred.reconcile(0.5, 0, 1);
  assert.equal(pred.getPendingCount(), 2);
  assert.ok(Math.abs(res.x - 1.9) < 0.001);
  assert.equal(res.z, 0);

  // Clamps within arena radius
  const clamped = pred.reconcile(31.0, 0, 1, 31.2);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 31.201);
});

test('RemoteSnapshotBuffer clamps extrapolated dash positions to arena bounds', () => {
  const buf = new RemoteSnapshotBuffer();
  const dashing = makeFighter(30.9, 0, 18, 0);
  dashing.actionState = 'dodge';
  buf.push(makeFighter(29.8, 0, 18, 0), 100);
  buf.push(dashing, 133);

  const sample = buf.sample(300);
  assert.ok(sample !== null);
  assert.ok(Math.hypot(sample.x, sample.z) <= 31.201);
});

