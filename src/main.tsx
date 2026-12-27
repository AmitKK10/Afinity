import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/manrope';
import App from './App.tsx';
import './index.css';

// Register PWA Service Worker with non-intrusive, message-driven update flow
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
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
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
