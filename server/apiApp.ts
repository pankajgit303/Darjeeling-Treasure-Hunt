import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import {
  calculateDistanceMeters,
  computeRewardXp,
  detectSuspiciousJump,
  normalizeDifficulty,
  scoreAnswerMatch,
} from '../src/utils/questLogic.js';
import { getDifficultyLabel, SERVER_LOCATION_ANSWERS } from './riddleAnswers.js';
import {
  generateContentWithRetry,
  parseGeminiApiError,
  PRIMARY_GEMINI_MODEL,
  safeParseGeminiJson,
} from './geminiHelper.js';
import {
  DarjeelingConditions,
  describeWmoWeatherCode,
  worldStore,
} from './worldDataStore.js';
import {
  Coordinates,
  DestinationLocation,
  DifficultyLevel,
  FestivalEvent,
  LanguageCode,
  LeaderboardEntry,
} from '../src/types/quest.js';

const MODEL_TEXT = PRIMARY_GEMINI_MODEL;

function sendGeminiError(res: Response, err: unknown) {
  console.error('[DarjeelingQuestAPI] Gemini error:', err);
  const parsed = parseGeminiApiError(err);
  res.status(parsed.statusCode).json({
    error: parsed.userMessage,
    code: parsed.code,
    retryable: parsed.retryable,
  });
}

export function getConfiguredGeminiKeys(): string[] {
  const candidates = [
    process.env.GEMINI_API_KEY,
    ...(process.env.GEMINI_API_KEYS ? process.env.GEMINI_API_KEYS.split(',') : []),
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_BACKUP,
    process.env.GOOGLE_API_KEY,
    process.env.API_KEY,
  ];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const raw of candidates) {
    const clean = (raw || '').trim();
    if (!clean || clean === 'MY_GEMINI_API_KEY' || seen.has(clean)) continue;
    seen.add(clean);
    keys.push(clean);
  }
  return keys;
}

export function getGeminiClient(): GoogleGenAI | null {
  const [primaryKey] = getConfiguredGeminiKeys();
  if (!primaryKey) return null;
  return new GoogleGenAI({
    apiKey: primaryKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateWithConfiguredKeys(
  params: Parameters<typeof generateContentWithRetry>[1],
  options?: {
    createClient?: (apiKey: string) => Pick<GoogleGenAI, 'models'>;
    retryOptions?: Parameters<typeof generateContentWithRetry>[2];
  }
) {
  const keys = getConfiguredGeminiKeys();
  if (keys.length === 0) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }
  const createClient =
    options?.createClient ??
    ((apiKey: string) =>
      new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }));

  let lastError: unknown;
  for (let i = 0; i < keys.length; i++) {
    const client = createClient(keys[i]);
    try {
      return await generateContentWithRetry(client, params, options?.retryOptions);
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiApiError(err);
      const canFailoverKey =
        i < keys.length - 1 &&
        (parsed.retryable ||
          parsed.code === 'GEMINI_AUTH_ERROR' ||
          parsed.code === 'RATE_LIMITED' ||
          parsed.code === 'MODEL_UNAVAILABLE');
      if (!canFailoverKey) {
        throw err;
      }
    }
  }
  throw lastError;
}

// Simple sliding-window rate limiter per IP for /api/*
const rateWindowMap = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (rateWindowMap.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
        code: 'RATE_LIMITED',
      });
      return;
    }
    recent.push(now);
    rateWindowMap.set(ip, recent);
    next();
  };
}

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  bn: 'Bengali (বাংলা)',
  hi: 'Hindi (हिन्दी)',
  ne: 'Nepali (नेपाली)',
};

const weatherCache = new Map<string, { expiresAt: number; data: DarjeelingConditions }>();

