import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { describeWmoWeatherCode, WorldDataStore } from './worldDataStore';
import { DestinationLocation } from '../src/types/quest';

test('WorldDataStore seeds 20 mysteries, prevents duplicate claims, and manages custom checkpoints', () => {
  const store = new WorldDataStore('/tmp/unused-world-test.json', false);
  const initialCount = store.getLocations().length;
  assert.equal(initialCount, 20);

  // Duplicate reward claim guard
  assert.equal(store.hasClaimedCheckpoint('uid-1', 'batasia-loop'), false);
  store.markClaimedCheckpoint('uid-1', 'batasia-loop');
  assert.equal(store.hasClaimedCheckpoint('uid-1', 'batasia-loop'), true);

  const customLoc: DestinationLocation = {
    id: 'test-ridge-overlook',
    order: 21,
    name: 'Test Ridge Overlook',
    subtitle: 'Mountain Ridge Sanctuary',
    coords: { lat: 27.0467, lng: 88.2662 },
    elevationMeters: 2130,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 210,
    artworkVariant: 'monastery',
    historySummary: 'Sacred hilltop overlooking Chowrasta.',
    culturalHighlight: 'Bells and prayer flags line the wooded crest.',
    defaultRiddles: {
      Easy: 'Climb above Chowrasta to the misty ridge.',
      Hard: 'Ancient cedar steps climb above the Mall to a temple shared by faiths.',
      Extreme: 'Between Kanchenjunga’s gaze and the Victorian Mall stands the ridge sanctuary.',
    },
    defaultHints: ['Directly above Chowrasta.', 'Quiet wooded crest.', 'Look north toward the snow peaks.'],
    stampCode: 'CLD26-TESTRIDGE',
    qrSecretToken: 'CLD26-TESTRIDGE',
  };

  store.upsertLocation(customLoc);
  assert.equal(store.getLocations().length, 21);

  const target = store.getLocationTarget('test-ridge-overlook');
  assert.ok(target);
  assert.equal(target.canonicalName, 'Test Ridge Overlook');
  assert.ok(target.acceptedAliases.includes('test ridge overlook'));

  store.deleteLocation('test-ridge-overlook');
  assert.equal(store.getLocations().length, 20);
  assert.equal(store.getLocationTarget('test-ridge-overlook'), undefined);

  store.upsertLocation(customLoc);
  assert.equal(store.getLocations().length, 21);
  const cleared = store.clearCustomLocations();
  assert.equal(cleared.length, 20);
  assert.equal(store.getLocationTarget('test-ridge-overlook'), undefined);

  const replaced = store.replaceLocations([customLoc, ...cleared]);
  assert.equal(replaced.length, 21);
  assert.ok(store.getLocationTarget('test-ridge-overlook'));
});

test('WorldDataStore detects rapid submission bursts and logs flagged entries', () => {
  const store = new WorldDataStore('/tmp/unused-burst-test.json', false);
  const actor = 'player-123';
  const baseTime = 1_700_000_000_000;

  for (let i = 0; i < 5; i += 1) {
    assert.equal(store.recordRapidAttemptAndCheckBurst(actor, baseTime + i * 500), false);
  }
  assert.equal(store.recordRapidAttemptAndCheckBurst(actor, baseTime + 2600), true);

  const logged = store.recordSubmissionLog({
    username: 'test_explorer',
    locationName: 'Batasia Loop',
    reason: 'Rapid verification burst',
    speedKmh: 0,
    status: 'flagged',
  });
  assert.equal(logged.status, 'flagged');
  assert.equal(store.getSubmissions().length, 1);

  store.resolveSubmissionLog(logged.id);
  assert.equal(store.getSubmissions()[0].status, 'cleared');
});

