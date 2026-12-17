import type { AbilitySlot, ElementId } from '../src/core/types.ts';
import type { MultiplayerArenaId } from '../shared/ArenaConfigs.ts';

const ALLOWED_ELEMENTS = new Set<ElementId>(['fire', 'water', 'earth', 'air']);
const ALLOWED_ARENAS = new Set<MultiplayerArenaId>([
  'sanctum_stone',
  'obsidian_foundry',
  'celestial_spire',
]);
const ALLOWED_SLOTS = new Set<AbilitySlot>(['Q', 'E', 'R', 'F']);

export function validateDisplayName(
  raw: unknown,
): { ok: true; name: string } | { ok: false; message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, message: 'Display name must be text.' };
  }
  const normalized = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalized.length < 2) {
    return { ok: false, message: 'Display name must be at least 2 characters.' };
  }
  if (normalized.length > 18) {
    return { ok: false, message: 'Display name must be 18 characters or fewer.' };
  }
  if (!/^[\p{L}\p{N} _\-'.]+$/u.test(normalized)) {
    return {
      ok: false,
      message: 'Display name may contain letters, numbers, spaces, hyphens, and underscores.',
    };
  }
  return { ok: true, name: normalized };
}

export function sanitizeDisplayName(raw: unknown, fallback = 'Challenger'): string {
  const res = validateDisplayName(raw);
  return res.ok ? res.name : fallback;
}

export function validateElement(raw: unknown, fallback: ElementId = 'fire'): ElementId {
  if (typeof raw === 'string' && ALLOWED_ELEMENTS.has(raw as ElementId)) {
    return raw as ElementId;
  }
  return fallback;
}

export function validateArenaId(
  raw: unknown,
  fallback: MultiplayerArenaId = 'sanctum_stone',
): MultiplayerArenaId {
  if (typeof raw === 'string' && ALLOWED_ARENAS.has(raw as MultiplayerArenaId)) {
    return raw as MultiplayerArenaId;
  }
  return fallback;
}

export function validateAbilitySlot(raw: unknown): AbilitySlot | null {
  if (typeof raw === 'string' && ALLOWED_SLOTS.has(raw as AbilitySlot)) {
    return raw as AbilitySlot;
  }
  return null;
}

export function validateCosmeticId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function clampFinite(raw: unknown, min: number, max: number, fallback = 0): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}
