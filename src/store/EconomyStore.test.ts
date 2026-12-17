import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTLE_PASS_TIERS,
  CATEGORY_ORDER,
  CURRENCY_PACKAGES,
  MAX_BATTLE_PASS_LEVEL,
  PREMIUM_PASS_PRICE_ELM,
  STORE_CATALOG,
} from './StoreCatalog';
import {
  advanceSimulatedChallengeProgress,
  applyMatchProgression,
  claimBattlePassReward,
  claimDailyChallenge,
  createInitialEconomyState,
  equipCosmeticItem,
  filterAndSortOwnedItems,
  getBattlePassLevel,
  purchaseCosmeticItem,
  purchaseSimulatedCurrencyPackage,
  unequipCosmeticItem,
  unlockPremiumBattlePass,
} from './EconomyStore';

test('StoreCatalog exposes all 8 categories, 4 packages, 50 BP levels, and 12 required elemental sets', () => {
  assert.equal(CATEGORY_ORDER.length, 8);
  for (const cat of CATEGORY_ORDER) {
    assert.ok(
      STORE_CATALOG.some((item) => item.category === cat),
      `Missing store items for category ${cat}`,
    );
  }
  assert.equal(CURRENCY_PACKAGES.length, 4);
  assert.equal(BATTLE_PASS_TIERS.length, MAX_BATTLE_PASS_LEVEL);

  const requiredNames = [
    'Golden Flame',
    'Shadow Fire',
    'Inferno Armor',
    'Crystal Water',
    'Frozen Spirit',
    'Ocean Armor',
    'Ancient Stone',
    'Golden Earth',
    'Mountain Guardian',
    'Celestial Wind',
    'Storm Spirit',
    'Sky Guardian',
  ];
  for (const name of requiredNames) {
    assert.ok(
      STORE_CATALOG.some((item) => item.name === name),
      `Missing required cosmetic armor set: ${name}`,
    );
  }
});

test('Simulated ELM top-up, purchase, insufficient funds check, equip, and inventory filter/sort work end-to-end', () => {
  let state = createInitialEconomyState();
  assert.equal(state.elmBalance, 1500);

  // Simulated top-up adds base + bonus ELM
  state = purchaseSimulatedCurrencyPackage(state, 'elm_pack_1200'); // +1200 + 150
  assert.equal(state.elmBalance, 2850);

  // Purchase Shadow Fire (1200 ELM, legendary fire) & Ancient Stone (260 ELM, common earth)
  const buy1 = purchaseCosmeticItem(state, 'skin_shadow_fire');
  assert.equal(buy1.ok, true);
  state = buy1.nextState;
  assert.equal(state.elmBalance, 1650);

  const buy2 = purchaseCosmeticItem(state, 'skin_ancient_stone');
  assert.equal(buy2.ok, true);
  state = buy2.nextState;

  // Insufficient balance check (bundle_glacial_sovereign costs 2100 ELM, remaining balance is 1390)
  const failBuy = purchaseCosmeticItem(state, 'bundle_glacial_sovereign');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.nextState.elmBalance, 1390);

  // Equip & unequip
  state = equipCosmeticItem(state, 'skin_shadow_fire');
  assert.equal(state.equipped.characterSkinId, 'skin_shadow_fire');
  state = unequipCosmeticItem(state, 'skin_shadow_fire');
  assert.equal(state.equipped.characterSkinId, null);

  // Filter by fire & sort rarity descending vs ascending
  const fireOnly = filterAndSortOwnedItems(state, 'fire', 'desc');
  assert.equal(fireOnly.length, 1);
  assert.equal(fireOnly[0].id, 'skin_shadow_fire');

  const allDesc = filterAndSortOwnedItems(state, 'all', 'desc');
  assert.equal(allDesc[0].rarity, 'legendary');
  const allAsc = filterAndSortOwnedItems(state, 'all', 'asc');
  assert.equal(allAsc[0].rarity, 'common');
});

test('Battle Pass tracks XP, unlocks Premium, claims Free/Premium rewards, and completes Daily Challenges', () => {
  let state = createInitialEconomyState();
  // Level 1 free reward can be claimed immediately (starts at 150 XP -> Level 2)
  assert.equal(getBattlePassLevel(state.battlePassXp), 2);

  // Premium reward locked before unlocking Premium Pass
  const blockedPrem = claimBattlePassReward(state, 1, 'premium');
  assert.equal(blockedPrem.ok, false);

  // Unlock Premium Pass (950 ELM)
  const premUnlock = unlockPremiumBattlePass(state);
  assert.equal(premUnlock.ok, true);
  state = premUnlock.nextState;
  assert.equal(state.elmBalance, 1500 - PREMIUM_PASS_PRICE_ELM);

  const claimFree = claimBattlePassReward(state, 1, 'free');
  assert.equal(claimFree.ok, true);
  state = claimFree.nextState;

  const claimPrem = claimBattlePassReward(state, 1, 'premium');
  assert.equal(claimPrem.ok, true);
  state = claimPrem.nextState;

  // Match progression adds XP and advances daily challenges
  const matchRes = applyMatchProgression(state, {
    victory: true,
    reason: 'ko',
    durationSeconds: 45,
    damageDealt: 1800,
    damageTaken: 400,
    abilitiesCast: 12,
    hitsLanded: 14,
    interactionsTriggered: 3,
    playerElement: 'fire',
    opponentElement: 'water',
    playerHpRemaining: 600,
    opponentHpRemaining: 0,
  });
  state = matchRes.nextState;
  assert.ok(matchRes.xpEarned > 200);

  const claimMatchChallenge = claimDailyChallenge(state, 'dc_match_1');
  assert.equal(claimMatchChallenge.ok, true);
  state = claimMatchChallenge.nextState;

  // Simulated challenge progress also claims cleanly
  state = advanceSimulatedChallengeProgress(state, 'dc_interactions_2');
  const claimSimulated = claimDailyChallenge(state, 'dc_interactions_2');
  assert.equal(claimSimulated.ok, true);
});
