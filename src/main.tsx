import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

type GmpFallbackReason = 'quota' | 'auth' | 'error';

declare global {
  interface Window {
    gm_authFailure?: () => void;
    __gmpFallbackReason?: GmpFallbackReason;
  }
}

function dispatchMapsFallback(reason: GmpFallbackReason): void {
  window.__gmpFallbackReason = reason;
  window.dispatchEvent(new CustomEvent('gmp-map-fallback', { detail: { reason } }));
  if (reason === 'quota') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

// Tier 1 Maps Quota & Auth Detection (Case A Auto-Provisioned Demo Key & blocked/restricted keys)
const prevGmAuthFailure = window.gm_authFailure;
window.gm_authFailure = () => {
  dispatchMapsFallback('auth');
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
  if (QUOTA_ERROR_PATTERNS.some((pattern) => msg.includes(pattern))) {
    dispatchMapsFallback('quota');
  } else if (AUTH_ERROR_PATTERNS.some((pattern) => msg.includes(pattern))) {
    dispatchMapsFallback('auth');
  }
};

createRoot(document.getElementById('root')!).render(<App />);
