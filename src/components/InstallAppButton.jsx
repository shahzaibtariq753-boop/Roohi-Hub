import { useEffect, useRef, useState } from 'react';
import { trackInstall } from '../analytics.js';

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isAppleMobile() {
  return (
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1)
  );
}

function isAndroidMobile() {
  return /android/i.test(window.navigator.userAgent);
}

export default function InstallAppButton() {
  const installPrompt = useRef(null);
  const [canInstall, setCanInstall] = useState(false);
  const appleMobile = isAppleMobile();
  const androidMobile = isAndroidMobile();
  const [installed, setInstalled] = useState(isStandalone);
  const [showIosInstructions, setShowIosInstructions] = useState(false);
  const [installError, setInstallError] = useState('');

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const updateInstalled = () => setInstalled(isStandalone());
    const handleInstallPrompt = (event) => {
      event.preventDefault();
      installPrompt.current = event;
      setCanInstall(true);
    };
    const handleInstalled = () => {
      installPrompt.current = null;
      setCanInstall(false);
      setInstalled(true);
      trackInstall();
    };

    updateInstalled();
    displayMode.addEventListener?.('change', updateInstalled);
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      displayMode.removeEventListener?.('change', updateInstalled);
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function handleInstall() {
    setInstallError('');
    if (!installPrompt.current) {
      setShowIosInstructions(true);
      return;
    }

    try {
      const prompt = installPrompt.current;
      await prompt.prompt();
      const choice = await prompt.userChoice;
      installPrompt.current = null;
      setCanInstall(false);
      if (choice.outcome === 'accepted') setInstalled(true);
    } catch (error) {
      console.error('Could not open the app installation prompt:', error);
      setInstallError(
        'Installation could not start. Try your browser’s install menu.',
      );
    }
  }

  if (installed || (!canInstall && !appleMobile && !androidMobile)) return null;

  return (
    <>
      <button
        className="install-app-button"
        type="button"
        onClick={handleInstall}
        aria-label="Install Roohi Hub"
        title="Install Roohi Hub"
      >
        <span className="install-app-icon" aria-hidden="true">↓</span>
        <span className="install-app-label">Install</span>
      </button>
      {installError && (
        <span className="sr-only" role="status">{installError}</span>
      )}
      {showIosInstructions && (
        <div
          className="install-help-backdrop"
          onClick={() => setShowIosInstructions(false)}
        >
          <section
            className="install-help-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="installHelpTitle"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="install-help-close"
              type="button"
              onClick={() => setShowIosInstructions(false)}
              aria-label="Close installation instructions"
            >
              ×
            </button>
            <span className="install-help-mark" aria-hidden="true">☾</span>
            <h2 id="installHelpTitle">
              {appleMobile
                ? 'Add Roohi Hub to your Home Screen'
                : 'Install Roohi Hub on Android'}
            </h2>
            <p>
              {appleMobile ? (
                <>
                  In Safari, tap the Share button, then choose
                  {' '}<strong>Add to Home Screen</strong> and confirm.
                </>
              ) : (
                <>
                  In Chrome, open the menu and choose
                  {' '}<strong>Install app</strong> or
                  {' '}<strong>Add to Home screen</strong>.
                </>
              )}
            </p>
            <p className="install-help-note">
              {appleMobile
                ? 'iPhone installation is available through Safari’s Share menu. Keep in mind that alarms can be delayed when iOS suspends the app.'
                : 'If no install prompt appears, your browser may not support installation. Scheduled alarms can be delayed when the app is in the background.'}
            </p>
            <button
              className="primary-button"
              type="button"
              onClick={() => setShowIosInstructions(false)}
            >
              Got it
            </button>
          </section>
        </div>
      )}
    </>
  );
}
