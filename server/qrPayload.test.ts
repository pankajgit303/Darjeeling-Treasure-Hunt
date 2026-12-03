import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCheckpointQrPayload } from './apiApp.js';

test('parseCheckpointQrPayload accepts admin JSON, plain token and URL QR codes', () => {
  assert.deepEqual(
    parseCheckpointQrPayload('{"locationId":"ghum-railway-station","qrToken":"CLD26-GHUM-STATION"}'),
    { token: 'CLD26-GHUM-STATION', locationId: 'ghum-railway-station' }
  );
  assert.deepEqual(
    parseCheckpointQrPayload(
      JSON.stringify('{"locationId":"ghum-railway-station","qrToken":"CLD26-GHUM-STATION"}')
    ),
    { token: 'CLD26-GHUM-STATION', locationId: 'ghum-railway-station' }
  );
  assert.deepEqual(parseCheckpointQrPayload(' cld26-ghum-station '), { token: 'CLD26-GHUM-STATION' });
  assert.equal(parseCheckpointQrPayload('https://x.app/?qr=CLD26-TIGER-HILL').token, 'CLD26-TIGER-HILL');
  assert.equal(parseCheckpointQrPayload('https://x.app/?qrSecretToken=CLD26-TIGER-HILL').token, 'CLD26-TIGER-HILL');
  assert.deepEqual(parseCheckpointQrPayload(''), { token: '' });
});