async function fetchLiveDarjeelingConditions(
  lat = 27.0225,
  lng = 88.2555,
  timeoutMs = 6000,
  forceFresh = false
): Promise<DarjeelingConditions> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (!forceFresh && cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,visibility` +
    `&daily=sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=1`;

  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    throw new Error(`Open-Meteo returned HTTP ${response.status}`);
  }

  const json = (await response.json()) as {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      relative_humidity_2m?: number;
      weather_code?: number;
      cloud_cover?: number;
      wind_speed_10m?: number;
      visibility?: number;
    };
    daily?: {
      sunrise?: string[];
      sunset?: string[];
    };
  };

  const c = json.current;
  if (!c || typeof c.temperature_2m !== 'number') {
    throw new Error('Incomplete meteorological payload received.');
  }

  const weatherCode = Number(c.weather_code ?? 0);
  const sunriseRaw = json.daily?.sunrise?.[0] || '';
  const sunsetRaw = json.daily?.sunset?.[0] || '';

  const conditions: DarjeelingConditions = {
    latitude: lat,
    longitude: lng,
    temperatureC: Math.round(c.temperature_2m * 10) / 10,
    apparentTempC: Math.round((c.apparent_temperature ?? c.temperature_2m) * 10) / 10,
    humidityPct: Math.round(c.relative_humidity_2m ?? 70),
    cloudCoverPct: Math.round(c.cloud_cover ?? 25),
    windKmh: Math.round((c.wind_speed_10m ?? 6) * 10) / 10,
    visibilityKm: Math.round(((c.visibility ?? 12000) / 1000) * 10) / 10,
    weatherCode,
    conditionLabel: describeWmoWeatherCode(weatherCode),
    sunriseLocal: sunriseRaw.includes('T') ? sunriseRaw.split('T')[1] : '--:--',
    sunsetLocal: sunsetRaw.includes('T') ? sunsetRaw.split('T')[1] : '--:--',
    fetchedAt: new Date().toISOString(),
    source: 'open-meteo',
  };

  weatherCache.set(key, {
    expiresAt: Date.now() + 60_000,
    data: conditions,
  });

  return conditions;
}

export function parseCheckpointQrPayload(raw: unknown): { token: string; locationId?: string } {
  const text = typeof raw === 'string'
    ? raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
    : '';
  if (!text) return { token: '' };

  if (text.startsWith('{') || (text.startsWith('"') && text.endsWith('"'))) {
    try {
      let parsed: unknown = JSON.parse(text);
      if (typeof parsed === 'string') {
        const inner = parsed.trim();
        if (inner.startsWith('{')) {
          parsed = JSON.parse(inner);
        } else if (inner) {
          return { token: inner.toUpperCase() };
        }
      }
      if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        const token = [record.qrToken, record.qrSecretToken, record.token].find(
          (v): v is string => typeof v === 'string' && v.trim().length > 0
        );
        const locationId =
          typeof record.locationId === 'string' && record.locationId.trim()
            ? record.locationId.trim()
            : undefined;
        return { token: (token || '').trim().toUpperCase(), locationId };
      }
    } catch {
      // Not valid JSON — fall through and treat as plain text
    }
  }

  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      const token =
        url.searchParams.get('qr') ||
        url.searchParams.get('token') ||
        url.searchParams.get('qrToken') ||
        url.searchParams.get('qrSecretToken');
      const locationId = url.searchParams.get('locationId') || undefined;
      if (token) return { token: token.trim().toUpperCase(), locationId };
    } catch {
      // ignore malformed URL
    }
  }

  return { token: text.toUpperCase() };
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '8mb' }));
  app.use('/api', rateLimit(120, 60_000));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'cloudspire-darjeeling',
      geminiConfigured: Boolean(getGeminiClient()),
      locationsCount: worldStore.getLocations().length,
      timestamp: new Date().toISOString(),
    });
  });

  // Live Real-World Darjeeling Weather & Sunrise Telemetry (Open-Meteo)
  app.get('/api/darjeeling/conditions', async (req, res) => {
    try {
      const lat = Number(req.query.lat) || 27.0225;
      const lng = Number(req.query.lng) || 88.2555;
      const forceFresh = req.query.fresh === '1' || req.query.fresh === 'true';
      const conditions = await fetchLiveDarjeelingConditions(lat, lng, 6000, forceFresh);
      res.json(conditions);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Unable to fetch live weather conditions.',
        code: 'WEATHER_UNAVAILABLE',
      });
    }
  });

  // Persistent Locations Registry
  app.get('/api/locations', (_req, res) => {
    res.json({ locations: worldStore.getLocations() });
  });

  app.post('/api/locations', (req, res) => {
    const loc = req.body as DestinationLocation | undefined;
    if (!loc || !loc.id || !loc.name || !loc.coords) {
      res.status(400).json({ error: 'Valid location object with id, name, and coords is required.' });
      return;
    }
    const locations = worldStore.upsertLocation(loc);
    res.json({ locations });
  });

  app.delete('/api/locations/:id', (req, res) => {
    const locations = worldStore.deleteLocation(req.params.id);
    res.json({ locations });
  });

  app.post('/api/locations/reset', (_req, res) => {
    const locations = worldStore.resetLocationsToDefaults();
    res.json({ locations });
  });

  app.post('/api/locations/clear-custom', (_req, res) => {
    const locations = worldStore.clearCustomLocations();
    res.json({ locations });
  });

  app.post('/api/locations/sync', (req, res) => {
    const body = req.body as { locations?: DestinationLocation[] } | undefined;
    const incoming = body?.locations;
    if (!Array.isArray(incoming) || incoming.length === 0) {
      res.status(400).json({ error: 'Non-empty locations array is required.' });
      return;
    }
    const valid = incoming.filter((l) => Boolean(l && l.id && l.name && l.coords));
    if (valid.length === 0) {
      res.status(400).json({ error: 'No valid locations provided.' });
      return;
    }
    const locations = worldStore.replaceLocations(valid);
    res.json({ locations });
  });

  // Persistent Trail Events
  app.get('/api/events', (_req, res) => {
    res.json({ events: worldStore.getEvents() });
  });

  app.post('/api/events', (req, res) => {
    const event = req.body as FestivalEvent | undefined;
    if (!event || !event.id || !event.title) {
      res.status(400).json({ error: 'Valid event payload is required.' });
      return;
    }
    const events = worldStore.addEvent(event);
    res.json({ events });
  });

  app.patch('/api/events/:id/toggle', (req, res) => {
    const events = worldStore.toggleEvent(req.params.id);
    res.json({ events });
  });

  app.delete('/api/events/:id', (req, res) => {
    const events = worldStore.deleteEvent(req.params.id);
    res.json({ events });
  });

  // Admin: Auto-Draft Mystery Riddles, Hints & Heritage Context via Gemini
  app.post('/api/admin/draft-mystery', async (req, res) => {
    try {
      const {
        name,
        subtitle = '',
        elevationMeters = 2100,
        notes = '',
      } = req.body as {
        name?: string;
        subtitle?: string;
        elevationMeters?: number;
        notes?: string;
      };

      if (!name || !name.trim()) {
        res.status(400).json({ error: 'Location name is required to draft a mystery.' });
        return;
      }

      if (getConfiguredGeminiKeys().length === 0) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Add it to auto-draft mysteries with AI.',
          code: 'GEMINI_NOT_CONFIGURED',
          retryable: false,
        });
        return;
      }

      const promptText = [
        `Draft a complete CLOUDSPIRE – DARJEELING mystery checkpoint package for the landmark: "${name.trim()}".`,
        subtitle.trim() ? `Subtitle / Theme: ${subtitle.trim()}.` : '',
        `Elevation: ${Number(elevationMeters) || 2100} metres ASL.`,
        notes.trim() ? `Organizer notes: ${notes.trim()}.` : '',
        `Requirements:`,
        `1. Create 3 atmospheric clues (Easy, Hard, Extreme) that NEVER mention "${name.trim()}" or give away the name directly.`,
        `2. Provide 3 progressive hints (subtle to clear) without naming "${name.trim()}" directly.`,
        `3. Write a concise, accurate 1-2 sentence historySummary and a 1-sentence culturalHighlight.`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithConfiguredKeys({
        model: MODEL_TEXT,
        contents: promptText,
        config: {
          systemInstruction:
            'You are the master expedition curator for CLOUDSPIRE – DARJEELING. Return strictly grounded, non-spoiling clues and concise cultural metadata as JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              easyRiddle: { type: Type.STRING },
              hardRiddle: { type: Type.STRING },
              extremeRiddle: { type: Type.STRING },
              hints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              historySummary: { type: Type.STRING },
              culturalHighlight: { type: Type.STRING },
            },
            required: [
              'easyRiddle',
              'hardRiddle',
              'extremeRiddle',
              'hints',
              'historySummary',
              'culturalHighlight',
            ],
          },
        },
      });

      const parsed = safeParseGeminiJson<{
        easyRiddle?: string;
        hardRiddle?: string;
        extremeRiddle?: string;
        hints?: string[];
        historySummary?: string;
        culturalHighlight?: string;
      }>(response.text);

      if (!parsed || (!parsed.hardRiddle && !parsed.easyRiddle)) {
        res.status(502).json({
          error: 'Gemini returned an incomplete mystery draft. Please retry.',
          code: 'EMPTY_RESPONSE',
          retryable: true,
        });
        return;
      }

      const fallbackClue = parsed.hardRiddle || parsed.easyRiddle || '';
      res.json({
        defaultRiddles: {
          Easy: parsed.easyRiddle || fallbackClue,
          Hard: fallbackClue,
          Extreme: parsed.extremeRiddle || fallbackClue,
        },
        defaultHints: Array.isArray(parsed.hints) ? parsed.hints.slice(0, 3) : [],
        historySummary: parsed.historySummary || `${name.trim()} heritage waypoint in Darjeeling.`,
        culturalHighlight: parsed.culturalHighlight || 'Curated Himalayan expedition landmark.',
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // Real Persisted Top-10 Leaderboard
  app.get('/api/leaderboard', (req, res) => {
    const requestedLimit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    res.json({ leaderboard: worldStore.getLeaderboard().slice(0, requestedLimit) });
  });

  app.post('/api/leaderboard', (req, res) => {
    const entry = req.body as LeaderboardEntry | undefined;
    if (!entry || !entry.uid || !entry.username) {
      res.status(400).json({ error: 'Leaderboard entry with uid and username is required.' });
      return;
    }
    const leaderboard = worldStore.upsertLeaderboardEntry(entry).slice(0, 10);
    res.json({ leaderboard });
  });

  // Reset all persisted users, rankings, teams, claimed checkpoints & logs
  app.post('/api/admin/reset-users', (_req, res) => {
    const summary = worldStore.resetAllUsers();
    res.json({
      ok: true,
      ...summary,
      leaderboard: [],
      logs: [],
    });
  });

  // Real Squad / Team Creation & Join by Invite Code
  app.post('/api/teams/create', (req, res) => {
    const { name, username, xp = 0 } = req.body as {
      name?: string;
      username?: string;
      xp?: number;
    };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Squad name is required.' });
      return;
    }
    const team = worldStore.createTeam(name.trim(), username?.trim() || 'Explorer', Number(xp) || 0);
    res.json({ team });
  });

  app.post('/api/teams/join', (req, res) => {
    const { code, username, xp = 0 } = req.body as {
      code?: string;
      username?: string;
      xp?: number;
    };
    if (!code || !code.trim()) {
      res.status(400).json({ error: 'Invite code or squad name is required.' });
      return;
    }
    const team = worldStore.joinTeamByCode(code.trim(), username?.trim() || 'Explorer', Number(xp) || 0);
    if (!team) {
      res.status(404).json({ error: 'No squad found matching that invite code.' });
      return;
    }
    res.json({ team });
  });

  // Real Anti-Cheat & Submission Logs
  app.get('/api/submissions/flagged', (_req, res) => {
    res.json({ logs: worldStore.getSubmissions() });
  });

  app.patch('/api/submissions/:id/resolve', (req, res) => {
    const logs = worldStore.resolveSubmissionLog(req.params.id);
    res.json({ logs });
  });

  // 1. Dynamic AI Riddle Generation
  app.post('/api/riddles/generate', async (req, res) => {
    try {
      const { locationId, difficulty = 'Hard', language = 'en' } = req.body as {
        locationId?: string;
        difficulty?: DifficultyLevel | string;
        language?: LanguageCode;
      };
      const normalizedDifficulty = normalizeDifficulty(difficulty);

      const target = locationId ? worldStore.getLocationTarget(locationId) : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid or unknown locationId.', code: 'INVALID_LOCATION' });
        return;
      }

      if (getConfiguredGeminiKeys().length === 0) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Add it to generate fresh AI clues.',
          code: 'GEMINI_NOT_CONFIGURED',
          retryable: false,
        });
        return;
      }

      const langName = LANGUAGE_LABELS[language] || 'English';
      const promptText = [
        `Create an atmospheric 3-to-4 line treasure hunt clue in ${langName} for the Darjeeling heritage landmark: "${target.canonicalName}".`,
        `Verified historical context: ${target.verifiedFacts}`,
        `Difficulty: ${normalizedDifficulty} (${getDifficultyLabel(normalizedDifficulty)}).`,
        `Strict rules:`,
        `1. Do NOT include the exact name "${target.canonicalName}" or obvious substrings in the clue.`,
        `2. Keep historical details strictly grounded in the verified facts above—do not invent dates or legends.`,
        `3. Also provide 3 progressive hints (from subtle to clear) in ${langName}.`,
      ].join('\n');

      const response = await generateWithConfiguredKeys({
        model: MODEL_TEXT,
        contents: promptText,
        config: {
          systemInstruction:
            'You are the master riddle designer for CLOUDSPIRE – DARJEELING. Craft evocative, historically accurate riddles and return valid JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riddle: { type: Type.STRING, description: 'The 3-4 line poetic riddle.' },
              hints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Three progressive hints.',
              },
            },
            required: ['riddle', 'hints'],
          },
        },
      });

      const parsed = safeParseGeminiJson<{
        riddle?: string;
        hints?: string[];
      }>(response.text);

      if (!parsed?.riddle) {
        res.status(502).json({ error: 'Gemini returned an empty riddle payload.', code: 'EMPTY_RESPONSE', retryable: true });
        return;
      }

      res.json({
        riddleId: `ai-${target.id}-${Date.now()}`,
        locationId: target.id,
        difficulty: normalizedDifficulty,
        language,
        prompt: parsed.riddle,
        hints: Array.isArray(parsed.hints) ? parsed.hints.slice(0, 3) : [],
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 2. Progressive AI Hint
  app.post('/api/riddles/hint', async (req, res) => {
    try {
      const { locationId, hintLevel = 1, language = 'en', currentRiddle = '' } = req.body as {
        locationId?: string;
        hintLevel?: number;
        language?: LanguageCode;
        currentRiddle?: string;
      };
      const target = locationId ? worldStore.getLocationTarget(locationId) : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid locationId.' });
        return;
      }
      if (getConfiguredGeminiKeys().length === 0) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
          code: 'GEMINI_NOT_CONFIGURED',
          retryable: false,
        });
        return;
      }

      const langName = LANGUAGE_LABELS[language] || 'English';
      const response = await generateWithConfiguredKeys({
        model: MODEL_TEXT,
        contents: `Target landmark: ${target.canonicalName}. Facts: ${target.verifiedFacts}. Current riddle: ${currentRiddle}. Give a single concise progressive hint (level ${hintLevel} of 3) in ${langName} without directly naming "${target.canonicalName}".`,
      });

      const hintText = (response.text ?? '').trim();
      if (!hintText) {
        res.status(502).json({
          error: 'Gemini returned an empty hint.',
          code: 'EMPTY_RESPONSE',
          retryable: true,
        });
        return;
      }

      res.json({
        hint: hintText,
        hintLevel,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 3. Server-Side Riddle + GPS Verification + Real Anti-Cheat Logging
  app.post('/api/riddles/verify', async (req, res) => {
    try {
      const {
        locationId,
        answer,
        difficulty = 'Hard',
        language = 'en',
        hintsUsed = 0,
        streakDays = 1,
        playerCoords,
        prevCoords,
        elapsedSeconds = 60,
        username = 'Explorer',
      } = req.body as {
        locationId?: string;
        answer?: string;
        difficulty?: DifficultyLevel | string;
        language?: LanguageCode;
        hintsUsed?: number;
        streakDays?: number;
        playerCoords?: Coordinates | null;
        prevCoords?: Coordinates | null;
        elapsedSeconds?: number;
        username?: string;
      };
      const normalizedDifficulty = normalizeDifficulty(difficulty);
      const langName = LANGUAGE_LABELS[language] || 'English';

      const target = locationId ? worldStore.getLocationTarget(locationId) : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid locationId.' });
        return;
      }
      if (!answer || typeof answer !== 'string' || answer.trim().length < 2) {
        res.status(400).json({ error: 'Please enter an answer to decode the clue.' });
        return;
      }

      const actorKey = `${req.ip || 'local'}:${username}`;
      if (worldStore.recordRapidAttemptAndCheckBurst(actorKey)) {
        worldStore.recordSubmissionLog({
          username,
          locationName: target.canonicalName,
          reason: 'Rapid answer submission burst (6+ attempts within 12 seconds)',
          speedKmh: 0,
          status: 'flagged',
        });
      }

      let isCorrect = scoreAnswerMatch(answer, target.acceptedAliases);
      let evaluationFeedback = isCorrect
        ? `Decoded! Destination unlocked: ${target.canonicalName}.`
        : '';

      if (!isCorrect) {
        if (getConfiguredGeminiKeys().length > 0) {
          const evalResponse = await generateWithConfiguredKeys({
            model: MODEL_TEXT,
            contents: `Expected Darjeeling landmark: "${target.canonicalName}" (aliases: ${target.acceptedAliases.join(', ')}). Player submitted answer: "${answer.slice(0, 120)}". Is the player referring to this exact landmark (including minor spelling variations or translations in Bengali/Hindi/Nepali)? Write the brief helpful "feedback" message in ${langName} without revealing the landmark name when incorrect.`,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  correct: { type: Type.BOOLEAN },
                  feedback: { type: Type.STRING },
                },
                required: ['correct', 'feedback'],
              },
            },
          });
          const parsed = safeParseGeminiJson<{
            correct?: boolean;
            feedback?: string;
          }>(evalResponse.text);
          isCorrect = Boolean(parsed?.correct);
          evaluationFeedback =
            parsed?.feedback ||
            (isCorrect
              ? `Decoded! Destination unlocked: ${target.canonicalName}.`
              : 'Not quite that landmark yet. Check the clues or consult Cloudspire AI Bot.');
        } else {
          evaluationFeedback =
            'That answer does not match this checkpoint yet. Try another name or reveal a hint.';
        }
      }

      if (!isCorrect) {
        res.json({
          correct: false,
          feedback: evaluationFeedback,
          xpAwarded: 0,
          gpsVerified: false,
        });
        return;
      }

      const potentialXp = computeRewardXp(target.baseXp, normalizedDifficulty, hintsUsed, streakDays);
      const effectiveRadiusMeters = Math.min(100, target.checkpointRadiusMeters || 100);

      let distanceMeters: number | null = null;
      let gpsVerified = false;
      let suspicious = false;
      let speedKmh = 0;

      if (playerCoords && typeof playerCoords.lat === 'number' && typeof playerCoords.lng === 'number') {
        distanceMeters = calculateDistanceMeters(playerCoords, target.coords);
        if (distanceMeters <= effectiveRadiusMeters) {
          gpsVerified = true;
        }
        if (prevCoords) {
          const jump = detectSuspiciousJump(prevCoords, playerCoords, elapsedSeconds);
          suspicious = jump.suspicious;
          speedKmh = jump.speedKmh;
          if (suspicious) {
            worldStore.recordSubmissionLog({
              username,
              locationName: target.canonicalName,
              reason: `Anomalous GPS movement velocity detected (${speedKmh} km/h)`,
              speedKmh,
              status: 'flagged',
            });
          }
        }
      }

      const successFeedbackByLang: Record<LanguageCode, string> = {
        en: `Mystery solved! Map and route to ${target.canonicalName} are now unlocked. Reach within 100 m and complete QR or photo verification to earn +${potentialXp} credits.`,
        bn: `রহস্য সমাধান হয়েছে! ${target.canonicalName}-এর মানচিত্র ও রুট আনলক হয়েছে। +${potentialXp} ক্রেডিট পেতে ১০০ মিটারের মধ্যে পৌঁছে QR বা ফটো যাচাই সম্পন্ন করুন।`,
        hi: `पहेली सुलझ गई! ${target.canonicalName} का मानचित्र और मार्ग अनलॉक हो गया है। +${potentialXp} क्रेडिट पाने के लिए 100 मीटर के भीतर पहुँचें और QR या फोटो सत्यापन पूरा करें।`,
        ne: `रहस्य सुल्झियो! ${target.canonicalName} को नक्सा र मार्ग खुलेको छ। +${potentialXp} क्रेडिट पाउन १०० मिटर भित्र पुगेर QR वा फोटो प्रमाणिकरण पूरा गर्नुहोस्।`,
      };

      res.json({
        correct: true,
        riddleDecoded: true,
        gpsVerified,
        distanceMeters,
        potentialXp,
        xpAwarded: 0,
        feedback: successFeedbackByLang[language] || successFeedbackByLang.en,
        suspicious,
        speedKmh,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 4. Server-Side Real-World GPS + QR Verification (Awards Credits Once When <= 100m)
  app.post('/api/checkpoints/verify-gps', (req, res) => {
    const {
      locationId,
      playerCoords,
      qrToken,
      difficulty = 'Hard',
      adventureMode,
      hintsUsed = 0,
      streakDays = 1,
      username = 'Explorer',
      uid = '',
    } = req.body as {
      locationId?: string;
      playerCoords?: Coordinates | null;
      qrToken?: string;
      difficulty?: DifficultyLevel | string;
      adventureMode?: 'Solo Adventure' | 'Team Adventure' | 'Expedition Challenge';
      hintsUsed?: number;
      streakDays?: number;
      username?: string;
      uid?: string;
    };
    const target = locationId ? worldStore.getLocationTarget(locationId) : undefined;
    if (!target) {
      res.status(400).json({ error: 'Invalid locationId.' });
      return;
    }

    if (!playerCoords || typeof playerCoords.lat !== 'number' || typeof playerCoords.lng !== 'number') {
      res.status(400).json({
        error: 'Live GPS coordinates unavailable. Enable location permissions on your device.',
      });
      return;
    }

    const distanceMeters = calculateDistanceMeters(playerCoords, target.coords);
    const effectiveRadiusMeters = Math.min(100, target.checkpointRadiusMeters || 100);
    const inGeofence = distanceMeters <= effectiveRadiusMeters;

    // Admin-printed QR codes encode JSON: {"locationId":"...","qrToken":"..."}.
    // Accept that payload, a URL with ?qr=/?token=, or the bare token text.
    const hasQrSubmission = typeof qrToken === 'string' && qrToken.trim().length > 0;
    const parsedQr = parseCheckpointQrPayload(qrToken);
    if (parsedQr.locationId && parsedQr.locationId !== target.id) {
      res.status(400).json({
        verified: false,
        method: 'qr',
        distanceMeters,
        error: 'This QR code belongs to a different checkpoint. Find the plaque for your current mystery.',
      });
      return;
    }

    const acceptedTokens = new Set(
      [
        target.qrSecretToken,
        SERVER_LOCATION_ANSWERS[target.id]?.qrSecretToken,
      ]
        .map((t) => String(t || '').trim().toUpperCase())
        .filter(Boolean)
    );

    if (parsedQr.token && acceptedTokens.has(parsedQr.token)) {
      if (!inGeofence) {
        if (distanceMeters > 2000) {
          worldStore.recordSubmissionLog({
            username,
            locationName: target.canonicalName,
            reason: `Remote QR verification attempt from ${distanceMeters}m away`,
            speedKmh: 0,
            status: 'flagged',
          });
        }
        res.status(403).json({
          verified: false,
          method: 'qr',
          distanceMeters,
          requiredRadiusMeters: effectiveRadiusMeters,
          error: `QR matched, but your GPS is ${distanceMeters}m away. Stand within ${effectiveRadiusMeters}m of the checkpoint.`,
        });
        return;
      }

      const explicitUsername =
        typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
      const actorKey =
        typeof uid === 'string' && uid.trim()
          ? uid.trim().toLowerCase()
          : explicitUsername && explicitUsername !== 'explorer'
            ? explicitUsername
            : '';

      if (actorKey && worldStore.hasClaimedCheckpoint(actorKey, target.id)) {
        res.status(409).json({
          verified: true,
          method: 'qr',
          duplicateReward: true,
          checkpointUnlocked: false,
          xpAwarded: 0,
          distanceMeters,
          error:
            'Duplicate reward prevented: you have already verified and claimed credits for this mystery.',
        });
        return;
      }

      const normalizedDifficulty = normalizeDifficulty(difficulty);
      const xpAwarded = computeRewardXp(
        target.baseXp,
        normalizedDifficulty,
        Number(hintsUsed) || 0,
        Number(streakDays) || 1,
        adventureMode
      );
      if (actorKey) {
        worldStore.markClaimedCheckpoint(actorKey, target.id);
      }

      res.json({
        verified: true,
        method: 'qr',
        checkpointUnlocked: true,
        distanceMeters,
        xpAwarded,
        stampCode: target.stampCode,
        historyExplanation: target.verifiedFacts,
      });
      return;
    }

    if (hasQrSubmission) {
      const belongsToOtherLocation = worldStore.getLocations().some((loc) => {
        if (loc.id === target.id) return false;
        const otherTokens = [
          loc.qrSecretToken,
          SERVER_LOCATION_ANSWERS[loc.id]?.qrSecretToken,
        ]
          .map((t) => String(t || '').trim().toUpperCase())
          .filter(Boolean);
        return Boolean(parsedQr.token && otherTokens.includes(parsedQr.token));
      });

      res.status(400).json({
        verified: false,
        method: 'qr',
        distanceMeters,
        error: belongsToOtherLocation
          ? 'This QR code belongs to a different checkpoint. Find the plaque for your current mystery.'
          : `Scanned "${parsedQr.token || String(qrToken).trim()}" — not a valid code for this mystery checkpoint.`,
      });
      return;
    }

    res.json({
      verified: inGeofence,
      method: 'gps',
      distanceMeters,
      requiredRadiusMeters: effectiveRadiusMeters,
      xpAwarded: 0,
      stampCode: inGeofence ? target.stampCode : null,
      historyExplanation: inGeofence ? target.verifiedFacts : null,
    });
  });

  // 5. Gemini Multimodal AI Landmark Scanner (Real 100m GPS Geofence + Vision Verification -> Awards Credits Once)
  app.post('/api/landmarks/scan', async (req, res) => {
    try {
      const {
        locationId,
        imageBase64,
        mimeType = 'image/jpeg',
        difficulty = 'Hard',
        adventureMode,
        language = 'en',
        hintsUsed = 0,
        streakDays = 1,
        playerCoords,
        username = 'Explorer',
        uid = '',
      } = req.body as {
        locationId?: string;
        imageBase64?: string;
        mimeType?: string;
        difficulty?: DifficultyLevel | string;
        adventureMode?: 'Solo Adventure' | 'Team Adventure' | 'Expedition Challenge';
        language?: LanguageCode;
        hintsUsed?: number;
        streakDays?: number;
        playerCoords?: Coordinates | null;
        username?: string;
        uid?: string;
      };
      const normalizedDifficulty = normalizeDifficulty(difficulty);
      const langName = LANGUAGE_LABELS[language] || 'English';

      const target = locationId ? worldStore.getLocationTarget(locationId) : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid locationId.' });
        return;
      }

      const explicitUsername =
        typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
      const actorKey =
        typeof uid === 'string' && uid.trim()
          ? uid.trim().toLowerCase()
          : explicitUsername && explicitUsername !== 'explorer'
            ? explicitUsername
            : '';
      if (actorKey && worldStore.hasClaimedCheckpoint(actorKey, target.id)) {
        res.status(409).json({
          error: 'Duplicate reward prevented: you have already verified and claimed credits for this mystery.',
          duplicateReward: true,
          checkpointUnlocked: false,
          xpAwarded: 0,
        });
        return;
      }

      if (!imageBase64 || typeof imageBase64 !== 'string' || imageBase64.length < 32) {
        res.status(400).json({ error: 'Please capture or upload a landmark photograph first.' });
        return;
      }
      if (!playerCoords || typeof playerCoords.lat !== 'number' || typeof playerCoords.lng !== 'number') {
        res.status(400).json({
          error: 'Live GPS coordinates are required to verify your physical arrival within 100 metres.',
        });
        return;
      }

      const distanceMeters = calculateDistanceMeters(playerCoords, target.coords);
      const effectiveRadiusMeters = Math.min(100, target.checkpointRadiusMeters || 100);
      const gpsOk = distanceMeters <= effectiveRadiusMeters;
      if (!gpsOk) {
        if (distanceMeters > 5000) {
          worldStore.recordSubmissionLog({
            username,
            locationName: target.canonicalName,
            reason: `Off-site photo check-in attempt from ${distanceMeters}m away`,
            speedKmh: 0,
            status: 'flagged',
          });
        }
        res.status(403).json({
          error: `You are ${distanceMeters}m away from this destination. Move within ${effectiveRadiusMeters}m to unlock photo verification.`,
          distanceMeters,
          requiredRadiusMeters: effectiveRadiusMeters,
          gpsVerified: false,
          checkpointUnlocked: false,
        });
        return;
      }

      const xpAwarded = computeRewardXp(target.baseXp, normalizedDifficulty, hintsUsed, streakDays, adventureMode);
      if (getConfiguredGeminiKeys().length === 0) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Photo verification requires Gemini Vision.',
          code: 'GEMINI_NOT_CONFIGURED',
          retryable: false,
        });
        return;
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const safeMimeType = /^image\/(jpeg|jpg|png|webp|gif)$/i.test(mimeType)
        ? mimeType.toLowerCase() === 'image/jpg'
          ? 'image/jpeg'
          : mimeType.toLowerCase()
        : 'image/jpeg';
      const response = await generateWithConfiguredKeys({
        model: MODEL_TEXT,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMimeType,
                data: cleanBase64,
              },
            },
            {
              text: [
                `Analyze this photograph for a CLOUDSPIRE – DARJEELING mystery checkpoint.`,
                `Hidden expected landmark: "${target.canonicalName}".`,
                `Verified landmark facts: ${target.verifiedFacts}`,
                `Determine what the image depicts, whether it plausibly matches "${target.canonicalName}" (or authentic scenery/structures at it), and give a confidence score (0-100).`,
                `Write "detectedLandmark", "historicalSignificance", "culturalInformation", and "feedback" in ${langName}.`,
                `CRITICAL MYSTERY RULE: If matchesExpected is false (or confidence < 55), you MUST NOT mention, hint at, or reveal "${target.canonicalName}" anywhere in detectedLandmark, historicalSignificance, culturalInformation, or feedback. Leave historicalSignificance and culturalInformation brief and general when unmatched.`,
                `Only reveal authentic historical and cultural significance of "${target.canonicalName}" when matchesExpected is true.`,
              ].join('\n'),
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLandmark: { type: Type.STRING },
              matchesExpected: { type: Type.BOOLEAN },
              confidence: { type: Type.INTEGER },
              historicalSignificance: { type: Type.STRING },
              culturalInformation: { type: Type.STRING },
              feedback: { type: Type.STRING },
            },
            required: [
              'detectedLandmark',
              'matchesExpected',
              'confidence',
              'historicalSignificance',
              'culturalInformation',
              'feedback',
            ],
          },
        },
      });

      const analysis = safeParseGeminiJson<{
        detectedLandmark: string;
        matchesExpected: boolean;
        confidence: number;
        historicalSignificance: string;
        culturalInformation: string;
        feedback: string;
      }>(response.text);

      if (!analysis) {
        res.status(502).json({
          error: 'Gemini Vision returned an unreadable verification payload. Please retry.',
          code: 'EMPTY_RESPONSE',
          retryable: true,
        });
        return;
      }

      const checkpointUnlocked = Boolean(gpsOk && analysis.matchesExpected && analysis.confidence >= 55);
      if (checkpointUnlocked && actorKey) {
        worldStore.markClaimedCheckpoint(actorKey, target.id);
      }

      res.json({
        ...analysis,
        gpsVerified: gpsOk,
        distanceMeters,
        requiredRadiusMeters: effectiveRadiusMeters,
        xpAwarded: checkpointUnlocked ? xpAwarded : 0,
        stampCode: checkpointUnlocked ? target.stampCode : null,
        historyExplanation: checkpointUnlocked
          ? analysis.historicalSignificance || target.verifiedFacts
          : null,
        checkpointUnlocked,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 6. Multilingual QuestBot Adventure Assistant (with Live Darjeeling Weather & Multi-Turn Context)
  app.post('/api/questbot/chat', async (req, res) => {
    try {
      const {
        message,
        language = 'en',
        activeLocationId,
        isUnlocked = false,
        unlockedCount = 0,
        difficulty = 'Hard',
        activeRiddlePrompt = '',
        hintsRevealed = [],
        playerCoords = null,
        history = [],
      } = req.body as {
        message?: string;
        language?: LanguageCode;
        activeLocationId?: string;
        isUnlocked?: boolean;
        unlockedCount?: number;
        difficulty?: DifficultyLevel | string;
        activeRiddlePrompt?: string;
        hintsRevealed?: string[];
        playerCoords?: Coordinates | null;
        history?: Array<{ role: 'user' | 'assistant' | 'model'; text: string }>;
      };

      const cleanMessage = typeof message === 'string' ? message.trim() : '';
      if (!cleanMessage) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      if (getConfiguredGeminiKeys().length === 0) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Add your key to chat with Cloudspire AI Guide.',
          code: 'GEMINI_NOT_CONFIGURED',
          retryable: false,
        });
        return;
      }

      const activeLocation = activeLocationId
        ? worldStore.getLocationTarget(activeLocationId)
        : undefined;
      const activeLocFull = activeLocationId
        ? worldStore.getLocations().find((l) => l.id === activeLocationId)
        : undefined;
      const totalSites = worldStore.getLocations().length;
      const langName = LANGUAGE_LABELS[language] || 'English';
      const normalizedDiff = normalizeDifficulty(difficulty);

      let liveWeatherNote = '';
      try {
        const weatherLat =
          typeof playerCoords?.lat === 'number'
            ? playerCoords.lat
            : activeLocation?.coords.lat ?? 27.0225;
        const weatherLng =
          typeof playerCoords?.lng === 'number'
            ? playerCoords.lng
            : activeLocation?.coords.lng ?? 88.2555;
        const cond = await fetchLiveDarjeelingConditions(weatherLat, weatherLng, 1500);
        liveWeatherNote = `Live Darjeeling Weather: ${cond.temperatureC}°C (${cond.conditionLabel}), cloud cover ${cond.cloudCoverPct}%, visibility ${cond.visibilityKm} km, wind ${cond.windKmh} km/h, sunrise ${cond.sunriseLocal} IST.`;
      } catch {
        liveWeatherNote = 'Live weather telemetry temporarily unavailable.';
      }

      const distanceNote =
        isUnlocked &&
        activeLocation &&
        playerCoords &&
        typeof playerCoords.lat === 'number' &&
        typeof playerCoords.lng === 'number'
          ? `Player live distance to ${activeLocation.canonicalName}: ${calculateDistanceMeters(playerCoords, activeLocation.coords)} metres (100m required for photo verification).`
          : '';

      const riddleContext =
        activeLocation && !isUnlocked
          ? [
              `Active mystery difficulty: ${normalizedDiff}.`,
              activeRiddlePrompt?.trim()
                ? `Current riddle the player sees: "${activeRiddlePrompt.trim().slice(0, 500)}"`
                : activeLocFull?.defaultRiddles?.[normalizedDiff]
                  ? `Current riddle the player sees: "${activeLocFull.defaultRiddles[normalizedDiff]}"`
                  : '',
              Array.isArray(hintsRevealed) && hintsRevealed.length > 0
                ? `Hints already revealed: ${hintsRevealed.slice(0, 3).join(' | ')}`
                : '',
            ]
              .filter(Boolean)
              .join('\n')
          : '';

      const contextSummary = [
        `You are the Cloudspire AI Guide, the helpful Himalayan expedition assistant for CLOUDSPIRE – DARJEELING.`,
        `Respond strictly in ${langName}.`,
        `Player progress: ${unlockedCount}/${totalSites} mysteries verified.`,
        liveWeatherNote,
        distanceNote,
        activeLocation
          ? isUnlocked
            ? `Player has unlocked: ${activeLocation.canonicalName}. Verified facts: ${activeLocation.verifiedFacts}. Feel free to share rich verified heritage stories, route tips, and highlights.`
            : `Player is currently investigating a HIDDEN MYSTERY CHECKPOINT (secret target: ${activeLocation.canonicalName}; verified context: ${activeLocation.verifiedFacts}). CRITICAL RULE: NEVER reveal, spell out, or name "${activeLocation.canonicalName}" or its exact GPS coordinates. Only offer poetic clues grounded in the facts and encourage them to solve the clue first, then travel within 100 m and verify a destination photo.\n${riddleContext}`
          : 'No specific destination selected yet.',
        `Only share verified, accurate history and safe Darjeeling tourism advice. Never fabricate historical dates or monuments. Keep replies concise (under 120 words) and helpful.`,
      ]
        .filter(Boolean)
        .join('\n');

      // Build clean alternating multi-turn Content history starting with a 'user' turn
      const sanitizedTurns: Array<{ role: 'user' | 'model'; text: string }> = [];
      for (const item of Array.isArray(history) ? history.slice(-8) : []) {
        const t = typeof item?.text === 'string' ? item.text.trim() : '';
        if (!t) continue;
        const mappedRole: 'user' | 'model' = item.role === 'user' ? 'user' : 'model';
        if (sanitizedTurns.length === 0 && mappedRole !== 'user') {
          // Skip leading welcome/assistant messages so conversation starts with 'user'
          continue;
        }
        const prev = sanitizedTurns[sanitizedTurns.length - 1];
        if (prev && prev.role === mappedRole) {
          prev.text = `${prev.text}\n${t}`;
        } else {
          sanitizedTurns.push({ role: mappedRole, text: t.slice(0, 800) });
        }
      }

      // Avoid duplicating the current prompt if client already included it at the tail
      const lastTurn = sanitizedTurns[sanitizedTurns.length - 1];
      if (lastTurn && lastTurn.role === 'user' && lastTurn.text === cleanMessage) {
        sanitizedTurns.pop();
      }
      sanitizedTurns.push({ role: 'user', text: cleanMessage.slice(0, 800) });

      const contents = sanitizedTurns.map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text }],
      }));

      const response = await generateWithConfiguredKeys({
        model: MODEL_TEXT,
        contents,
        config: {
          systemInstruction: contextSummary,
        },
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        res.status(502).json({
          error: 'Cloudspire AI returned an empty reply. Please try sending your question again.',
          code: 'EMPTY_RESPONSE',
          retryable: true,
        });
        return;
      }

      res.json({
        reply: replyText,
        language,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  app.use('/api', (req, res) => {
    res.status(404).json({
      error: `API endpoint ${req.path} was not found.`,
      code: 'API_ROUTE_NOT_FOUND',
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[CloudspireAPI] Unhandled error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Internal server error.',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  return app;
}
