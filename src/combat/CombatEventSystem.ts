import type { ElementId } from '../core/types.ts';
import type { TrapKind, UltimateAbilityId } from './EvolutionConfig.ts';

export type CombatEvolutionEvent =
  | { kind: 'trap_placed'; trapId: number; ownerId: string; element: ElementId; trapKind: TrapKind; x: number; z: number }
  | { kind: 'trap_triggered'; trapId: number; ownerId: string; victimId: string; element: ElementId; trapKind: TrapKind; x: number; z: number }
  | { kind: 'trap_destroyed'; trapId: number; element: ElementId; x: number; z: number }
  | { kind: 'decoy_spawned'; decoyId: number; ownerId: string; element: ElementId; x: number; z: number; yaw: number }
  | { kind: 'decoy_expired'; decoyId: number; element: ElementId; x: number; z: number }
  | { kind: 'awakening_started'; fighterId: string; element: ElementId; name: string }
  | { kind: 'awakening_ended'; fighterId: string; element: ElementId }
  | { kind: 'ultimate_started'; fighterId: string; element: ElementId; ultimateId: UltimateAbilityId; name: string; x: number; z: number }
  | { kind: 'ultimate_active'; fighterId: string; element: ElementId; ultimateId: UltimateAbilityId; x: number; z: number; radius: number }
  | { kind: 'ultimate_ended'; fighterId: string; element: ElementId; ultimateId: UltimateAbilityId }
  | { kind: 'terrain_reaction'; label: string; primaryElement: ElementId; secondaryElement: ElementId; x: number; z: number; depth: number };

export type CombatEventListener = (event: CombatEvolutionEvent) => void;

/**
 * Lightweight typed combat evolution event queue/dispatcher used by GameEngine,
 * audio, VFX, and telemetry without coupling pure simulation logic to Three.js or React.
 */
export class CombatEventSystem {
  private listeners = new Set<CombatEventListener>();
  private queue: CombatEvolutionEvent[] = [];

  subscribe(listener: CombatEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: CombatEvolutionEvent): void {
    this.queue.push(event);
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  drain(): CombatEvolutionEvent[] {
    if (this.queue.length === 0) return [];
    const out = this.queue;
    this.queue = [];
    return out;
  }

  clear(): void {
    this.queue = [];
  }
}
