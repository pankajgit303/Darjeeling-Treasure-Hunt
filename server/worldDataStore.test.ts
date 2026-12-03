import test from 'node:test';
import assert from 'node:assert/strict';
import { describeWmoWeatherCode, WorldDataStore } from './worldDataStore';
import { DestinationLocation } from '../src/types/quest';

test('WorldDataStore supports adding and deleting custom checkpoints dynamically', () => {
  const store = new WorldDataStore('/tmp/unused-world-test.json', false);
  const initialCount = store.getLocations().length;
  assert.equal(initialCount, 9);

  const customLoc: DestinationLocation = {
    id: 'observatory-hill',
    order: 10,
    name: 'Observatory Hill',
    subtitle: 'Mahakal Sanctuary Crest',
    coords: { lat: 27.0467, lng: 88.2662 },
    elevationMeters: 2130,
    checkpointRadiusMeters: 220,
    difficulty: 'Explorer',
    baseXp: 210,
    artworkVariant: 'monastery',
    historySummary: 'Sacred hilltop overlooking Chowrasta where Mahakal Temple stands.',
    culturalHighlight: 'Bells and prayer flags line the wooded crest.',
    defaultRiddles: {
      Beginner: 'Climb above Chowrasta to the sacred hill of Mahakal.',
      Explorer: 'Ancient cedar steps climb above the Mall to a temple shared by faiths.',
      Legendary: 'Between Kanchenjunga’s gaze and the Victorian Mall stands the ridge sanctuary.',
    },
    defaultHints: ['Directly above Chowrasta.', 'Home to Mahakal Temple.', 'Called Observatory Hill.'],
    stampCode: 'DQ26-OBSHILL',
    qrSecretToken: 'DQ26-OBSHILL',
  };

  store.upsertLocation(customLoc);
  assert.equal(store.getLocations().length, 10);

  const target = store.getLocationTarget('observatory-hill');
  assert.ok(target);
  assert.equal(target.canonicalName, 'Observatory Hill');
  assert.ok(target.acceptedAliases.includes('observatory hill'));

  store.deleteLocation('observatory-hill');
  assert.equal(store.getLocations().length, 9);
  assert.equal(store.getLocationTarget('observatory-hill'), undefined);

  store.upsertLocation(customLoc);
  assert.equal(store.getLocations().length, 10);
  const cleared = store.clearCustomLocations();
  assert.equal(cleared.length, 9);
  assert.equal(store.getLocationTarget('observatory-hill'), undefined);

  const replaced = store.replaceLocations([customLoc, ...cleared]);
  assert.equal(replaced.length, 10);
  assert.ok(store.getLocationTarget('observatory-hill'));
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
  assert.match(team.code, /^DARJ-\d{4}$/);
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
