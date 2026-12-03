import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WELCOME_CREDITS,
  buildCluePurchaseTxId,
  buildDailyBonusTxId,
  buildMysteryRewardTxId,
  buildWelcomeTxId,
  evaluateMysteryCreditEligibility,
  evaluateWelcomeBonusClaimEligibility,
  evaluateWelcomeCreditsForProfile,
  getIstDateKey,
  isValidVerificationMethodForMysteryCredits,
} from './creditSystem';

test('new user starts with 0 credits on signup and can claim 50 welcome credits only once', () => {
  assert.equal(WELCOME_CREDITS, 50);
  assert.equal(buildWelcomeTxId(), 'welcome_bonus');

  const firstTime = evaluateWelcomeCreditsForProfile({
    userExists: false,
    welcomeTxExists: false,
  });
  assert.deepEqual(firstTime, {
    grantWelcomeCredits: false,
    initialXp: 0,
    welcomeBonusClaimed: false,
  });

  const eligibleClaim = evaluateWelcomeBonusClaimEligibility({
    isSignedIn: true,
    isGuest: false,
    userExists: true,
    welcomeTxExists: false,
    welcomeBonusClaimedField: false,
  });
  assert.deepEqual(eligibleClaim, { eligible: true, awardCredits: 50 });

  const duplicateClaimAfterTx = evaluateWelcomeBonusClaimEligibility({
    isSignedIn: true,
    isGuest: false,
    userExists: true,
    welcomeTxExists: true,
    welcomeBonusClaimedField: true,
  });
  assert.equal(duplicateClaimAfterTx.eligible, false);
  assert.equal(duplicateClaimAfterTx.awardCredits, 0);

  const returningUser = evaluateWelcomeCreditsForProfile({
    userExists: true,
    welcomeTxExists: true,
    welcomeBonusClaimedField: true,
  });
  assert.deepEqual(returningUser, {
    grantWelcomeCredits: false,
    initialXp: 0,
    welcomeBonusClaimed: true,
  });

  const legacyExistingUser = evaluateWelcomeCreditsForProfile({
    userExists: true,
    welcomeTxExists: false,
  });
  assert.deepEqual(legacyExistingUser, {
    grantWelcomeCredits: false,
    initialXp: 0,
    welcomeBonusClaimed: true,
  });

  const guestBlocked = evaluateWelcomeBonusClaimEligibility({
    isSignedIn: true,
    isGuest: true,
    userExists: true,
    welcomeTxExists: false,
    welcomeBonusClaimedField: false,
  });
  assert.equal(guestBlocked.eligible, false);
});

test('riddle solving is never eligible for mystery credits while on-site QR and photo verification are', () => {
  assert.equal(isValidVerificationMethodForMysteryCredits('riddle'), false);
  assert.equal(isValidVerificationMethodForMysteryCredits('qr'), true);
  assert.equal(isValidVerificationMethodForMysteryCredits('scanner+gps'), true);

  const riddleAttempt = evaluateMysteryCreditEligibility({
    locationId: 'batasia-loop',
    method: 'riddle',
    unlockedLocationIds: [],
    distanceMeters: 10,
    verified: true,
  });
  assert.equal(riddleAttempt.eligible, false);
  if (!riddleAttempt.eligible) {
    assert.equal(riddleAttempt.code, 'INVALID_METHOD');
  }

  const farQrAttempt = evaluateMysteryCreditEligibility({
    locationId: 'batasia-loop',
    method: 'qr',
    unlockedLocationIds: [],
    distanceMeters: 145,
    maxRadiusMeters: 100,
    verified: true,
  });
  assert.equal(farQrAttempt.eligible, false);
  if (!farQrAttempt.eligible) {
    assert.equal(farQrAttempt.code, 'OUTSIDE_GEOFENCE');
  }

  const validQrAttempt = evaluateMysteryCreditEligibility({
    locationId: 'batasia-loop',
    method: 'qr',
    unlockedLocationIds: [],
    distanceMeters: 42,
    maxRadiusMeters: 100,
    verified: true,
  });
  assert.deepEqual(validQrAttempt, { eligible: true });

  const validPhotoAttempt = evaluateMysteryCreditEligibility({
    locationId: 'tiger-hill',
    method: 'scanner+gps',
    unlockedLocationIds: ['batasia-loop'],
    distanceMeters: 85,
    maxRadiusMeters: 100,
    verified: true,
  });
  assert.deepEqual(validPhotoAttempt, { eligible: true });
});

test('duplicate rewards are blocked across QR and photo verification for the same mystery', () => {
  const duplicatePhotoAfterQr = evaluateMysteryCreditEligibility({
    locationId: 'ghum-railway-station',
    method: 'scanner+gps',
    unlockedLocationIds: ['ghum-railway-station'],
    distanceMeters: 12,
    maxRadiusMeters: 100,
    verified: true,
  });
  assert.equal(duplicatePhotoAfterQr.eligible, false);
  if (!duplicatePhotoAfterQr.eligible) {
    assert.equal(duplicatePhotoAfterQr.code, 'DUPLICATE_REWARD');
  }

  const duplicateQrAfterPhoto = evaluateMysteryCreditEligibility({
    locationId: 'ghum-railway-station',
    method: 'qr',
    unlockedLocationIds: ['ghum-railway-station'],
    distanceMeters: 12,
    maxRadiusMeters: 100,
    verified: true,
  });
  assert.equal(duplicateQrAfterPhoto.eligible, false);
  if (!duplicateQrAfterPhoto.eligible) {
    assert.equal(duplicateQrAfterPhoto.code, 'DUPLICATE_REWARD');
  }
});

test('deterministic transaction IDs and IST date key format cleanly', () => {
  assert.equal(buildMysteryRewardTxId('batasia-loop'), 'mystery_batasia-loop');
  assert.equal(buildCluePurchaseTxId('batasia-loop', 2), 'clue_batasia-loop_clue_2');
  const istKey = getIstDateKey(new Date('2026-12-03T18:45:00.000Z'));
  assert.equal(istKey, '2026-12-04');
  assert.equal(
    buildDailyBonusTxId(istKey, 'daily-scanner'),
    'daily_2026-12-04_daily-scanner'
  );
});
