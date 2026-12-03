import test from 'node:test';
import assert from 'node:assert/strict';
import { PassportStamp, PlayerProfile } from '../types/quest';
import { evaluateCompletionCertificate, evaluateLevelBadges } from './badgeSystem';

const basePlayer: PlayerProfile = {
  uid: 'explorer-test',
  username: 'Tenzing Norgay',
  email: 'tenzing@example.com',
  avatarUrl: '',
  passportId: 'CLD26-771234',
  xp: 0,
  level: 1,
  streakDays: 1,
  adventureMode: 'Expedition Challenge',
  difficulty: 'Hard',
  language: 'en',
  isAdmin: false,
};

function makeStamp(idx: number): PassportStamp {
  const day = String(Math.min(28, idx)).padStart(2, '0');
  return {
    locationId: `loc-${idx}`,
    locationName: `Landmark ${idx}`,
    stampCode: `CLD-${idx}`,
    unlockedAt: `2026-12-${day}T08:00:00.000Z`,
    xpAwarded: 200,
    method: 'scanner+gps',
    elevationMeters: 2100,
  };
}

test('Six Cloudspire badges unlock automatically at 1, 3, 7, 11, 15, and 20 verified mysteries', () => {
  const initial = evaluateLevelBadges(basePlayer, [], 20);
  assert.equal(initial.length, 6);
  assert.equal(initial.filter((b) => b.earned).length, 0);
  assert.equal(initial[0].recipientName, 'Tenzing Norgay');
  assert.deepEqual(
    initial.map((b) => b.achievementTitle),
    [
      'First Step',
      'Explorer',
      'Adventure Seeker',
      'Master Explorer',
      'Legendary Explorer',
      'Ultimate Cloudspire Champion',
    ]
  );
  assert.deepEqual(
    initial.map((b) => b.requiredStamps),
    [1, 3, 7, 11, 15, 20]
  );

  const afterThree = evaluateLevelBadges(
    { ...basePlayer, xp: 600, level: 3 },
    [makeStamp(1), makeStamp(2), makeStamp(3)],
    20
  );
  assert.equal(afterThree[0].earned, true); // First Step (1)
  assert.equal(afterThree[1].earned, true); // Explorer (3)
  assert.equal(afterThree[2].earned, false); // Adventure Seeker (7)

  const afterFifteen = evaluateLevelBadges(
    { ...basePlayer, xp: 3400, level: 6 },
    Array.from({ length: 15 }, (_, i) => makeStamp(i + 1)),
    20
  );
  assert.equal(afterFifteen.filter((b) => b.earned).length, 5);
  assert.equal(afterFifteen[5].earned, false);
  assert.equal(afterFifteen[5].isFinalBadge, true);

  const allTwentyStamps = Array.from({ length: 20 }, (_, i) => makeStamp(i + 1));
  const allTwenty = evaluateLevelBadges(
    { ...basePlayer, xp: 4800, level: 7 },
    allTwentyStamps,
    20
  );
  assert.equal(allTwenty.filter((b) => b.earned).length, 6);
  assert.equal(allTwenty[5].achievementTitle, 'Ultimate Cloudspire Champion');
  assert.equal(allTwenty[5].earned, true);

  const lockedCert = evaluateCompletionCertificate(basePlayer, allTwentyStamps.slice(0, 19), 20);
  assert.equal(lockedCert.unlocked, false);

  const cert = evaluateCompletionCertificate(
    { ...basePlayer, xp: 4800 },
    allTwentyStamps,
    20
  );
  assert.equal(cert.unlocked, true);
  assert.equal(cert.recipientName, 'Tenzing Norgay');
  assert.equal(cert.completedCount, 20);
  assert.equal(cert.totalCredits, 4800);
  assert.ok(cert.completionDateIso);
});
