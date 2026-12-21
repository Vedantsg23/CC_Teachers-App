import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initPwa } from './app/pwa';
import './index.css';

initPwa();

const EXPECTED = new Set(['AccessError', 'NotFoundError']);

createRoot(document.getElementById('root')!, {
  // Access-denied / not-found are expected (e.g. another class's link) and are
  // shown to the teacher by the page's error boundary — don't log them.
  onCaughtError(error, info) {
    if (error instanceof Error && EXPECTED.has(error.name)) return;
    console.error(error, info.componentStack);
  },
  // A page that re-renders just as its record is deleted (e.g. a student being
  // removed before the app moves to the list) throws not-found once; React then
  // renders again without it. That is expected too — report only other errors.
  onRecoverableError(error) {
    const cause = error instanceof Error ? error.cause : undefined;
    if (cause instanceof Error && EXPECTED.has(cause.name)) return;
    if (typeof reportError === 'function') reportError(error);
    else console.error(error);
  },
}).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
