import type { NetworkFighterSync } from '../../shared/multiplayerProtocol';

interface BufferedSample {
  recvTimeMs: number;
  state: NetworkFighterSync;
}

export interface PendingPredictedInput {
  seq: number;
  dt: number;
  vx: number;
  vz: number;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Buffers timestamped remote fighter snapshots from the server (~30 Hz) and
 * smoothly interpolates remote position, velocity, and facing angle at 60+ fps
 * with an adaptive jitter buffer (45ms..135ms) so remote movement and dashes
 * stay fluid without excessive delay or teleporting.
 */
export class RemoteSnapshotBuffer {
  private samples: BufferedSample[] = [];
  private interpDelayMs = 62;
  private lastRecvMs: number | null = null;
  private jitterMs = 8;

  clear(): void {
    this.samples = [];
    this.lastRecvMs = null;
    this.jitterMs = 8;
    this.interpDelayMs = 62;
  }

  getInterpDelayMs(): number {
    return Math.round(this.interpDelayMs);
  }

  getJitterMs(): number {
    return Math.round(this.jitterMs);
  }

  push(state: NetworkFighterSync, recvTimeMs = performance.now()): void {
    if (this.lastRecvMs !== null) {
      const interval = recvTimeMs - this.lastRecvMs;
      const expectedMs = 33.3;
      const dev = Math.abs(interval - expectedMs);
      this.jitterMs += (Math.min(80, dev) - this.jitterMs) * 0.2;
      // Target ~1.5x expected snapshot interval + 2x jitter, bounded tightly for snappy feel
      const targetDelay = Math.max(45, Math.min(135, 42 + this.jitterMs * 1.8));
      this.interpDelayMs += (targetDelay - this.interpDelayMs) * 0.15;
    }
    this.lastRecvMs = recvTimeMs;

    this.samples.push({ recvTimeMs, state });
    if (this.samples.length > 28) {
      this.samples.shift();
    }
  }

  sample(nowMs = performance.now()): NetworkFighterSync | null {
    if (this.samples.length === 0) return null;
    if (this.samples.length === 1) return this.samples[0].state;

    const renderTime = nowMs - this.interpDelayMs;
    if (renderTime <= this.samples[0].recvTimeMs) {
      return this.samples[0].state;
    }

    for (let i = 0; i < this.samples.length - 1; i++) {
      const a = this.samples[i];
      const b = this.samples[i + 1];
      if (renderTime >= a.recvTimeMs && renderTime <= b.recvTimeMs) {
        const span = Math.max(1, b.recvTimeMs - a.recvTimeMs);
        const t = Math.max(0, Math.min(1, (renderTime - a.recvTimeMs) / span));
        return {
          ...b.state,
          x: a.state.x + (b.state.x - a.state.x) * t,
          y: a.state.y + (b.state.y - a.state.y) * t,
          z: a.state.z + (b.state.z - a.state.z) * t,
          vx: a.state.vx + (b.state.vx - a.state.vx) * t,
          vy: a.state.vy + (b.state.vy - a.state.vy) * t,
          vz: a.state.vz + (b.state.vz - a.state.vz) * t,
          yaw: lerpAngle(a.state.yaw, b.state.yaw, t),
        };
      }
    }

    // Small bounded extrapolation (tighter during dashes so remote fighters don't overshoot walls)
    const latest = this.samples[this.samples.length - 1];
    const maxExtraSec = latest.state.actionState === 'dodge' ? 0.065 : 0.095;
    const extraSec = Math.min(maxExtraSec, Math.max(0, (renderTime - latest.recvTimeMs) / 1000));
    let ex = latest.state.x + latest.state.vx * extraSec;
    let ez = latest.state.z + latest.state.vz * extraSec;
    const er = Math.hypot(ex, ez);
    if (er > 31.2) {
      const s = 31.2 / er;
      ex *= s;
      ez *= s;
    }
    return {
      ...latest.state,
      x: ex,
      y: Math.max(0, latest.state.y + latest.state.vy * extraSec),
      z: ez,
    };
  }
}

/**
 * Tracks locally predicted movement/dash displacements tagged by input seq.
 * On each authoritative snapshot, acknowledged entries (seq <= ackSeq) are pruned
 * and unacknowledged entries are replayed on top of the server coordinates so
 * running and dashing never rubber-band backward against in-flight packets.
 */
export class PredictionReconciliationBuffer {
  private pending: PendingPredictedInput[] = [];
  private readonly maxEntries = 64;

  clear(): void {
    this.pending = [];
  }

  record(entry: PendingPredictedInput): void {
    this.pending.push(entry);
    if (this.pending.length > this.maxEntries) {
      this.pending.shift();
    }
  }

  getPendingCount(): number {
    return this.pending.length;
  }

  reconcile(
    serverX: number,
    serverZ: number,
    ackSeq: number,
    arenaRadius = 31.2,
  ): { x: number; z: number } {
    if (ackSeq > 0) {
      this.pending = this.pending.filter((item) => item.seq > ackSeq);
    }

    let x = serverX;
    let z = serverZ;
    for (const item of this.pending) {
      x += item.vx * item.dt;
      z += item.vz * item.dt;
    }

    const r = Math.hypot(x, z);
    if (r > arenaRadius) {
      const s = arenaRadius / r;
      x *= s;
      z *= s;
    }
    return { x, z };
  }
}
