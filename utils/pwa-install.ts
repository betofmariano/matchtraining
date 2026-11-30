import { WEB_APP_ORIGIN } from '@/constants/web-app';

export type DeviceChoice = 'android' | 'ios';

export type DisplayModeName =
  | 'fullscreen'
  | 'standalone'
  | 'minimal-ui'
  | 'window-controls-overlay'
  | 'browser';

export type InstallationMode = 'installed' | 'browser' | 'unknown';

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

export type InstallPrompt = {
  prompt: () => Promise<void> | void;
  userChoice: Promise<{ outcome: string }>;
};

const INSTALLED_DISPLAY_MODES: DisplayModeName[] = [
  'fullscreen',
  'standalone',
  'minimal-ui',
  'window-controls-overlay',
];

const DISPLAY_MODE_QUERY: DisplayModeName[] = [...INSTALLED_DISPLAY_MODES, 'browser'];

export function displayModeFromMatches(matches: (query: string) => boolean): DisplayModeName | null {
  return DISPLAY_MODE_QUERY.find((mode) => matches(`(display-mode: ${mode})`)) ?? null;
}

export function resolveInstallationMode(input: {
  displayMode: DisplayModeName | null;
  navigatorStandalone?: boolean;
  appInstalledFlag?: boolean;
}): InstallationMode {
  if (input.appInstalledFlag || input.navigatorStandalone === true) {
    return 'installed';
  }

  if (input.displayMode != null && INSTALLED_DISPLAY_MODES.includes(input.displayMode)) {
    return 'installed';
  }

  if (input.displayMode === 'browser' || input.navigatorStandalone === false) {
    return 'browser';
  }

  return 'unknown';
}

export function isHandheldDevice(input: {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
  mobileClientHint?: boolean | null;
}): boolean {
  if (
    detectDevice(input.userAgent, {
      platform: input.platform,
      maxTouchPoints: input.maxTouchPoints,
    }) != null
  ) {
    return true;
  }
  return input.mobileClientHint === true;
}

export function installInvitationVisibility(
  isWeb: boolean,
  mode: InstallationMode,
  handheld: boolean,
): { entry: boolean; menu: boolean } {
  if (!isWeb || mode === 'installed' || !handheld) {
    return { entry: false, menu: false };
  }

  return { entry: true, menu: true };
}

export function detectDevice(
  userAgent: string,
  options?: { platform?: string; maxTouchPoints?: number },
): DeviceChoice | null {
  const ua = userAgent ?? '';
  const ipadDesktop = options?.platform === 'MacIntel' && (options.maxTouchPoints ?? 0) > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || ipadDesktop) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return null;
}

export function detectInAppBrowser(userAgent: string): boolean {
  return /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|FBIOS/i.test(userAgent ?? '');
}

export type IosBrowserName = 'safari' | 'chrome';

export function detectIosBrowser(userAgent: string): IosBrowserName | null {
  const ua = userAgent ?? '';
  if (/FxiOS|EdgiOS|OPiOS|OPT\//i.test(ua)) {
    return null;
  }
  if (/CriOS/i.test(ua) || (/Chrome/i.test(ua) && !/Edg|OPR|Opera/i.test(ua))) {
    return 'chrome';
  }
  if (/Safari/i.test(ua)) {
    return 'safari';
  }
  return null;
}

export function resolvePublicAppUrl(hostname: string, origin: string): string {
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1') {
    return origin || WEB_APP_ORIGIN;
  }
  return WEB_APP_ORIGIN;
}

export function consumeInstallPrompt(event: InstallPrompt | null): Promise<InstallOutcome> {
  if (!event) {
    return Promise.resolve('unavailable');
  }

  try {
    const prompted = event.prompt();
    const pending =
      prompted != null && typeof (prompted as Promise<void>).then === 'function'
        ? (prompted as Promise<void>)
        : Promise.resolve();

    return pending
      .then(() => event.userChoice)
      .then((choice) => (choice.outcome === 'accepted' ? 'accepted' : 'dismissed'))
      .catch(() => 'unavailable' as const);
  } catch {
    return Promise.resolve('unavailable');
  }
}

export async function copyTextWithFallback(
  text: string,
  deps: {
    writeText?: (value: string) => Promise<void>;
    fallbackCopy?: () => boolean;
  },
): Promise<boolean> {
  if (deps.writeText) {
    try {
      await deps.writeText(text);
      return true;
    } catch {
      // A cópia pela API do navegador pode falhar fora de um contexto seguro.
    }
  }

  try {
    return deps.fallbackCopy?.() ?? false;
  } catch {
    return false;
  }
}
