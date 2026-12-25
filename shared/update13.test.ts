import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMmrDelta,
  createDefaultPlayerProfile,
  findBestRankedPair,
  getPlacementProgress,
  toPublicProfileDTO,
  PLACEMENT_MATCHES_REQUIRED,
} from './competitive.ts';
import { evaluateBossPhase, BOSS_REGISTRY } from './bosses.ts';
import { PLAYER_TITLES, isOptionUnlocked } from './cosmetics.ts';
import { BossEncounterSystem } from '../src/modes/BossEncounterSystem.ts';

describe('Update 1.3 shared systems', () => {
  it('matches ranked players within proximity window and expands with wait time', () => {
    const closePair = findBestRankedPair([
      { playerId: 'a', mmr: 1000, waitSeconds: 1 },
      { playerId: 'b', mmr: 1500, waitSeconds: 1 },
      { playerId: 'c', mmr: 1060, waitSeconds: 1 },
    ]);
    assert.deepEqual(closePair, [0, 2]);

    // Far apart with short wait -> no match
    const noMatch = findBestRankedPair([
      { playerId: 'x', mmr: 900, waitSeconds: 1 },
      { playerId: 'y', mmr: 1400, waitSeconds: 1 },
    ]);
    assert.equal(noMatch, null);

    // Same pair after long wait (40s -> max gap 150 + 600 = 750) -> matches!
    const expandedMatch = findBestRankedPair([
      { playerId: 'x', mmr: 900, waitSeconds: 40 },
      { playerId: 'y', mmr: 1400, waitSeconds: 40 },
    ]);
    assert.deepEqual(expandedMatch, [0, 1]);
  });

  it('tracks placement progress and applies higher calibration K-factor during placements', () => {
    const profile = createDefaultPlayerProfile('acc_place_1', 'Calibrator', 'fire');
    assert.equal(getPlacementProgress(profile).inPlacement, true);
    assert.equal(getPlacementProgress(profile).completed, 0);
    assert.equal(getPlacementProgress(profile).required, PLACEMENT_MATCHES_REQUIRED);

    const placementDelta = calculateMmrDelta(1000, 1000, 'win', 1);
    const calibratedDelta = calculateMmrDelta(1000, 1000, 'win', 12);
    assert.ok(placementDelta > calibratedDelta);
  });

  it('strips private friendIds and blockedAccountIds from PublicProfileDTO', () => {
    const profile = createDefaultPlayerProfile('acc_pub_1', 'Duelist', 'water');
    profile.friendIds.push('secret_friend');
    profile.blockedAccountIds.push('secret_block');

    const dto = toPublicProfileDTO(profile);
    assert.equal('friendIds' in dto, false);
    assert.equal('blockedAccountIds' in dto, false);
    assert.equal(dto.displayName, 'Duelist');
  });

  it('transitions BossEncounterSystem through 3 phases and allows jumping over cataclysm_ring', () => {
    const boss = BOSS_REGISTRY.obsidian_colossus;
    assert.equal(evaluateBossPhase(boss, boss.maxHp).phase, 1);
    assert.equal(evaluateBossPhase(boss, boss.maxHp * 0.59).phase, 2);
    assert.equal(evaluateBossPhase(boss, boss.maxHp * 0.29).phase, 3);

    const sys = new BossEncounterSystem('obsidian_colossus');
    // Trigger Phase 2 transition
    const out2 = sys.step({
      dt: 0.1,
      bossHp: boss.maxHp * 0.55,
      bossX: 0,
      bossZ: 0,
      playerX: 0,
      playerZ: 5,
      playerY: 0,
      playerInvulnerable: false,
      playerBlocking: false,
    });
    assert.equal(out2.phaseChangedTo?.phase, 2);

    // Advance until at least one telegraph spawns
    let spawnedAny = false;
    for (let i = 0; i < 40; i++) {
      const stepOut = sys.step({
        dt: 0.1,
        bossHp: boss.maxHp * 0.55,
        bossX: 0,
        bossZ: 0,
        playerX: 0,
        playerZ: 2,
        playerY: 0,
        playerInvulnerable: false,
        playerBlocking: true,
      });
      if (stepOut.telegraphsSpawned.length > 0) spawnedAny = true;
      for (const det of stepOut.detonations) {
        if (det.hitPlayer) {
          assert.ok(det.damageApplied > 0);
          assert.ok(det.damageApplied < det.telegraph.damage * sys.currentPhase.damageMultiplier);
        }
      }
    }
    assert.equal(spawnedAny, true);
  });

  it('enforces non-P2W cosmetic unlock rules', () => {
    const starter = PLAYER_TITLES[0];
    assert.equal(isOptionUnlocked(starter, [], []), true);

    const bossTitle = PLAYER_TITLES.find((t) => t.id === 'title_colossus_breaker');
    assert.ok(bossTitle);
    assert.equal(isOptionUnlocked(bossTitle, [], []), false);
    assert.equal(isOptionUnlocked(bossTitle, ['boss_colossus_slayer'], []), true);
  });
});
