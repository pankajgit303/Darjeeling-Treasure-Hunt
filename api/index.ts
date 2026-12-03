import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server/apiApp.js';

let cachedApp: ReturnType<typeof createApiApp> | null = null;
function getApp() {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}

type VercelRequest = IncomingMessage & {
  url?: string;
  body?: unknown;
  readableEnded?: boolean;
  _body?: boolean;
};

export default function handler(req: VercelRequest, res: ServerResponse) {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://localhost');
  const forwardedPath = parsed.searchParams.get('__vercel_path');

  if (forwardedPath !== null) {
    parsed.searchParams.delete('__vercel_path');
    const qs = parsed.searchParams.toString();
    const cleanPath = forwardedPath.replace(/^\/+/, '');
    req.url = `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
  } else if (parsed.pathname === '/api' || parsed.pathname === '/api/index') {
    const qs = parsed.searchParams.toString();
    req.url = `/api/health${qs ? `?${qs}` : ''}`;
  }

  // If Vercel's Node runtime already parsed the request body, mark it as parsed for Express
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        req.body = JSON.parse(req.body);
      } catch {
        // Keep raw string body if non-JSON
      }
    }
    req._body = true;
  }

  try {
    const app = getApp();
    return app(
      req as unknown as Parameters<typeof app>[0],
      res as unknown as Parameters<typeof app>[1]
    );
  } catch (err) {
    console.error('[api/index] Handler exception:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Serverless API handler error.',
          code: 'SERVERLESS_HANDLER_ERROR',
        })
      );
    }
  }
}
