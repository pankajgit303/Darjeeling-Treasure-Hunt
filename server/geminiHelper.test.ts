import assert from 'node:assert/strict';
import test from 'node:test';
import { GenerateContentResponse, GoogleGenAI } from '@google/genai';
import {
  FALLBACK_GEMINI_MODEL,
  generateContentWithRetry,
  parseGeminiApiError,
  PRIMARY_GEMINI_MODEL,
  safeParseGeminiJson,
} from './geminiHelper';

test('parseGeminiApiError extracts clean 503 UNAVAILABLE guidance from raw JSON error', () => {
  const err = new Error(
    '{"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.","status":"UNAVAILABLE"}}'
  );
  const parsed = parseGeminiApiError(err);
  assert.equal(parsed.statusCode, 503);
  assert.equal(parsed.code, 'MODEL_UNAVAILABLE');
  assert.equal(parsed.retryable, true);
  assert.equal(parsed.upstreamStatus, 'UNAVAILABLE');
  assert.ok(!parsed.userMessage.includes('{'));
});

test('parseGeminiApiError handles 429 RESOURCE_EXHAUSTED and 403 PERMISSION_DENIED', () => {
  const quotaErr = new Error('{"error":{"code":429,"message":"Quota exceeded","status":"RESOURCE_EXHAUSTED"}}');
  const parsedQuota = parseGeminiApiError(quotaErr);
  assert.equal(parsedQuota.statusCode, 429);
  assert.equal(parsedQuota.retryable, true);

  const authErr = new Error('{"error":{"code":403,"message":"API_KEY_INVALID","status":"PERMISSION_DENIED"}}');
  const parsedAuth = parseGeminiApiError(authErr);
  assert.equal(parsedAuth.statusCode, 403);
  assert.equal(parsedAuth.retryable, false);
  assert.ok(parsedAuth.userMessage.includes('Settings > Secrets'));
});

test('generateContentWithRetry retries transient 503 errors and succeeds without hitting fallback', async () => {
  let calls = 0;
  const delays: number[] = [];
  const fakeAi = {
    models: {
      generateContent: async () => {
        calls++;
        if (calls < 3) {
          throw new Error(
            '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
          );
        }
        return { text: '{"riddle":"OK"}' } as GenerateContentResponse;
      },
    },
  } as unknown as Pick<GoogleGenAI, 'models'>;

  const res = await generateContentWithRetry(
    fakeAi,
    { model: PRIMARY_GEMINI_MODEL, contents: 'hello' },
    {
      maxPrimaryAttempts: 3,
      baseDelayMs: 10,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }
  );

  assert.equal(calls, 3);
  assert.equal(delays.length, 2);
  assert.equal(res.text, '{"riddle":"OK"}');
});

test('generateContentWithRetry uses fallback model when primary remains 503 UNAVAILABLE', async () => {
  const modelsUsed: string[] = [];
  const fakeAi = {
    models: {
      generateContent: async ({ model }: { model: string }) => {
        modelsUsed.push(model);
        if (model === PRIMARY_GEMINI_MODEL) {
          throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
        }
        return { text: 'fallback success' } as GenerateContentResponse;
      },
    },
  } as unknown as Pick<GoogleGenAI, 'models'>;

  const res = await generateContentWithRetry(
    fakeAi,
    { model: PRIMARY_GEMINI_MODEL, contents: 'hello' },
    {
      maxPrimaryAttempts: 2,
      baseDelayMs: 1,
      sleep: async () => {},
    }
  );

  assert.deepEqual(modelsUsed, [PRIMARY_GEMINI_MODEL, PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]);
  assert.equal(res.text, 'fallback success');
});

test('generateContentWithRetry does not retry non-retryable 403 error', async () => {
  let calls = 0;
  const fakeAi = {
    models: {
      generateContent: async () => {
        calls++;
        throw new Error('{"error":{"code":403,"status":"PERMISSION_DENIED"}}');
      },
    },
  } as unknown as Pick<GoogleGenAI, 'models'>;

  await assert.rejects(() =>
    generateContentWithRetry(
      fakeAi,
      { model: PRIMARY_GEMINI_MODEL, contents: 'hello' },
      { maxPrimaryAttempts: 3, sleep: async () => {} }
    )
  );
  assert.equal(calls, 1);
});

test('generateContentWithRetry falls back immediately when primary model returns 404 NOT_FOUND', async () => {
  const modelsUsed: string[] = [];
  const fakeAi = {
    models: {
      generateContent: async ({ model }: { model: string }) => {
        modelsUsed.push(model);
        if (model === PRIMARY_GEMINI_MODEL) {
          throw new Error('{"error":{"code":404,"status":"NOT_FOUND"}}');
        }
        return { text: 'fallback on 404' } as GenerateContentResponse;
      },
    },
  } as unknown as Pick<GoogleGenAI, 'models'>;

  const res = await generateContentWithRetry(
    fakeAi,
    { model: PRIMARY_GEMINI_MODEL, contents: 'hello' },
    { maxPrimaryAttempts: 3, sleep: async () => {} }
  );

  assert.deepEqual(modelsUsed, [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]);
  assert.equal(res.text, 'fallback on 404');
});

test('safeParseGeminiJson handles plain JSON, markdown fences, and prose-wrapped JSON', () => {
  assert.deepEqual(safeParseGeminiJson<{ ok: boolean }>('{"ok":true}'), { ok: true });
  assert.deepEqual(
    safeParseGeminiJson<{ riddle: string }>('```json\n{"riddle":"Misty summit"}\n```'),
    { riddle: 'Misty summit' }
  );
  assert.deepEqual(
    safeParseGeminiJson<{ correct: boolean }>('Result:\n{"correct":false}\nDone.'),
    { correct: false }
  );
  assert.equal(safeParseGeminiJson('not json at all'), null);
  assert.equal(safeParseGeminiJson(undefined), null);
});

test('parseGeminiApiError handles 400 INVALID_ARGUMENT without crashing', () => {
  const err = new Error('{"error":{"code":400,"message":"Invalid argument in request","status":"INVALID_ARGUMENT"}}');
  const parsed = parseGeminiApiError(err);
  assert.equal(parsed.statusCode, 400);
  assert.equal(parsed.code, 'GEMINI_INVALID_REQUEST');
  assert.equal(parsed.retryable, false);
});

test('generateContentWithRetry retries fallback model when fallback also encounters transient 503', async () => {
  const modelsUsed: string[] = [];
  let fallbackCalls = 0;
  const fakeAi = {
    models: {
      generateContent: async ({ model }: { model: string }) => {
        modelsUsed.push(model);
        if (model === PRIMARY_GEMINI_MODEL) {
          throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
        }
        fallbackCalls++;
        if (fallbackCalls === 1) {
          throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
        }
        return { text: 'fallback recovered on second attempt' } as GenerateContentResponse;
      },
    },
  } as unknown as Pick<GoogleGenAI, 'models'>;

  const res = await generateContentWithRetry(
    fakeAi,
    { model: PRIMARY_GEMINI_MODEL, contents: 'hello' },
    {
      maxPrimaryAttempts: 2,
      maxFallbackAttempts: 2,
      baseDelayMs: 1,
      sleep: async () => {},
    }
  );

  assert.deepEqual(modelsUsed, [
    PRIMARY_GEMINI_MODEL,
    PRIMARY_GEMINI_MODEL,
    FALLBACK_GEMINI_MODEL,
    FALLBACK_GEMINI_MODEL,
  ]);
  assert.equal(res.text, 'fallback recovered on second attempt');
});

