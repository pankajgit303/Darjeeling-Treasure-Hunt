import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApiApp } from './apiApp.js';
import vercelHandler from '../api/index.js';

test('createApiApp and Vercel api/index handler serve API routes cleanly in serverless mode', async () => {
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
      assert.ok(healthJson.locationsCount >= 9);

      const locRes = await fetch(`${baseUrl}/api/index?__vercel_path=locations`);
      assert.equal(locRes.status, 200);
      const locJson = (await locRes.json()) as { locations: unknown[] };
      assert.ok(Array.isArray(locJson.locations) && locJson.locations.length >= 9);

      const evtRes = await fetch(`${baseUrl}/api/index?__vercel_path=events`);
      assert.equal(evtRes.status, 200);

      const lbRes = await fetch(`${baseUrl}/api/index?__vercel_path=leaderboard`);
      assert.equal(lbRes.status, 200);

      const flaggedRes = await fetch(`${baseUrl}/api/index?__vercel_path=submissions/flagged`);
      assert.equal(flaggedRes.status, 200);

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

      const farGpsScanRes = await fetch(`${baseUrl}/api/index?__vercel_path=landmarks/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: 'batasia-loop',
          imageBase64: 'data:image/jpeg;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
          playerCoords: { lat: 28.6139, lng: 77.209 },
          remotePreview: true,
          demoMode: true,
        }),
      });
      assert.equal(farGpsScanRes.status, 403);
      const farScanJson = (await farGpsScanRes.json()) as { checkpointUnlocked: boolean; gpsVerified: boolean };
      assert.equal(farScanJson.checkpointUnlocked, false);
      assert.equal(farScanJson.gpsVerified, false);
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
