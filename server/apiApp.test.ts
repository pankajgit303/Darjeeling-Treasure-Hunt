import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApiApp } from './apiApp.js';
import vercelHandler from '../api/index.js';

test('createApiApp and Vercel api/index handler serve 20 mysteries and enforce 100m GPS + duplicate protection', async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = '1';
  try {
    const app = createApiApp();
    assert.ok(app, 'createApiApp should return Express app');

    const srv = http.createServer((req, res) => {
      return vercelHandler(req, res);
    });
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const addr = srv.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const healthRes = await fetch(`${baseUrl}/api/index`);
      assert.equal(healthRes.status, 200);
      const healthJson = (await healthRes.json()) as { ok: boolean; locationsCount: number };
      assert.equal(healthJson.ok, true);
      assert.ok(healthJson.locationsCount >= 20, `Expected >= 20 mysteries, got ${healthJson.locationsCount}`);

      const locRes = await fetch(`${baseUrl}/api/index?__vercel_path=locations`);
      assert.equal(locRes.status, 200);
      const locJson = (await locRes.json()) as {
        locations: Array<{ id: string; name?: string; checkpointRadiusMeters: number }>;
      };
      assert.ok(Array.isArray(locJson.locations) && locJson.locations.length >= 20);
      assert.ok(locJson.locations.every((l) => l.checkpointRadiusMeters <= 100));

      const evtRes = await fetch(`${baseUrl}/api/index?__vercel_path=events`);
      assert.equal(evtRes.status, 200);

      const lbRes = await fetch(`${baseUrl}/api/index?__vercel_path=leaderboard`);
      assert.equal(lbRes.status, 200);

      const flaggedRes = await fetch(`${baseUrl}/api/index?__vercel_path=submissions/flagged`);
      assert.equal(flaggedRes.status, 200);

      // Riddle solve unlocks destination metadata without awarding completion credits
      const solveRes = await fetch(`${baseUrl}/api/index?__vercel_path=riddles/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'batasia-loop',
          answer: 'Batasia Loop',
          difficulty: 'Hard',
          username: 'TestExplorer',
        }),
      });
      assert.equal(solveRes.status, 200);
      const solveJson = (await solveRes.json()) as {
        correct: boolean;
        riddleDecoded: boolean;
        xpAwarded: number;
      };
      assert.equal(solveJson.correct, true);
      assert.equal(solveJson.riddleDecoded, true);
      assert.equal(solveJson.xpAwarded, 0);

      // Verify real-world GPS enforcement (no demoMode or remotePreview bypasses)
      const noGpsVerifyRes = await fetch(`${baseUrl}/api/index?__vercel_path=checkpoints/verify-gps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'batasia-loop',
          remotePreview: true,
          demoMode: true,
        }),
      });
      assert.equal(noGpsVerifyRes.status, 400);

      // Canonical Ghum Station plaque QR should work inside 100m and return 403 outside 100m
      const ghumQrFarRes = await fetch(`${baseUrl}/api/index?__vercel_path=checkpoints/verify-gps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'ghum-railway-station',
          qrToken: '{"locationId":"ghum-railway-station","qrToken":"CLD26-GHUM-STATION"}',
          playerCoords: { lat: 27.05, lng: 88.26 },
        }),
      });
      assert.equal(ghumQrFarRes.status, 403);
      const ghumQrFarJson = (await ghumQrFarRes.json()) as { verified: boolean; error?: string };
      assert.equal(ghumQrFarJson.verified, false);
      assert.match(ghumQrFarJson.error || '', /QR matched, but your GPS is/i);

      const qrTestUid = `qr-test-user-${Date.now()}`;
      const ghumQrNearRes = await fetch(`${baseUrl}/api/index?__vercel_path=checkpoints/verify-gps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'ghum-railway-station',
          qrToken: '{"locationId":"ghum-railway-station","qrToken":"CLD26-GHUM-STATION"}',
          playerCoords: { lat: 27.0084, lng: 88.2536 },
          uid: qrTestUid,
          difficulty: 'Easy',
        }),
      });
      assert.equal(ghumQrNearRes.status, 200);
      const ghumQrNearJson = (await ghumQrNearRes.json()) as {
        verified: boolean;
        checkpointUnlocked: boolean;
        xpAwarded: number;
        method: string;
      };
      assert.equal(ghumQrNearJson.verified, true);
      assert.equal(ghumQrNearJson.checkpointUnlocked, true);
      assert.equal(ghumQrNearJson.method, 'qr');
      assert.ok(ghumQrNearJson.xpAwarded > 0, 'Expected QR verification within 100m to award mystery credits');

      // Duplicate QR claim for the same user & mystery must be blocked with 409
      const dupQrRes = await fetch(`${baseUrl}/api/index?__vercel_path=checkpoints/verify-gps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'ghum-railway-station',
          qrToken: '{"locationId":"ghum-railway-station","qrToken":"CLD26-GHUM-STATION"}',
          playerCoords: { lat: 27.0084, lng: 88.2536 },
          uid: qrTestUid,
        }),
      });
      assert.equal(dupQrRes.status, 409);
      const dupQrJson = (await dupQrRes.json()) as { duplicateReward: boolean; xpAwarded: number };
      assert.equal(dupQrJson.duplicateReward, true);
      assert.equal(dupQrJson.xpAwarded, 0);

      // Duplicate Photo claim after QR claim for the same user & mystery must also be blocked with 409
      const dupPhotoAfterQrRes = await fetch(`${baseUrl}/api/index?__vercel_path=landmarks/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'ghum-railway-station',
          imageBase64: 'data:image/jpeg;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
          playerCoords: { lat: 27.0084, lng: 88.2536 },
          uid: qrTestUid,
        }),
      });
      assert.equal(dupPhotoAfterQrRes.status, 409);
      const dupPhotoAfterQrJson = (await dupPhotoAfterQrRes.json()) as {
        duplicateReward: boolean;
        xpAwarded: number;
      };
      assert.equal(dupPhotoAfterQrJson.duplicateReward, true);
      assert.equal(dupPhotoAfterQrJson.xpAwarded, 0);

      // Invalid QR token must fail with 400 even when inside 100m
      const badQrNearRes = await fetch(`${baseUrl}/api/index?__vercel_path=checkpoints/verify-gps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'ghum-railway-station',
          qrToken: 'CLD26-NOT-REAL',
          playerCoords: { lat: 27.0084, lng: 88.2536 },
        }),
      });
      assert.equal(badQrNearRes.status, 400);
      const badQrNearJson = (await badQrNearRes.json()) as { verified: boolean; error?: string };
      assert.equal(badQrNearJson.verified, false);
      assert.ok(badQrNearJson.error);

      // Outside 100m geofence must reject photo scan with 403
      const outside100mScanRes = await fetch(`${baseUrl}/api/index?__vercel_path=landmarks/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'batasia-loop',
          imageBase64: 'data:image/jpeg;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
          playerCoords: { lat: 27.0188, lng: 88.2454 }, // ~220m away -> outside 100m
          remotePreview: true,
          demoMode: true,
        }),
      });
      assert.equal(outside100mScanRes.status, 403);
      const farScanJson = (await outside100mScanRes.json()) as {
        checkpointUnlocked: boolean;
        gpsVerified: boolean;
        requiredRadiusMeters: number;
      };
      assert.equal(farScanJson.checkpointUnlocked, false);
      assert.equal(farScanJson.gpsVerified, false);
      assert.equal(farScanJson.requiredRadiusMeters, 100);

      // Reset all users via API and verify leaderboard & claimed checkpoints are cleared
      const resetRes = await fetch(`${baseUrl}/api/index?__vercel_path=admin/reset-users`, {
        method: 'POST',
      });
      assert.equal(resetRes.status, 200);
      const resetJson = (await resetRes.json()) as {
        ok: boolean;
        leaderboard: unknown[];
        logs: unknown[];
      };
      assert.equal(resetJson.ok, true);
      assert.deepEqual(resetJson.leaderboard, []);
      assert.deepEqual(resetJson.logs, []);

      const lbAfterResetRes = await fetch(`${baseUrl}/api/index?__vercel_path=leaderboard`);
      assert.equal(lbAfterResetRes.status, 200);
      const lbAfterResetJson = (await lbAfterResetRes.json()) as { leaderboard: unknown[] };
      assert.deepEqual(lbAfterResetJson.leaderboard, []);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  } finally {
    if (prevVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = prevVercel;
    }
  }
});

