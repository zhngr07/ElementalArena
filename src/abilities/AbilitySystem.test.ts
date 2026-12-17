import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canCastAbility,
  executeAbilitySlot,
  getAbilityForSlot,
  getAbilitySnapshots,
} from './AbilityRegistry';
import { CombatManager, createCombatFighter } from '../combat/CombatManager';
import { CooldownManager } from '../combat/CooldownManager';
import { ELEMENT_ORDER } from '../elements/ElementDefinitions';

test('all four elements have four registered modular abilities', () => {
  for (const el of ELEMENT_ORDER) {
    const fighter = createCombatFighter('p1', 'team_a', 'Player', el);
    const snaps = getAbilitySnapshots(el, fighter.cooldowns.abilities);
    assert.equal(snaps.length, 4);
    assert.deepEqual(
      snaps.map((s) => s.slot),
      ['Q', 'E', 'R', 'F'],
    );
    assert.ok(snaps.every((s) => s.implemented));
  }
});

test('casting ability consumes energy, sets cooldown, and blocks recast until ready', () => {
  const fighter = createCombatFighter('p1', 'team_a', 'Player', 'fire');
  const fireball = getAbilityForSlot('fire', 'Q');

  const checkBefore = canCastAbility(fighter, 'Q');
  assert.equal(checkBefore.ok, true);

  const cast = executeAbilitySlot(fighter, 'Q');
  assert.ok(cast);
  assert.equal(cast.id, 'fireball');
  assert.equal(fighter.energy, 100 - fireball.energyCost);
  assert.equal(fighter.cooldowns.abilities.Q, fireball.cooldown);
  assert.equal(fighter.abilitiesCast, 1);

  const checkDuringCd = canCastAbility(fighter, 'Q');
  assert.equal(checkDuringCd.ok, false);
  assert.equal(checkDuringCd.reason, 'cooldown');

  CooldownManager.tick(fighter, fireball.cooldown + 0.1);
  assert.equal(fighter.cooldowns.abilities.Q, 0);
  assert.equal(canCastAbility(fighter, 'Q').ok, true);
});

test('water shield ability activates damage-absorbing shield state', () => {
  const cm = new CombatManager();
  const defender = createCombatFighter('p1', 'team_a', 'Player', 'water');
  const attacker = createCombatFighter('ai', 'team_b', 'Opponent', 'fire');
  cm.registerFighter(defender);
  cm.registerFighter(attacker);

  const cast = executeAbilitySlot(defender, 'R');
  assert.ok(cast);
  assert.equal(cast.id, 'water_shield');
  assert.ok(defender.shieldAmount >= 150);
  assert.ok(defender.shieldTimer > 0);

  const events = cm.evaluateSingleHitbox({
    attackInstanceId: cm.allocateAttackInstanceId(),
    attackerId: attacker.id,
    attackerTeam: attacker.team,
    element: 'fire',
    kind: 'projectile',
    originX: defender.x,
    originY: defender.y + 1,
    originZ: defender.z,
    yaw: 0,
    radius: 1.5,
    range: 2,
    cosArcThreshold: -1,
    damage: 100,
    knockback: 8,
    stunDuration: 0.1,
    isHeavy: false,
    isFinisher: false,
    hitTargetIds: new Set<string>(),
  });

  assert.equal(events.length, 1);
  assert.equal(events[0].shieldAbsorbed, 100);
  assert.equal(events[0].appliedDamage, 0);
  assert.equal(defender.hp, 1000);
});
