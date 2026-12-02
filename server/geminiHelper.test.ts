import assert from 'node:assert/strict';
import test from 'node:test';
import { GenerateContentResponse, GoogleGenAI } from '@google/genai';
import {
  FALLBACK_GEMINI_MODEL,
  generateContentWithRetry,
  parseGeminiApiError,
  PRIMARY_GEMINI_MODEL,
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
