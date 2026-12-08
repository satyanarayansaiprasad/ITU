import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MoreVertical,
  PlusSquare,
  Share,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getPwaState,
  isPromptDismissedRecently,
  markPromptDismissed,
  promptNativeInstall,
  subscribePwaState,
} from '../utils/pwaManager';

/**
 * Automatic PWA "Install App" prompt & cross-platform (Android / iOS) install guide.
 * Preserves existing website layout and adds an app-like experience.
 */
const PwaInstallPrompt = () => {
  const [pwaState, setPwaState] = useState(() => getPwaState());
  const [showBanner, setShowBanner] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [activeTab, setActiveTab] = useState(() =>
    pwaState.isIos ? 'ios' : 'android'
  );
  const [installSuccess, setInstallSuccess] = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribePwaState((nextState) => {
      setPwaState((prev) => {
        if (!prev.isInstalled && nextState.isInstalled) {
          setInstallSuccess(true);
          setShowBanner(false);
          setShowGuideModal(false);
          setTimeout(() => setInstallSuccess(false), 5000);
        }
        return nextState;
      });
    });

    const handleOpenModal = (event) => {
      const preferred = event?.detail?.preferredTab;
      if (preferred === 'ios' || preferred === 'android') {
        setActiveTab(preferred);
      } else {
        const current = getPwaState();
        setActiveTab(current.isIos ? 'ios' : 'android');
      }
      setShowGuideModal(true);
    };

    window.addEventListener('itu-open-install-modal', handleOpenModal);

    return () => {
      unsubscribe();
      window.removeEventListener('itu-open-install-modal', handleOpenModal);
    };
  }, []);

  // Track offline/online transitions for app-like feedback
  useEffect(() => {
    if (!pwaState.isOnline) {
      setWasOffline(true);
      setShowReconnected(false);
    } else if (wasOffline) {
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
        setWasOffline(false);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [pwaState.isOnline, wasOffline]);

  // Automatically display the Install App prompt to non-installed visitors
  useEffect(() => {
    if (pwaState.isInstalled || isPromptDismissedRecently()) {
      setShowBanner(false);
      return;
    }

    const delay = pwaState.canPromptNatively ? 1200 : 2500;
    const timer = setTimeout(() => {
      const latest = getPwaState();
      if (!latest.isInstalled && !isPromptDismissedRecently()) {
        setShowBanner(true);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [pwaState.isInstalled, pwaState.canPromptNatively]);

  const handleDismissBanner = () => {
    markPromptDismissed();
    setShowBanner(false);
  };

  const handleInstallClick = async () => {
    if (pwaState.canPromptNatively) {
      const result = await promptNativeInstall();
      if (result.outcome === 'accepted') {
        setShowBanner(false);
        setShowGuideModal(false);
        return;
      }
      if (result.outcome === 'dismissed') {
        // Keep instructions available if user cancelled native prompt
        return;
      }
    }

    setActiveTab(pwaState.isIos ? 'ios' : 'android');
    setShowGuideModal(true);
  };

  const handleOpenInstructions = () => {
    setActiveTab(pwaState.isIos ? 'ios' : 'android');
    setShowGuideModal(true);
  };

  return (
    <>
      {/* Network connectivity status pill (shown only when offline or just reconnected) */}
      {!pwaState.isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-2 rounded-full bg-amber-950/95 border border-amber-400/40 text-amber-100 text-xs sm:text-sm font-medium shadow-xl backdrop-blur-md"
        >
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Offline mode — browsing cached ITU content</span>
        </div>
      )}

      {pwaState.isOnline && showReconnected && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-950/95 border border-emerald-400/40 text-emerald-100 text-xs sm:text-sm font-medium shadow-xl backdrop-blur-md"
        >
          <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Back online</span>
        </div>
      )}

      {/* Post-install confirmation toast */}
      {installSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#0E2A4E] border border-emerald-400/40 text-white shadow-2xl max-w-sm"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold">ITU App Installed</p>
            <p className="text-xs text-blue-100/80">
              Launch Indian Taekwondo Union directly from your home screen.
            </p>
          </div>
        </div>
      )}

      {/* Automatic Install App Banner */}
      {showBanner && !pwaState.isInstalled && (
        <aside
          aria-label="Install Indian Taekwondo Union App"
          className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-[400px] z-[55] rounded-2xl bg-gradient-to-br from-[#0B2545] via-[#0E2A4E] to-[#133863] text-white border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-lg p-4 transition-all duration-300"
        >
          {/* Subtle tricolor top accent */}
          <div
            aria-hidden="true"
            className="absolute top-0 left-6 right-6 h-[3px] rounded-b-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808]"
          />

          <div className="flex items-start gap-3.5 pt-1">
            <img
              src="/icons/icon-192x192.png"
              alt="ITU App Icon"
              className="w-12 h-12 rounded-xl bg-white/95 p-0.5 object-contain shrink-0 shadow-md border border-white/25"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-orange-300">
                    <ShieldCheck className="w-3 h-3" />
                    Official ITU App
                  </span>
                  <h3 className="text-sm sm:text-base font-bold leading-snug text-white">
                    Install Indian Taekwondo Union
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleDismissBanner}
                  aria-label="Dismiss install prompt"
                  className="p-1.5 -mr-1 -mt-1 rounded-lg text-blue-200/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#D2E3FB] mt-1 leading-relaxed">
                {pwaState.isIos
                  ? 'Add ITU to your iPhone or iPad Home Screen for instant launch and offline support.'
                  : 'Install for quick home-screen launch, offline access, and an app-like experience.'}
              </p>

              <div className="flex flex-wrap items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-orange-600/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install App</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenInstructions}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-blue-100 transition-colors cursor-pointer"
                >
                  {pwaState.isIos ? 'iOS Steps' : 'How to Install'}
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Platform-Specific Install Instructions Modal (Android & iOS) */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-modal-title"
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full sm:max-w-md bg-[#0B2545] text-white rounded-t-3xl sm:rounded-3xl border border-white/15 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative px-5 pt-5 pb-4 bg-gradient-to-r from-[#0B2545] to-[#133863] border-b border-white/10">
              <div
                aria-hidden="true"
                className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF9933] via-white to-[#138808]"
              />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/icons/icon-192x192.png"
                    alt="ITU Logo"
                    className="w-11 h-11 rounded-xl bg-white p-0.5 object-contain border border-white/20"
                  />
                  <div>
                    <h2
                      id="pwa-install-modal-title"
                      className="text-base sm:text-lg font-bold text-white"
                    >
                      Install ITU App
                    </h2>
                    <p className="text-xs text-[#D2E3FB]">
                      Add to Home Screen on Android &amp; iOS
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  aria-label="Close installation guide"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Platform Switcher Tabs */}
              <div className="grid grid-cols-2 gap-2 mt-4 p-1 rounded-xl bg-black/25 border border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveTab('android')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'android'
                      ? 'bg-orange-500 text-white shadow'
                      : 'text-blue-100/80 hover:text-white'
                  }`}
                >
                  Android / Chrome
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ios')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'ios'
                      ? 'bg-orange-500 text-white shadow'
                      : 'text-blue-100/80 hover:text-white'
                  }`}
                >
                  iPhone / iPad (iOS)
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {pwaState.isInAppBrowser && (
                <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-100 leading-relaxed flex items-start gap-2.5">
                  <ExternalLink className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-200">
                      In-App Browser Detected
                    </p>
                    <p className="mt-0.5">
                      For the best installation experience, tap the menu or Share icon and choose{' '}
                      <span className="font-semibold text-white">
                        {pwaState.isIos ? 'Open in Safari' : 'Open in Chrome'}
                      </span>{' '}
                      first.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'android' ? (
                <div className="space-y-3">
                  {pwaState.canPromptNatively && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await promptNativeInstall();
                        if (res.outcome === 'accepted') {
                          setShowGuideModal(false);
                        }
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-600/25 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Install Now (One-Tap)</span>
                    </button>
                  )}

                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                      <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <div>
                        <p className="font-semibold text-white">
                          Open in Chrome, Edge, or Samsung Internet
                        </p>
                        <p className="text-xs text-[#D2E3FB] mt-0.5">
                          Make sure you are visiting{' '}
                          <span className="font-medium text-white">taekwondounion.com</span>{' '}
                          in your mobile browser.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                      <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <div>
                        <p className="font-semibold text-white flex items-center gap-1.5">
                          Tap Browser Menu <MoreVertical className="w-4 h-4 text-orange-300 inline" />
                        </p>
                        <p className="text-xs text-[#D2E3FB] mt-0.5">
                          Tap the three-dots menu in the top-right corner (or bottom bar in Samsung Internet).
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                      <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <div>
                        <p className="font-semibold text-white flex items-center gap-1.5">
                          Select &ldquo;Install App&rdquo; or &ldquo;Add to Home screen&rdquo;
                        </p>
                        <p className="text-xs text-[#D2E3FB] mt-0.5">
                          Confirm by tapping <span className="font-semibold text-white">Install</span>.
                          The ITU app icon will appear on your home screen &amp; app drawer.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                    <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <p className="font-semibold text-white">
                        Open in Safari (or Chrome on iOS 16.4+)
                      </p>
                      <p className="text-xs text-[#D2E3FB] mt-0.5">
                        Apple requires Safari (or iOS 16.4+ browsers with Share support) to install web apps.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                    <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div>
                      <p className="font-semibold text-white flex items-center gap-1.5">
                        Tap the Share Button{' '}
                        <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-blue-500/25 border border-blue-400/40 text-blue-200">
                          <Share className="w-3.5 h-3.5" />
                        </span>
                      </p>
                      <p className="text-xs text-[#D2E3FB] mt-0.5">
                        Look for the square-with-arrow Share icon at the bottom bar in Safari (or top-right on iPad / Chrome iOS).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                    <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <div>
                      <p className="font-semibold text-white flex items-center gap-1.5">
                        Tap &ldquo;Add to Home Screen&rdquo;{' '}
                        <PlusSquare className="w-4 h-4 text-orange-300 inline" />
                      </p>
                      <p className="text-xs text-[#D2E3FB] mt-0.5">
                        Scroll down the Share sheet and tap{' '}
                        <span className="font-semibold text-white">Add to Home Screen</span>, then tap{' '}
                        <span className="font-semibold text-white">Add</span> in the top-right.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
                    <Smartphone className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-100 leading-relaxed">
                      Once added, tap the <span className="font-semibold text-white">ITU</span> icon on your Home Screen to launch in full-screen app mode with splash screen and offline support.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-black/20 border-t border-white/10 flex items-center justify-between gap-3">
              <span className="text-[11px] text-blue-200/75">
                Works offline • No app store download needed
              </span>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PwaInstallPrompt;
