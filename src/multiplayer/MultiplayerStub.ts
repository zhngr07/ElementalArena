import type { ElementId } from '../core/types';

/**
 * Phase 2 Multiplayer Architecture Contract.
 * Not active in Prototype 0.1 (local solo / training only).
 */
export interface NetworkInputFrame {
  tick: number;
  moveX: number;
  moveZ: number;
  yaw: number;
  actionsMask: number;
}

export interface NetworkFighterSyncState {
  playerId: string;
  element: ElementId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  energy: number;
}

export interface IMatchTransport {
  readonly isConnected: boolean;
  sendInput(frame: NetworkInputFrame): void;
  onRemoteState(cb: (state: NetworkFighterSyncState) => void): () => void;
  disconnect(): void;
}
