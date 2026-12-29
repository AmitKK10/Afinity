import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/manrope';
import App from './App.tsx';
import { isVaultMutationInProgress } from './services/backupRestoreService';
import { hasUnsavedForms } from './utils/appSafety';
import { tryGuardedReload } from './utils/lazyWithRetry';
import './index.css';

// Recover cleanly from stale Vite/chunk manifests after restarts or deployments
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    if (!isVaultMutationInProgress() && !hasUnsavedForms()) {
      event.preventDefault();
      tryGuardedReload();
    }
  });
}

// Register PWA Service Worker only in production; in dev clean up any stale SW/caches
// so Vite pre-bundled dependencies never mix mismatched React chunk hashes.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          const notifyUpdate = (worker: ServiceWorker | null) => {
            if (!worker) return;
            window.dispatchEvent(
              new CustomEvent('afinity-sw-update-available', {
                detail: { registration: reg, worker },
              })
            );
          };

          // Already waiting on initial load
          if (reg.waiting && navigator.serviceWorker.controller) {
            notifyUpdate(reg.waiting);
          }

          // Future updates found during session
          reg.addEventListener('updatefound', () => {
            const installingWorker = reg.installing;
            if (!installingWorker) return;
            installingWorker.addEventListener('statechange', () => {
              if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                notifyUpdate(installingWorker);
              }
            });
          });
        })
        .catch((err) => {
          console.warn('[SW] Registration note:', err);
        });
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys.filter((k) => k.startsWith('afinity-vault-')).map((k) => caches.delete(k))
          )
        )
        .catch(() => {});
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
