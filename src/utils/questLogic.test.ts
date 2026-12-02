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
  scoreAnswerMatch,
} from './questLogic';

test('Haversine distance computes realistic Darjeeling separation', () => {
  const ghum = { lat: 27.0079, lng: 88.2435 };
  const batasia = { lat: 27.0168, lng: 88.2454 };
  const dist = calculateDistanceMeters(ghum, batasia);
  assert.ok(dist > 900 && dist < 1150, `Expected ~1000m, got ${dist}`);
});

test('Checkpoint radius check validates arrival accurately', () => {
  const batasia = { lat: 27.0168, lng: 88.2454 };
  const near = { lat: 27.0172, lng: 88.2456 };
  const far = { lat: 27.0439, lng: 88.2665 };
  assert.equal(isWithinCheckpointRadius(near, batasia, 220).within, true);
  assert.equal(isWithinCheckpointRadius(far, batasia, 220).within, false);
});

test('XP and level curve scale with difficulty and hint usage', () => {
  assert.equal(calculateLevelFromXp(0), 1);
  assert.equal(calculateLevelFromXp(100), 2);
  assert.equal(calculateLevelFromXp(400), 3);

  const beginnerNoHints = computeRewardXp(200, 'Beginner', 0, 1);
  const legendaryNoHints = computeRewardXp(200, 'Legendary', 0, 1);
  const beginnerTwoHints = computeRewardXp(200, 'Beginner', 2, 1);

  assert.equal(beginnerNoHints, 200);
  assert.equal(legendaryNoHints, 450);
  assert.ok(beginnerTwoHints < beginnerNoHints);
});

test('Completion percentage clamps cleanly between 0 and 100', () => {
  assert.equal(computeCompletionPercent(0, 9), 0);
  assert.equal(computeCompletionPercent(3, 9), 33);
  assert.equal(computeCompletionPercent(9, 9), 100);
  assert.equal(computeCompletionPercent(12, 9), 100);
});

test('Answer normalization and matching handles punctuation and aliases', () => {
  assert.equal(normalizeAnswer('Batasia Loop!! '), 'batasia loop');
  assert.equal(scoreAnswerMatch('Batasia Loop', ['batasia loop', 'batasia']), true);
  assert.equal(scoreAnswerMatch('It is the Ghum Monastery!', ['yiga choeling', 'ghum monastery']), true);
  assert.equal(scoreAnswerMatch('hi', ['tiger hill']), false);
  assert.equal(scoreAnswerMatch('Chowrasta Mall', ['batasia loop']), false);
});

test('Passport ID generation is deterministic and well-formed', () => {
  const id1 = generatePassportId('explorer-123');
  const id2 = generatePassportId('explorer-123');
  assert.equal(id1, id2);
  assert.match(id1, /^GHUM26-\d{6}$/);
});

test('Suspicious GPS jump detector catches unrealistic teleport speeds', () => {
  const tigerHill = { lat: 26.9949, lng: 88.2827 };
  const rockGarden = { lat: 27.0298, lng: 88.2345 };
  const fastJump = detectSuspiciousJump(tigerHill, rockGarden, 10);
  const normalWalk = detectSuspiciousJump(tigerHill, rockGarden, 7200);
  assert.equal(fastJump.suspicious, true);
  assert.equal(normalWalk.suspicious, false);
});