test('WorldDataStore creates teams and allows joining by invite code', () => {
  const store = new WorldDataStore('/tmp/unused-team-test.json', false);
  const team = store.createTeam('Kanchenjunga Scouts', 'Asha', 250);
  assert.match(team.code, /^CLD-\d{4}$/);
  assert.deepEqual(team.members, ['Asha']);
  assert.equal(team.totalXp, 250);

  const joined = store.joinTeamByCode(team.code, 'Bikram', 180);
  assert.ok(joined);
  assert.deepEqual(joined.members, ['Asha', 'Bikram']);
  assert.equal(joined.totalXp, 430);
});

test('describeWmoWeatherCode maps mountain weather codes cleanly', () => {
  assert.equal(describeWmoWeatherCode(0), 'Clear Himalayan Sky');
  assert.equal(describeWmoWeatherCode(45), 'Dense Valley Fog');
  assert.equal(describeWmoWeatherCode(63), 'Hill Rain');
});

test('WorldDataStore upgrades legacy default coordinates to exact OSM coordinates while preserving custom edits', async () => {
  const { DARJEELING_LOCATIONS } = await import('../src/data/darjeelingLocations');
  const tmpPath = path.join(os.tmpdir(), `world-migrate-test-${Date.now()}.json`);
  const persistedLocations = DARJEELING_LOCATIONS.map((loc) => {
    if (loc.id === 'ghum-railway-station') {
      return {
        ...loc,
        coords: { lat: 27.0079, lng: 88.2435 },
        stampCode: 'DHR-2258-GHUM',
        qrSecretToken: 'DQ26-GHUM-STATION',
      };
    }
    if (loc.id === 'batasia-loop') {
      return {
        ...loc,
        name: 'Batasia Loop Custom',
        coords: { lat: 27.0205, lng: 88.2505 },
      };
    }
    return loc;
  });

  fs.writeFileSync(
    tmpPath,
    JSON.stringify({
      locations: persistedLocations,
      events: [],
      leaderboard: [],
      teams: [],
      submissions: [],
      claimedCheckpoints: {},
    }),
    'utf-8'
  );

  try {
    const store = new WorldDataStore(tmpPath, true);
    const ghum = store.getLocations().find((l) => l.id === 'ghum-railway-station');
    const batasia = store.getLocations().find((l) => l.id === 'batasia-loop');
    assert.deepEqual(ghum?.coords, { lat: 27.0084, lng: 88.2536 });
    assert.equal(ghum?.stampCode, 'CLD-01-2258M');
    assert.deepEqual(batasia?.coords, { lat: 27.0205, lng: 88.2505 });
  } finally {
    fs.unlinkSync(tmpPath);
  }
});

test('WorldDataStore.resetAllUsers clears leaderboard, teams, submissions, and claimed checkpoints while preserving locations and events', () => {
  const store = new WorldDataStore('/tmp/unused-reset-users-test.json', false);
  store.upsertLeaderboardEntry({
    uid: 'user-reset-1',
    username: 'Tenzing',
    xp: 240,
    level: 2,
    stampsCount: 1,
    mode: 'Expedition Challenge',
  });
  store.createTeam('Mist Walkers', 'Tenzing', 240);
  store.markClaimedCheckpoint('user-reset-1', 'batasia-loop');
  store.recordSubmissionLog({
    username: 'Tenzing',
    locationName: 'Batasia Loop',
    reason: 'Test log',
    speedKmh: 0,
    status: 'flagged',
  });

  const summary = store.resetAllUsers();
  assert.equal(summary.clearedLeaderboard, 1);
  assert.equal(summary.clearedTeams, 1);
  assert.equal(summary.clearedSubmissions, 1);
  assert.equal(summary.clearedClaimedAccounts, 1);

  assert.deepEqual(store.getLeaderboard(), []);
  assert.deepEqual(store.getSubmissions(), []);
  assert.equal(store.hasClaimedCheckpoint('user-reset-1', 'batasia-loop'), false);
  assert.equal(store.getLocations().length, 20);
  assert.ok(store.getEvents().length >= 3);
});
