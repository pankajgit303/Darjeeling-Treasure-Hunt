import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistanceMeters,
  calculateLevelFromXp,
  computeCompletionPercent,
  computeRewardXp,
  detectSuspiciousJump,
  generatePassportId,
  isWithinCheckpointRadius,
  normalizeAnswer,
  normalizeDifficulty,
  scoreAnswerMatch,
} from './questLogic';

test('Haversine distance computes realistic Darjeeling separation', () => {
  const ghum = { lat: 27.0079, lng: 88.2435 };
  const batasia = { lat: 27.0168, lng: 88.2454 };
  const dist = calculateDistanceMeters(ghum, batasia);
  assert.ok(dist > 900 && dist < 1150, `Expected ~1000m, got ${dist}`);
});

test('100m Checkpoint radius check validates arrival accurately', () => {
  const batasia = { lat: 27.0168, lng: 88.2454 };
  const near = { lat: 27.0172, lng: 88.2456 }; // ~49m away
  const far = { lat: 27.0185, lng: 88.2465 }; // ~218m away
  assert.equal(isWithinCheckpointRadius(near, batasia, 100).within, true);
  assert.equal(isWithinCheckpointRadius(far, batasia, 100).within, false);
});

test('Credits and level curve scale with Easy, Hard, Extreme difficulty and hint usage', () => {
  assert.equal(calculateLevelFromXp(0), 1);
  assert.equal(calculateLevelFromXp(100), 2);
  assert.equal(calculateLevelFromXp(400), 3);

  assert.equal(normalizeDifficulty('Beginner'), 'Easy');
  assert.equal(normalizeDifficulty('Explorer'), 'Hard');
  assert.equal(normalizeDifficulty('Legendary'), 'Extreme');

  const easyNoHints = computeRewardXp(200, 'Easy', 0, 1);
  const hardNoHints = computeRewardXp(200, 'Hard', 0, 1);
  const extremeNoHints = computeRewardXp(200, 'Extreme', 0, 1);
  const easyTwoHints = computeRewardXp(200, 'Easy', 2, 1);

  assert.equal(easyNoHints, 200);
  assert.equal(hardNoHints, 300);
  assert.equal(extremeNoHints, 450);
  assert.ok(easyTwoHints < easyNoHints);
});

test('Completion percentage clamps cleanly across 20 mysteries', () => {
  assert.equal(computeCompletionPercent(0, 20), 0);
  assert.equal(computeCompletionPercent(7, 20), 35);
  assert.equal(computeCompletionPercent(20, 20), 100);
  assert.equal(computeCompletionPercent(24, 20), 100);
});

test('Answer normalization and matching handles punctuation and aliases', () => {
  assert.equal(normalizeAnswer('Batasia Loop!! '), 'batasia loop');
  assert.equal(scoreAnswerMatch('Batasia Loop', ['batasia loop', 'batasia']), true);
  assert.equal(scoreAnswerMatch('It is the Ghum Monastery!', ['yiga choeling', 'ghum monastery']), true);
  assert.equal(scoreAnswerMatch('hi', ['tiger hill']), false);
  assert.equal(scoreAnswerMatch('Chowrasta Mall', ['batasia loop']), false);
});

test('Passport ID generation is deterministic with CLD26 prefix', () => {
  const id1 = generatePassportId('explorer-123');
  const id2 = generatePassportId('explorer-123');
  assert.equal(id1, id2);
  assert.match(id1, /^CLD26-\d{6}$/);
});

test('Suspicious GPS jump detector catches unrealistic teleport speeds', () => {
  const tigerHill = { lat: 26.9949, lng: 88.2827 };
  const rockGarden = { lat: 27.0298, lng: 88.2345 };
  const fastJump = detectSuspiciousJump(tigerHill, rockGarden, 10);
  const normalWalk = detectSuspiciousJump(tigerHill, rockGarden, 7200);
  assert.equal(fastJump.suspicious, true);
  assert.equal(normalWalk.suspicious, false);
});
