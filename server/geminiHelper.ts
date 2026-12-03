import { GenerateContentParameters, GenerateContentResponse, GoogleGenAI } from '@google/genai';

export const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.1-flash-lite';

export interface ParsedGeminiError {
  statusCode: number;
  code: string;
  userMessage: string;
  retryable: boolean;
  upstreamStatus?: string;
}

interface RawGeminiErrorShape {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
  code?: number;
  status?: number | string;
  message?: string;
}

function extractRawErrorInfo(err: unknown): {
  numericCode?: number;
  upstreamStatus?: string;
  rawMessage: string;
} {
  if (!err) {
    return { rawMessage: '' };
  }

  let rawMessage = err instanceof Error ? err.message : String(err);
  let numericCode: number | undefined;
  let upstreamStatus: string | undefined;

  if (typeof err === 'object') {
    const record = err as RawGeminiErrorShape;
    if (typeof record.status === 'number') numericCode = record.status;
    if (typeof record.code === 'number') numericCode = record.code;
    if (typeof record.status === 'string') upstreamStatus = record.status;
    if (record.error) {
      if (typeof record.error.code === 'number') numericCode = record.error.code;
      if (typeof record.error.status === 'string') upstreamStatus = record.error.status;
      if (typeof record.error.message === 'string') rawMessage = record.error.message;
    }
  }

  // @google/genai often embeds serialized JSON inside err.message, e.g.:
  // '{"error":{"code":503,"message":"This model is currently experiencing high demand...","status":"UNAVAILABLE"}}'
  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as RawGeminiErrorShape;
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number') numericCode = inner.code;
      if (typeof inner.status === 'string') upstreamStatus = inner.status;
      if (typeof inner.message === 'string') rawMessage = inner.message;
    } catch {
      // Non-JSON message; keep rawMessage
    }
  }

  return { numericCode, upstreamStatus, rawMessage };
}

export function parseGeminiApiError(err: unknown): ParsedGeminiError {
  const { numericCode, upstreamStatus, rawMessage } = extractRawErrorInfo(err);
  const normalized = `${upstreamStatus || ''} ${rawMessage}`.toUpperCase();

  if (
    numericCode === 503 ||
    upstreamStatus === 'UNAVAILABLE' ||
    normalized.includes('HIGH DEMAND') ||
    normalized.includes('UNAVAILABLE')
  ) {
    return {
      statusCode: 503,
      code: 'MODEL_UNAVAILABLE',
      userMessage:
        'Gemini AI is experiencing temporary high demand right now. Please try again in a few seconds.',
      retryable: true,
      upstreamStatus: upstreamStatus || 'UNAVAILABLE',
    };
  }

  if (
    numericCode === 429 ||
    upstreamStatus === 'RESOURCE_EXHAUSTED' ||
    normalized.includes('RESOURCE_EXHAUSTED') ||
    normalized.includes('QUOTA') ||
    normalized.includes('RATE LIMIT')
  ) {
    return {
      statusCode: 429,
      code: 'RATE_LIMITED',
      userMessage:
        'Gemini API quota limit reached temporarily. Please wait a moment or check your billing/quota in Settings > Secrets.',
      retryable: true,
      upstreamStatus: upstreamStatus || 'RESOURCE_EXHAUSTED',
    };
  }

  if (
    numericCode === 403 ||
    upstreamStatus === 'PERMISSION_DENIED' ||
    normalized.includes('API_KEY_INVALID') ||
    normalized.includes('API KEY NOT VALID')
  ) {
    return {
      statusCode: 403,
      code: 'GEMINI_AUTH_ERROR',
      userMessage:
        'Gemini API key could not be authorized. Please verify your GEMINI_API_KEY in Settings > Secrets.',
      retryable: false,
      upstreamStatus: upstreamStatus || 'PERMISSION_DENIED',
    };
  }

  if (numericCode === 404 || upstreamStatus === 'NOT_FOUND') {
    return {
      statusCode: 502,
      code: 'MODEL_NOT_FOUND',
      userMessage: 'The configured Gemini model could not be found upstream.',
      retryable: false,
      upstreamStatus: 'NOT_FOUND',
    };
  }

  if (numericCode === 400 || upstreamStatus === 'INVALID_ARGUMENT') {
    return {
      statusCode: 400,
      code: 'GEMINI_INVALID_REQUEST',
      userMessage: rawMessage || 'Gemini rejected the request payload.',
      retryable: false,
      upstreamStatus: upstreamStatus || 'INVALID_ARGUMENT',
    };
  }

  if (
    normalized.includes('ECONNRESET') ||
    normalized.includes('ETIMEDOUT') ||
    normalized.includes('FETCH FAILED') ||
    normalized.includes('NETWORK') ||
    numericCode === 500 ||
    numericCode === 502 ||
    numericCode === 504
  ) {
    return {
      statusCode: 503,
      code: 'UPSTREAM_TRANSIENT',
      userMessage: 'Temporary connection issue reaching Gemini AI. Please retry in a moment.',
      retryable: true,
      upstreamStatus,
    };
  }

  return {
    statusCode: 500,
    code: 'GEMINI_ERROR',
    userMessage: rawMessage || 'Unexpected error communicating with Gemini AI.',
    retryable: false,
    upstreamStatus,
  };
}

export interface RetryOptions {
  maxPrimaryAttempts?: number;
  maxFallbackAttempts?: number;
  baseDelayMs?: number;
  fallbackModel?: string | null;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function generateContentWithRetry(
  ai: Pick<GoogleGenAI, 'models'>,
  params: GenerateContentParameters,
  options: RetryOptions = {}
): Promise<GenerateContentResponse> {
  const {
    maxPrimaryAttempts = 3,
    maxFallbackAttempts = 2,
    baseDelayMs = 450,
    fallbackModel = FALLBACK_GEMINI_MODEL,
    sleep = defaultSleep,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt < maxPrimaryAttempts; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiApiError(err);
      if (parsed.code === 'MODEL_NOT_FOUND') {
        break;
      }
      if (!parsed.retryable) {
        throw err;
      }
      if (attempt < maxPrimaryAttempts - 1) {
        const jitter = Math.floor(Math.random() * 120);
        await sleep(baseDelayMs * Math.pow(2, attempt) + jitter);
      }
    }
  }

  const parsedAfterPrimary = parseGeminiApiError(lastError);
  if (
    fallbackModel &&
    fallbackModel !== params.model &&
    (parsedAfterPrimary.retryable || parsedAfterPrimary.code === 'MODEL_NOT_FOUND')
  ) {
    for (let attempt = 0; attempt < maxFallbackAttempts; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model: fallbackModel,
        });
      } catch (fallbackErr) {
        lastError = fallbackErr;
        const parsedFallback = parseGeminiApiError(fallbackErr);
        if (!parsedFallback.retryable || attempt >= maxFallbackAttempts - 1) {
          break;
        }
        const jitter = Math.floor(Math.random() * 120);
        await sleep(baseDelayMs * Math.pow(2, attempt) + jitter);
      }
    }
  }

  throw lastError;
}

export function safeParseGeminiJson<T>(rawText: string | undefined | null): T | null {
  if (!rawText || typeof rawText !== 'string') return null;
  let cleaned = rawText.trim();
  if (!cleaned) return null;

  // Strip optional ```json ... ``` markdown fences
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}
