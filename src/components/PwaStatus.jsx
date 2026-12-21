import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export default function PwaStatus() {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('Service worker registration failed:', error);
    },
  });

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, []);

  return (
    <aside className="pwa-status-stack" aria-live="polite">
      {!isOnline && (
        <div className="pwa-status-message" role="status">
          You’re offline. Cached app pages and Quran text may still be available;
          live prayer times and location-based data need an internet connection.
        </div>
      )}
      {needRefresh && (
        <div className="pwa-status-message pwa-update-message" role="status">
          <span>A Roohi Hub update is ready.</span>
          <button
            className="pwa-status-button"
            type="button"
            onClick={() => updateServiceWorker(true)}
          >
            Update now
          </button>
          <button
            className="pwa-status-dismiss"
            type="button"
            onClick={() => setNeedRefresh(false)}
            aria-label="Dismiss update notice"
          >
            Later
          </button>
        </div>
      )}
    </aside>
  );
}
