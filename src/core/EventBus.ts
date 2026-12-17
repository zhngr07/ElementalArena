import type { ElementId } from './types';

export interface GameEventMap {
  'combat:hit': {
    attackerId: string;
    targetId: string;
    damage: number;
    blocked: boolean;
    element: ElementId;
    worldX: number;
    worldY: number;
    worldZ: number;
    heavy: boolean;
  };
  'combat:ko': {
    winnerId: string;
    loserId: string;
  };
  'ability:cast': {
    casterId: string;
    element: ElementId;
    abilityId: string;
  };
  'camera:shake': {
    trauma: number;
  };
  'sim:hitstop': {
    duration: number;
  };
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Listener<never>>>();

  on<K extends keyof GameEventMap>(event: K, listener: Listener<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<never>);
    return () => {
      set?.delete(listener as Listener<never>);
    };
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      (listener as Listener<GameEventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
