/**
 * Progressive Web App (PWA) Registration & Install Manager
 *
 * - Automatically registers every visitor's browser with the ITU Service Worker (/sw.js)
 * - Captures `beforeinstallprompt` early (before React hydration completes)
 * - Accurately detects Android, iOS (Safari / Chrome / Edge / In-App), and Desktop browsers
 * - Tracks local PWA registration & installation state without touching backend logic
 */

const PWA_STORAGE_KEY = 'itu_pwa_user';
const DISMISS_STORAGE_KEY = 'itu_pwa_prompt_dismissed_at';
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

let deferredInstallPrompt = null;
let initialized = false;
let swRegistration = null;
const listeners = new Set();

function safeReadJson(key, fallback = null) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function detectPlatformInfo() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      os: 'desktop',
      browser: 'unknown',
      isIos: false,
      isAndroid: false,
      isMobile: false,
      isInAppBrowser: false,
      isStandalone: false,
    };
  }

  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIos || isAndroid || /Mobi|Mobile/i.test(ua);

  const isInAppBrowser = /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat|Twitter|LinkedInApp|wv\b/i.test(
    ua
  );

  let browser = 'other';
  if (isInAppBrowser) {
    browser = 'inapp';
  } else if (/SamsungBrowser/i.test(ua)) {
    browser = 'samsung';
  } else if (/EdgA|EdgiOS|Edg\//i.test(ua)) {
    browser = 'edge';
  } else if (/OPR\/|OPiOS|Opera/i.test(ua)) {
    browser = 'opera';
  } else if (/FxiOS|Firefox/i.test(ua)) {
    browser = 'firefox';
  } else if (/CriOS|Chrome/i.test(ua)) {
    browser = 'chrome';
  } else if (/Safari/i.test(ua)) {
    browser = 'safari';
  }

  const isStandalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches ||
      window.navigator.standalone === true ||
      document.referrer.startsWith('android-app://')
  );

  const os = isIos ? 'ios' : isAndroid ? 'android' : 'desktop';

  return {
    os,
    browser,
    isIos,
    isAndroid,
    isMobile,
    isInAppBrowser,
    isStandalone,
  };
}

function buildStateSnapshot() {
  const platform = detectPlatformInfo();
  const profile = safeReadJson(PWA_STORAGE_KEY, {});
  const isInstalled = Boolean(platform.isStandalone || profile?.installed);

  return {
    ...platform,
    isInstalled,
    canPromptNatively: Boolean(deferredInstallPrompt),
    swSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    swRegistered: Boolean(swRegistration || profile?.swRegistered),
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    pwaProfile: profile,
  };
}

function notifyListeners() {
  const snapshot = buildStateSnapshot();
  if (typeof window !== 'undefined') {
    window.__ITU_PWA__ = snapshot;
    window.dispatchEvent(new CustomEvent('itu-pwa-state-change', { detail: snapshot }));
  }
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // Isolate subscriber errors
    }
  });
}

function registerVisitorAsPwaUser(extra = {}) {
  const platform = detectPlatformInfo();
  const existing = safeReadJson(PWA_STORAGE_KEY, {});
  const now = new Date().toISOString();

  let visitorId = existing?.visitorId || null;
  if (!visitorId && typeof window !== 'undefined') {
    try {
      visitorId = window.localStorage.getItem('itu_visitor_id') || null;
    } catch {
      visitorId = null;
    }
  }

  const updated = {
    isPwaRegistered: true,
    visitorId,
    registeredAt: existing?.registeredAt || now,
    lastVisitAt: now,
    visitCount: (existing?.visitCount || 0) + (extra.incrementVisit ? 1 : 0),
    os: platform.os,
    browser: platform.browser,
    isStandalone: platform.isStandalone,
    installed: Boolean(existing?.installed || platform.isStandalone || extra.installed),
    installedAt:
      existing?.installedAt ||
      (platform.isStandalone || extra.installed ? now : null),
    swRegistered: Boolean(existing?.swRegistered || extra.swRegistered),
    swScope: extra.swScope || existing?.swScope || null,
  };

  safeWriteJson(PWA_STORAGE_KEY, updated);
  return updated;
}

async function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    swRegistration = registration;

    registerVisitorAsPwaUser({
      swRegistered: true,
      swScope: registration.scope,
    });

    // If an updated SW is waiting, activate it smoothly
    if (registration.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          installing.postMessage({ type: 'SKIP_WAITING' });
        }
      });
    });

    notifyListeners();
    return registration;
  } catch (error) {
    console.debug('[PWA] Service worker registration skipped:', error?.message || error);
    return null;
  }
}

export function initPwaManager() {
  if (typeof window === 'undefined' || initialized) {
    return buildStateSnapshot();
  }
  initialized = true;

  // Automatically register every visitor as a PWA user on visit
  registerVisitorAsPwaUser({ incrementVisit: true });

  // Capture Chrome/Edge/Android/Samsung native install prompt
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    notifyListeners();
  });

  // Track successful installation across browsers
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    registerVisitorAsPwaUser({ installed: true });
    notifyListeners();
  });

  // Track display-mode transitions (e.g. browser -> standalone)
  const standaloneMedia = window.matchMedia?.('(display-mode: standalone)');
  if (standaloneMedia?.addEventListener) {
    standaloneMedia.addEventListener('change', (e) => {
      if (e.matches) {
        registerVisitorAsPwaUser({ installed: true });
      }
      notifyListeners();
    });
  }

  window.addEventListener('online', notifyListeners);
  window.addEventListener('offline', notifyListeners);

  // Register Service Worker automatically when window loads (or immediately if ready)
  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', () => {
      registerServiceWorker();
    }, { once: true });
  }

  notifyListeners();
  return buildStateSnapshot();
}

export function getPwaState() {
  return buildStateSnapshot();
}

export function subscribePwaState(callback) {
  listeners.add(callback);
  callback(buildStateSnapshot());
  return () => {
    listeners.delete(callback);
  };
}

export async function promptNativeInstall() {
  if (!deferredInstallPrompt) {
    return { outcome: 'unavailable' };
  }

  const promptEvent = deferredInstallPrompt;
  try {
    await promptEvent.prompt();
    const choiceResult = await promptEvent.userChoice;
    deferredInstallPrompt = null;

    if (choiceResult?.outcome === 'accepted') {
      registerVisitorAsPwaUser({ installed: true });
    }
    notifyListeners();
    return { outcome: choiceResult?.outcome || 'dismissed' };
  } catch (error) {
    console.debug('[PWA] Native install prompt error:', error?.message || error);
    return { outcome: 'error', error };
  }
}

export function isPromptDismissedRecently() {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const dismissedAt = parseInt(raw, 10);
    if (Number.isNaN(dismissedAt)) return false;
    return Date.now() - dismissedAt < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function markPromptDismissed() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage failures
  }
}

export function openPwaInstallModal(preferredTab = null) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('itu-open-install-modal', { detail: { preferredTab } })
  );
}
