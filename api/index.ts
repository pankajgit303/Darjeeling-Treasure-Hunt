import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server/apiApp';

const app = createApiApp();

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
    req._body = true;
  }

  return app(
    req as unknown as Parameters<typeof app>[0],
    res as unknown as Parameters<typeof app>[1]
  );
}
