import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

type GmpFallbackReason = 'quota' | 'auth' | 'error';

declare global {
  interface Window {
    gm_authFailure?: () => void;
    __gmpFallbackReason?: GmpFallbackReason;
    __gmpFallbackErrorCode?: string;
  }
}

function dispatchMapsFallback(reason: GmpFallbackReason, errorCode?: string): void {
  window.__gmpFallbackReason = reason;
  if (errorCode) {
    window.__gmpFallbackErrorCode = errorCode;
  }
  window.dispatchEvent(
    new CustomEvent('gmp-map-fallback', { detail: { reason, errorCode } })
  );
  if (reason === 'quota') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

// Tier 1 Maps Quota & Auth Detection (Case A Auto-Provisioned Demo Key & blocked/restricted keys)
const prevGmAuthFailure = window.gm_authFailure;
window.gm_authFailure = () => {
  dispatchMapsFallback('auth', window.__gmpFallbackErrorCode || 'AuthFailure');
  if (typeof prevGmAuthFailure === 'function') {
    try {
      prevGmAuthFailure();
    } catch {
      // Ignore chained handler errors
    }
  }
};

const QUOTA_ERROR_PATTERNS = ['OverQuotaMapError', 'QuotaExceededError'];
const AUTH_ERROR_PATTERNS = [
  'ApiTargetBlockedMapError',
  'RefererNotAllowedMapError',
  'InvalidKeyMapError',
  'BillingNotEnabledMapError',
  'ApiNotActivatedMapError',
  'ApiProjectMapError',
  'DeletedApiProjectMapError',
  'MissingKeyMapError',
  'UnauthorizedURLForClientIdMapError',
  'Google Maps JavaScript API error:',
];

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  const quotaMatch = QUOTA_ERROR_PATTERNS.find((pattern) => msg.includes(pattern));
  if (quotaMatch) {
    dispatchMapsFallback('quota', quotaMatch);
    return;
  }
  const authMatch = AUTH_ERROR_PATTERNS.find((pattern) => msg.includes(pattern));
  if (authMatch) {
    const codeMatch = msg.match(/\b([A-Za-z]+MapError)\b/)?.[1] || authMatch;
    dispatchMapsFallback('auth', codeMatch);
  }
};

if (typeof window !== 'undefined' && import.meta.env.DEV) {
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
      .catch(() => {});
  }
  if ('caches' in window) {
    void caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.includes('workbox') || k.includes('vite') || k.includes('precache'))
            .map((k) => caches.delete(k))
        )
      )
      .catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(<App />);
