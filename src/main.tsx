import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { initStore } from './app/store';
import { restoreAppearanceEarly } from './app/appearance';

restoreAppearanceEarly();

let waiting: ServiceWorker | null = null;

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (location.protocol !== 'https:' && !local) return;
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      const check = (w: ServiceWorker | null) => {
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            waiting = w;
            window.dispatchEvent(new Event('liftrank:update'));
          }
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) {
        waiting = reg.waiting;
        window.dispatchEvent(new Event('liftrank:update'));
      }
      reg.addEventListener('updatefound', () => check(reg.installing));
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => undefined));
    })
    .catch((e) => console.warn('Service Worker nicht registriert', e));
  // Nur bei echten Updates neu laden – nicht beim allerersten Übernehmen durch clients.claim()
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return;
    reloaded = true;
    location.reload();
  });
}

// „Neu laden“: wartenden Service Worker aktivieren; controllerchange lädt dann neu
window.addEventListener('liftrank:apply', () => {
  if (waiting) waiting.postMessage('skipWaiting');
  else location.reload();
});

// iOS: dauerhaften Speicher anfragen, damit Safari die Daten nicht löscht
navigator.storage?.persist?.().catch(() => undefined);

initStore();
registerSW();
createRoot(document.getElementById('root')!).render(<App updateReady={() => !!waiting} />);
