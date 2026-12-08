import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

const reportedMessages = new Set<string>();
function sendClientCrash(message: string, stack?: string) {
  const clean = (message || '').trim().slice(0, 300);
  if (!clean || reportedMessages.has(clean)) return;
  reportedMessages.add(clean);
  fetch('/api/telemetry/crash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      severity: 'error',
      message: clean,
      stack: stack ? stack.slice(0, 1500) : undefined,
      path: window.location.pathname,
    }),
  }).catch(() => {});
}

window.addEventListener('error', (event) => {
  sendClientCrash(
    event.message || 'Uncaught window error',
    event.error instanceof Error ? event.error.stack : `${event.filename}:${event.lineno}`
  );
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  const msg =
    reason instanceof Error
      ? reason.message
      : typeof reason === 'string'
      ? reason
      : 'Unhandled Promise Rejection';
  sendClientCrash(msg, reason instanceof Error ? reason.stack : undefined);
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
