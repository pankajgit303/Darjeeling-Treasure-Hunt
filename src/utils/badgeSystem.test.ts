import test from 'node:test';
import assert from 'node:assert/strict';
import { PassportStamp, PlayerProfile } from '../types/quest';
import { evaluateLevelBadges } from './badgeSystem';

const basePlayer: PlayerProfile = {
  uid: 'explorer-test',
  username: 'Tenzing Norgay',
  email: 'tenzing@example.com',
  avatarUrl: '',
  passportId: 'GHUM26-771234',
  xp: 0,
  level: 1,
  streakDays: 1,
  adventureMode: 'Expedition Challenge',
  difficulty: 'Explorer',
  language: 'en',
  isDemo: false,
  isAdmin: false,
};

function makeStamp(idx: number): PassportStamp {
  return {
    locationId: `loc-${idx}`,
    locationName: `Landmark ${idx}`,
    stampCode: `CODE-0${idx}`,
    unlockedAt: `2026-12-0${Math.min(9, idx)}T08:00:00.000Z`,
    xpAwarded: 200,
    method: 'scanner+gps',
    elevationMeters: 2100,
  };
}

test('Level-wise digital badges unlock progressively based on level and stamps', () => {
  const initial = evaluateLevelBadges(basePlayer, [], 9);
  assert.equal(initial.filter((b) => b.earned).length, 0);
  assert.equal(initial[0].recipientName, 'Tenzing Norgay');

  const afterTwoStamps = evaluateLevelBadges(
    { ...basePlayer, xp: 450, level: 3 },
    [makeStamp(1), makeStamp(2)],
    9
  );
  assert.equal(afterTwoStamps[0].earned, true); // Level 1 Completed
  assert.equal(afterTwoStamps[1].earned, true); // Level 2 Completed (level 3 >= 3)
  assert.equal(afterTwoStamps[2].earned, false);
  assert.equal(afterTwoStamps[0].completedLevel, 1);
  assert.equal(afterTwoStamps[1].completedLevel, 2);

  const allNine = evaluateLevelBadges(
    { ...basePlayer, xp: 2600, level: 6 },
    Array.from({ length: 9 }, (_, i) => makeStamp(i + 1)),
    9
  );
  assert.equal(allNine.filter((b) => b.earned).length, 5);
  assert.equal(allNine[4].achievementTitle, 'Himalayan Grandmaster');
});
