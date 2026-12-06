const IOS_DISMISS_KEY = "cp_ios_install_dismissed_until";
const DISMISS_DAYS = 7;

export interface DeviceInstallState {
  isIosSafari: boolean;
  isStandalone: boolean;
  supportsPush: boolean;
  isDismissed: boolean;
}

export function detectDeviceInstallState(): DeviceInstallState {
  if (typeof window === "undefined") {
    return {
      isIosSafari: false,
      isStandalone: false,
      supportsPush: false,
      isDismissed: false,
    };
  }

  const ua = window.navigator.userAgent || "";
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);

  const navWithStandalone = window.navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(navWithStandalone.standalone);

  const supportsPush =
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  let isDismissed = false;
  try {
    const raw = window.localStorage.getItem(IOS_DISMISS_KEY);
    if (raw) {
      isDismissed = Number(raw) > Date.now();
    }
  } catch {
    isDismissed = false;
  }

  return {
    isIosSafari: isIosDevice && isSafari && !isStandalone,
    isStandalone,
    supportsPush,
    isDismissed,
  };
}

export function dismissIosInstallGuide(): void {
  if (typeof window === "undefined") return;
  try {
    const until = Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000;
    window.localStorage.setItem(IOS_DISMISS_KEY, String(until));
  } catch {
    // Ignore storage issues
  }
}

export function resetIosInstallDismissal(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(IOS_DISMISS_KEY);
  } catch {
    // Ignore
  }
}
