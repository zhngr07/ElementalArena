import type { NetworkFighterSync } from '../../shared/multiplayerProtocol';

interface BufferedSample {
  recvTimeMs: number;
  state: NetworkFighterSync;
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
 * with an adaptive ~70ms jitter buffer so remote characters never teleport.
 */
export class RemoteSnapshotBuffer {
  private samples: BufferedSample[] = [];
  private readonly interpDelayMs = 70;

  clear(): void {
    this.samples = [];
  }

  push(state: NetworkFighterSync, recvTimeMs = performance.now()): void {
    this.samples.push({ recvTimeMs, state });
    if (this.samples.length > 24) {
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

    // Small bounded extrapolation (max 90ms) when awaiting next packet
    const latest = this.samples[this.samples.length - 1];
    const extraSec = Math.min(0.09, Math.max(0, (renderTime - latest.recvTimeMs) / 1000));
    return {
      ...latest.state,
      x: latest.state.x + latest.state.vx * extraSec,
      y: Math.max(0, latest.state.y + latest.state.vy * extraSec),
      z: latest.state.z + latest.state.vz * extraSec,
    };
  }
}
