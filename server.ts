import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  calculateDistanceMeters,
  computeRewardXp,
  detectSuspiciousJump,
  scoreAnswerMatch,
} from './src/utils/questLogic';
import { getDifficultyLabel, SERVER_LOCATION_ANSWERS } from './server/riddleAnswers';
import {
  generateContentWithRetry,
  parseGeminiApiError,
  PRIMARY_GEMINI_MODEL,
} from './server/geminiHelper';
import { Coordinates, DifficultyLevel, LanguageCode } from './src/types/quest';

const PORT = Number(process.env.PORT) || 3000;
const MODEL_TEXT = PRIMARY_GEMINI_MODEL;

function sendGeminiError(res: Response, err: unknown) {
  const parsed = parseGeminiApiError(err);
  res.status(parsed.statusCode).json({
    error: parsed.userMessage,
    code: parsed.code,
    retryable: parsed.retryable,
  });
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));
  app.use('/api', rateLimit(80, 60_000));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'darjeeling-quest-ai',
      geminiConfigured: Boolean(getGeminiClient()),
      timestamp: new Date().toISOString(),
    });
  });

  // 1. Dynamic AI Riddle Generation
  app.post('/api/riddles/generate', async (req, res) => {
    try {
      const { locationId, difficulty = 'Explorer', language = 'en' } = req.body as {
        locationId?: string;
        difficulty?: DifficultyLevel;
        language?: LanguageCode;
      };

      const target = locationId ? SERVER_LOCATION_ANSWERS[locationId] : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid or unknown locationId.', code: 'INVALID_LOCATION' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Secrets. Add it to generate fresh AI riddles.',
          code: 'GEMINI_NOT_CONFIGURED',
        });
        return;
      }

      const langName = LANGUAGE_LABELS[language] || 'English';
      const promptText = [
        `Create an atmospheric 3-to-4 line treasure hunt riddle in ${langName} for the Darjeeling heritage landmark: "${target.canonicalName}".`,
        `Verified historical context: ${target.verifiedFacts}`,
        `Difficulty: ${difficulty} (${getDifficultyLabel(difficulty)}).`,
        `Strict rules:`,
        `1. Do NOT include the exact name "${target.canonicalName}" or obvious substrings in the riddle.`,
        `2. Keep historical details strictly grounded in the verified facts above—do not invent dates or legends.`,
        `3. Also provide 3 progressive hints (from subtle to clear) in ${langName}.`,
      ].join('\n');

      const response = await generateContentWithRetry(ai, {
        model: MODEL_TEXT,
        contents: promptText,
        config: {
          systemInstruction:
            'You are the master riddle designer for Darjeeling Quest AI. Craft evocative, historically accurate riddles and return valid JSON.',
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

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        riddle?: string;
        hints?: string[];
      };

      if (!parsed.riddle) {
        res.status(502).json({ error: 'Gemini returned an empty riddle payload.', code: 'EMPTY_RESPONSE', retryable: true });
        return;
      }

      res.json({
        riddleId: `ai-${target.id}-${Date.now()}`,
        locationId: target.id,
        difficulty,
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
      const target = locationId ? SERVER_LOCATION_ANSWERS[locationId] : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid locationId.' });
        return;
      }
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Secrets.',
          code: 'GEMINI_NOT_CONFIGURED',
        });
        return;
      }

      const langName = LANGUAGE_LABELS[language] || 'English';
      const response = await generateContentWithRetry(ai, {
        model: MODEL_TEXT,
        contents: `Target landmark: ${target.canonicalName}. Facts: ${target.verifiedFacts}. Current riddle: ${currentRiddle}. Give a single concise progressive hint (level ${hintLevel} of 3) in ${langName} without directly naming "${target.canonicalName}".`,
      });

      res.json({
        hint: (response.text ?? '').trim(),
        hintLevel,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 3. Server-Side Riddle + GPS Verification
  app.post('/api/riddles/verify', async (req, res) => {
    try {
      const {
        locationId,
        answer,
        difficulty = 'Explorer',
        hintsUsed = 0,
        streakDays = 1,
        playerCoords,
        prevCoords,
        elapsedSeconds = 60,
        demoMode = false,
      } = req.body as {
        locationId?: string;
        answer?: string;
        difficulty?: DifficultyLevel;
        hintsUsed?: number;
        streakDays?: number;
        playerCoords?: Coordinates | null;
        prevCoords?: Coordinates | null;
        elapsedSeconds?: number;
        demoMode?: boolean;
      };

      const target = locationId ? SERVER_LOCATION_ANSWERS[locationId] : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid locationId.' });
        return;
      }
      if (!answer || typeof answer !== 'string' || answer.trim().length < 2) {
        res.status(400).json({ error: 'Please enter an answer to decode the clue.' });
        return;
      }

      let isCorrect = scoreAnswerMatch(answer, target.acceptedAliases);
      let evaluationFeedback = isCorrect
        ? `Decoded! You identified ${target.canonicalName}.`
        : '';

      // Intelligent AI evaluation fallback for descriptive or multilingual answers
      if (!isCorrect) {
        const ai = getGeminiClient();
        if (ai) {
          const evalResponse = await generateContentWithRetry(ai, {
            model: MODEL_TEXT,
            contents: `Expected Darjeeling landmark: "${target.canonicalName}" (aliases: ${target.acceptedAliases.join(', ')}). Player submitted answer: "${answer.slice(0, 120)}". Is the player referring to this exact landmark (including minor spelling variations or translations in Bengali/Hindi/Nepali)?`,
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
          const parsed = JSON.parse((evalResponse.text ?? '{}').trim()) as {
            correct?: boolean;
            feedback?: string;
          };
          isCorrect = Boolean(parsed.correct);
          evaluationFeedback =
            parsed.feedback ||
            (isCorrect
              ? `Decoded! Welcome to ${target.canonicalName}.`
              : 'Not quite that landmark yet. Check the clues or consult QuestBot.');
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

      // Check GPS & anti-spoof speed
      let distanceMeters: number | null = null;
      let gpsVerified = Boolean(demoMode);
      let suspicious = false;
      let speedKmh = 0;

      if (playerCoords && typeof playerCoords.lat === 'number' && typeof playerCoords.lng === 'number') {
        distanceMeters = calculateDistanceMeters(playerCoords, target.coords);
        if (distanceMeters <= target.checkpointRadiusMeters) {
          gpsVerified = true;
        }
        if (!demoMode && prevCoords) {
          const jump = detectSuspiciousJump(prevCoords, playerCoords, elapsedSeconds);
          suspicious = jump.suspicious;
          speedKmh = jump.speedKmh;
        }
      }

      if (!gpsVerified) {
        res.json({
          correct: true,
          gpsVerified: false,
          distanceMeters,
          requiredRadiusMeters: target.checkpointRadiusMeters,
          feedback: `Riddle decoded for ${target.canonicalName}! Move within ${target.checkpointRadiusMeters}m of the checkpoint (or enable Demo GPS Teleport for presentation) to open the treasure chest.`,
          xpAwarded: 0,
        });
        return;
      }

      const xpAwarded = computeRewardXp(target.baseXp, difficulty, hintsUsed, streakDays);

      res.json({
        correct: true,
        gpsVerified: true,
        distanceMeters: distanceMeters ?? 0,
        xpAwarded,
        stampCode: target.stampCode,
        historyExplanation: target.verifiedFacts,
        feedback: evaluationFeedback,
        suspicious,
        speedKmh,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 4. Server-Side GPS + QR Verification
  app.post('/api/checkpoints/verify-gps', (req, res) => {
    const { locationId, playerCoords, qrToken, demoMode = false } = req.body as {
      locationId?: string;
      playerCoords?: Coordinates | null;
      qrToken?: string;
      demoMode?: boolean;
    };
    const target = locationId ? SERVER_LOCATION_ANSWERS[locationId] : undefined;
    if (!target) {
      res.status(400).json({ error: 'Invalid locationId.' });
      return;
    }

    if (qrToken && qrToken.trim().toUpperCase() === target.qrSecretToken) {
      res.json({
        verified: true,
        method: 'qr',
        distanceMeters: 0,
        stampCode: target.stampCode,
        historyExplanation: target.verifiedFacts,
      });
      return;
    }

    if (demoMode) {
      res.json({
        verified: true,
        method: 'demo',
        distanceMeters: 12,
        stampCode: target.stampCode,
        historyExplanation: target.verifiedFacts,
      });
      return;
    }

    if (!playerCoords) {
      res.status(400).json({ error: 'GPS coordinates unavailable. Enable location permissions.' });
      return;
    }

    const distanceMeters = calculateDistanceMeters(playerCoords, target.coords);
    const verified = distanceMeters <= target.checkpointRadiusMeters;
    res.json({
      verified,
      method: 'gps',
      distanceMeters,
      requiredRadiusMeters: target.checkpointRadiusMeters,
      stampCode: verified ? target.stampCode : null,
      historyExplanation: verified ? target.verifiedFacts : null,
    });
  });

  // 5. Gemini Multimodal AI Landmark Scanner
  app.post('/api/landmarks/scan', async (req, res) => {
    try {
      const {
        locationId,
        imageBase64,
        mimeType = 'image/jpeg',
        playerCoords,
        demoMode = false,
      } = req.body as {
        locationId?: string;
        imageBase64?: string;
        mimeType?: string;
        playerCoords?: Coordinates | null;
        demoMode?: boolean;
      };

      const target = locationId ? SERVER_LOCATION_ANSWERS[locationId] : undefined;
      if (!target) {
        res.status(400).json({ error: 'Invalid locationId.' });
        return;
      }
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please capture or upload a landmark photograph first.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Secrets for multimodal scanning.',
          code: 'GEMINI_NOT_CONFIGURED',
        });
        return;
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const response = await generateContentWithRetry(ai, {
        model: MODEL_TEXT,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: [
                `Analyze this photograph for a Darjeeling heritage treasure hunt checkpoint.`,
                `Expected landmark: "${target.canonicalName}".`,
                `Verified landmark facts: ${target.verifiedFacts}`,
                `Determine what the image depicts, whether it plausibly matches "${target.canonicalName}" (or Darjeeling heritage scenery near it), give a confidence score (0-100), and share authentic historical and cultural significance without inventing facts.`,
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

      const analysis = JSON.parse((response.text ?? '{}').trim()) as {
        detectedLandmark: string;
        matchesExpected: boolean;
        confidence: number;
        historicalSignificance: string;
        culturalInformation: string;
        feedback: string;
      };

      const distanceMeters = playerCoords
        ? calculateDistanceMeters(playerCoords, target.coords)
        : null;
      const gpsOk =
        Boolean(demoMode) ||
        (distanceMeters !== null && distanceMeters <= target.checkpointRadiusMeters);

      res.json({
        ...analysis,
        gpsVerified: gpsOk,
        distanceMeters,
        checkpointUnlocked: Boolean(analysis.matchesExpected && analysis.confidence >= 55 && gpsOk),
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 6. Multilingual QuestBot Adventure Assistant
  app.post('/api/questbot/chat', async (req, res) => {
    try {
      const {
        message,
        language = 'en',
        activeLocationId,
        unlockedCount = 0,
        history = [],
      } = req.body as {
        message?: string;
        language?: LanguageCode;
        activeLocationId?: string;
        unlockedCount?: number;
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      };

      if (!message || typeof message !== 'string') {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Secrets. Add your key to chat with QuestBot.',
          code: 'GEMINI_NOT_CONFIGURED',
        });
        return;
      }

      const activeLocation = activeLocationId
        ? SERVER_LOCATION_ANSWERS[activeLocationId]
        : undefined;
      const langName = LANGUAGE_LABELS[language] || 'English';
      const contextSummary = [
        `You are QuestBot, the friendly Himalayan expedition guide for Darjeeling Quest AI.`,
        `Respond strictly in ${langName}.`,
        `Player progress: ${unlockedCount}/9 stamps unlocked.`,
        activeLocation
          ? `Player is currently tracking: ${activeLocation.canonicalName} (${activeLocation.coords.lat}, ${activeLocation.coords.lng}). Do NOT spoil the direct riddle answer if the player asks for a hint—give a poetic clue instead.`
          : 'No specific destination selected yet.',
        `Only share verified, accurate history and safe Darjeeling tourism advice. Never fabricate historical dates or monuments. Keep replies concise (under 110 words) and helpful.`,
      ].join('\n');

      const recentHistory = history
        .slice(-6)
        .map((h) => `${h.role === 'user' ? 'Explorer' : 'QuestBot'}: ${h.text}`)
        .join('\n');

      const response = await generateContentWithRetry(ai, {
        model: MODEL_TEXT,
        contents: `${recentHistory ? recentHistory + '\n' : ''}Explorer: ${message.slice(0, 600)}`,
        config: {
          systemInstruction: contextSummary,
        },
      });

      res.json({
        reply: (response.text ?? '').trim(),
        language,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Darjeeling Quest AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
