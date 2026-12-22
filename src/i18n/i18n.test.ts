import assert from 'node:assert/strict';
import test from 'node:test';
import { RU_DICT } from './ru.ts';
import { EN_DICT } from './en.ts';

function collectLeaves(obj: unknown, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    out.set(prefix, obj);
    return out;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      for (const [lk, lv] of collectLeaves(v, key)) {
        out.set(lk, lv);
      }
    } else {
      out.set(key, v);
    }
  }
  return out;
}

test('RU_DICT and EN_DICT have exact key parity', () => {
  const ruLeaves = collectLeaves(RU_DICT);
  const enLeaves = collectLeaves(EN_DICT);

  const missingInRu = [...enLeaves.keys()].filter((k) => !ruLeaves.has(k));
  const missingInEn = [...ruLeaves.keys()].filter((k) => !enLeaves.has(k));

  assert.deepEqual(missingInRu, [], `Missing keys in RU_DICT: ${missingInRu.join(', ')}`);
  assert.deepEqual(missingInEn, [], `Missing keys in EN_DICT: ${missingInEn.join(', ')}`);
});

test('RU_DICT and EN_DICT contain no empty translated strings', () => {
  const ruLeaves = collectLeaves(RU_DICT);
  const enLeaves = collectLeaves(EN_DICT);

  for (const [k, v] of ruLeaves.entries()) {
    if (v === null) continue;
    assert.equal(typeof v, 'string', `RU_DICT.${k} should be string or null`);
    assert.ok((v as string).trim().length > 0, `RU_DICT.${k} must not be empty`);
  }
  for (const [k, v] of enLeaves.entries()) {
    if (v === null) continue;
    assert.equal(typeof v, 'string', `EN_DICT.${k} should be string or null`);
    assert.ok((v as string).trim().length > 0, `EN_DICT.${k} must not be empty`);
  }
});

test('RU_DICT contains localized Cyrillic copy for primary UI', () => {
  const hasCyrillic = (str: string) => /[\u0400-\u04FF]/.test(str);
  assert.ok(hasCyrillic(RU_DICT.menu.play));
  assert.ok(hasCyrillic(RU_DICT.menu.settings));
  assert.ok(hasCyrillic(RU_DICT.settings.title));
  assert.ok(hasCyrillic(RU_DICT.settings.tabs.controls));
  assert.ok(hasCyrillic(RU_DICT.settings.tabs.mobile));
  assert.ok(hasCyrillic(RU_DICT.settings.tabs.language));
  assert.ok(hasCyrillic(RU_DICT.settings.tabs.accessibility));
  assert.ok(hasCyrillic(RU_DICT.store.storeTitle));
});
