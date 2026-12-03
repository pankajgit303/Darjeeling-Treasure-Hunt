import assert from 'node:assert/strict';
import test from 'node:test';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
import {
  buildClueDocId,
  CLUE_COST_CREDITS,
  getClueText,
  isClueUnlocked,
  validateCluePurchase,
} from './clueCredits';

test('validateCluePurchase deducts 10 credits when balance is sufficient and clue is locked', () => {
  const res = validateCluePurchase({
    currentXp: 25,
    unlockedClues: {},
    locationId: 'ghum-railway-station',
    clueNumber: 1,
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.nextXp, 25 - CLUE_COST_CREDITS);
    assert.deepEqual(res.nextUnlockedForLocation, [1]);
  }
});

test('validateCluePurchase blocks duplicate purchases without deducting credits', () => {
  const res = validateCluePurchase({
    currentXp: 100,
    unlockedClues: { 'ghum-railway-station': [1, 2] },
    locationId: 'ghum-railway-station',
    clueNumber: 2,
  });

  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.code, 'ALREADY_UNLOCKED');
  }
});

test('validateCluePurchase blocks purchase when credits are below 10', () => {
  const res = validateCluePurchase({
    currentXp: 9,
    unlockedClues: {},
    locationId: 'batasia-loop',
    clueNumber: 3,
  });

  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.code, 'INSUFFICIENT_CREDITS');
  }
});

test('validateCluePurchase rejects out-of-range clue numbers and preserves order', () => {
  const invalid = validateCluePurchase({
    currentXp: 50,
    unlockedClues: {},
    locationId: 'batasia-loop',
    clueNumber: 4,
  });
  assert.equal(invalid.ok, false);

  const third = validateCluePurchase({
    currentXp: 50,
    unlockedClues: { 'batasia-loop': [3] },
    locationId: 'batasia-loop',
    clueNumber: 1,
  });
  assert.equal(third.ok, true);
  if (third.ok) {
    assert.deepEqual(third.nextUnlockedForLocation, [1, 3]);
    assert.equal(third.nextXp, 40);
  }
});

test('buildClueDocId, isClueUnlocked, and getClueText behave deterministically', () => {
  assert.equal(buildClueDocId('ghum-railway-station', 2), 'ghum-railway-station_clue_2');
  assert.equal(
    isClueUnlocked({ 'ghum-railway-station': [1, 3] }, 'ghum-railway-station', 1),
    true
  );
  assert.equal(
    isClueUnlocked({ 'ghum-railway-station': [1, 3] }, 'ghum-railway-station', 2),
    false
  );

  const ghum = DARJEELING_LOCATIONS[0];
  assert.equal(getClueText(ghum, 1), ghum.defaultHints[0]);
  assert.equal(getClueText(ghum, 2), ghum.defaultHints[1]);
  assert.equal(getClueText(ghum, 3), ghum.defaultHints[2]);
});