test('getConfiguredGeminiKeys collects, trims, deduplicates keys and ignores placeholder', async () => {
  const { getConfiguredGeminiKeys } = await import('./apiApp.js');
  const envKeys = [
    'GEMINI_API_KEY',
    'GEMINI_API_KEYS',
    'GEMINI_API_KEY_2',
    'GEMINI_API_KEY_BACKUP',
    'GOOGLE_API_KEY',
    'API_KEY',
  ] as const;
  const saved = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));

  try {
    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    process.env.GEMINI_API_KEYS = ' key-one , key-two , key-one ';
    process.env.GEMINI_API_KEY_2 = 'key-two';
    process.env.GEMINI_API_KEY_BACKUP = 'key-three';
    process.env.GOOGLE_API_KEY = 'key-four';
    process.env.API_KEY = '  ';

    assert.deepEqual(getConfiguredGeminiKeys(), [
      'key-one',
      'key-two',
      'key-three',
      'key-four',
    ]);
  } finally {
    for (const k of envKeys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});

test('generateWithConfiguredKeys fails over to backup key when primary key hits 503 or 429 or 403', async () => {
  const { generateWithConfiguredKeys } = await import('./apiApp.js');
  const { PRIMARY_GEMINI_MODEL } = await import('./geminiHelper.js');
  const envKeys = ['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEYS', 'GEMINI_API_KEY_BACKUP', 'GOOGLE_API_KEY', 'API_KEY'] as const;
  const saved = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));

  try {
    for (const k of envKeys) delete process.env[k];
    process.env.GEMINI_API_KEY = 'primary-key';
    process.env.GEMINI_API_KEY_2 = 'backup-key';

    const attemptedKeys: string[] = [];
    const result = await generateWithConfiguredKeys(
      { model: PRIMARY_GEMINI_MODEL, contents: 'hello' },
      {
        createClient: (apiKey: string) =>
          ({
            models: {
              generateContent: async () => {
                attemptedKeys.push(apiKey);
                if (apiKey === 'primary-key') {
                  throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
                }
                return { text: 'backup-key-ok' } as unknown as import('@google/genai').GenerateContentResponse;
              },
            },
          }) as unknown as import('@google/genai').GoogleGenAI,
        retryOptions: {
          maxPrimaryAttempts: 1,
          maxFallbackAttempts: 1,
          baseDelayMs: 1,
          sleep: async () => {},
        },
      }
    );

    assert.deepEqual(attemptedKeys, ['primary-key', 'primary-key', 'backup-key']);
    assert.equal(result.text, 'backup-key-ok');
  } finally {
    for (const k of envKeys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});

