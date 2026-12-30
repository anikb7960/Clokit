import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register the PWA service worker with immediate auto-updates so any change
// deployed to the website automatically updates installed mobile/desktop apps.
if ('serviceWorker' in navigator) {
  const UPDATE_INTERVAL_MS = 30 * 60 * 1000;
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkForUpdate = () => {
        if (!navigator.onLine) return;
        void registration.update().catch(() => {
          // Ignore transient offline/network update failures.
        });
      };

      // Check immediately, whenever the app returns to foreground, and on reconnect.
      checkForUpdate();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      });
      window.addEventListener('online', checkForUpdate);
      window.setInterval(checkForUpdate, UPDATE_INTERVAL_MS);
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
