import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { WEB_APP_ORIGIN } from '@/constants/web-app';
import {
  consumeInstallPrompt,
  copyTextWithFallback,
  detectDevice,
  detectInAppBrowser,
  displayModeFromMatches,
  installInvitationVisibility,
  isHandheldDevice,
  resolveInstallationMode,
  resolvePublicAppUrl,
  type DeviceChoice,
  type InstallationMode,
  type InstallOutcome,
  type InstallPrompt,
} from '@/utils/pwa-install';

export type PwaInstallState = {
  mode: InstallationMode;
  device: DeviceChoice | null;
  inApp: boolean;
  promptDisponivel: boolean;
  mostrarEntrada: boolean;
  mostrarMenu: boolean;
  endereco: string;
};

type BeforeInstallPromptEvent = Event & InstallPrompt;

declare global {
  interface Window {
    __matchtrainingDeferredInstall?: BeforeInstallPromptEvent | null;
    __matchtrainingAppInstalled?: boolean;
  }

  interface Navigator {
    standalone?: boolean;
    userAgentData?: { mobile?: boolean };
  }
}

const OCULTO: PwaInstallState = {
  mode: 'unknown',
  device: null,
  inApp: false,
  promptDisponivel: false,
  mostrarEntrada: false,
  mostrarMenu: false,
  endereco: '',
};

let estado: PwaInstallState = OCULTO;
const ouvintes = new Set<() => void>();
let capturaIniciada = false;
let fechamentoAndroidPedido = false;

function publicar(proximo: PwaInstallState) {
  estado = proximo;
  ouvintes.forEach((ouvinte) => ouvinte());
}

function lerEstadoInstalacao(): PwaInstallState {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return OCULTO;
  }

  const displayMode = displayModeFromMatches((query) => window.matchMedia(query).matches);
  const mode = resolveInstallationMode({
    displayMode,
    navigatorStandalone: window.navigator.standalone,
    appInstalledFlag: window.__matchtrainingAppInstalled === true,
  });
  const userAgent = window.navigator.userAgent ?? '';
  const device = detectDevice(userAgent, {
    platform: window.navigator.platform,
    maxTouchPoints: window.navigator.maxTouchPoints,
  });
  const handheld = isHandheldDevice({
    userAgent,
    platform: window.navigator.platform,
    maxTouchPoints: window.navigator.maxTouchPoints,
    mobileClientHint: window.navigator.userAgentData?.mobile,
  });
  const visibilidade = installInvitationVisibility(true, mode, handheld);

  return {
    mode,
    device,
    inApp: detectInAppBrowser(userAgent),
    promptDisponivel: window.__matchtrainingDeferredInstall != null,
    mostrarEntrada: visibilidade.entry,
    mostrarMenu: visibilidade.menu,
    endereco: enderecoParaCopiar(),
  };
}

function guardarPrompt(event: Event) {
  event.preventDefault();
  window.__matchtrainingDeferredInstall = event as BeforeInstallPromptEvent;
  publicar(lerEstadoInstalacao());
}

export function fecharAposInstalacaoAndroid() {
  if (
    fechamentoAndroidPedido ||
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    !/Android/i.test(window.navigator.userAgent ?? '')
  ) {
    return;
  }

  fechamentoAndroidPedido = true;

  const tentarFecharJanela = () => {
    try {
      window.close();
    } catch {
      // O Chrome ignora o pedido quando a aba não foi aberta pelo site.
    }
    try {
      window.open('', '_self')?.close();
    } catch {
      // Segue para esvaziar a aba se o navegador continuar nela.
    }
  };

  tentarFecharJanela();
  window.setTimeout(() => {
    if (window.closed) {
      return;
    }
    tentarFecharJanela();
    if (!window.closed) {
      window.location.replace('about:blank');
    }
  }, 200);
}

function marcarInstalado() {
  window.__matchtrainingDeferredInstall = null;
  window.__matchtrainingAppInstalled = true;
  publicar(lerEstadoInstalacao());
}

export function iniciarCapturaInstalacao() {
  if (capturaIniciada || Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  capturaIniciada = true;
  const atualizar = () => publicar(lerEstadoInstalacao());
  window.addEventListener('beforeinstallprompt', guardarPrompt);
  window.addEventListener('appinstalled', marcarInstalado);
  window.addEventListener('matchtraining-install-available', atualizar);
  window.addEventListener('matchtraining-app-installed', atualizar);

  for (const mode of ['standalone', 'fullscreen', 'minimal-ui', 'browser'] as const) {
    window.matchMedia?.(`(display-mode: ${mode})`)?.addEventListener?.('change', atualizar);
  }
}

export function aguardarAppInstalado(timeoutMs: number): Promise<void> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const concluir = () => {
      window.clearTimeout(timer);
      window.removeEventListener('appinstalled', concluir);
      window.removeEventListener('matchtraining-app-installed', concluir);
      resolve();
    };
    const timer = window.setTimeout(concluir, timeoutMs);
    window.addEventListener('appinstalled', concluir);
    window.addEventListener('matchtraining-app-installed', concluir);
  });
}

export function solicitarInstalacao(): Promise<InstallOutcome> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return Promise.resolve('unavailable');
  }

  const event = window.__matchtrainingDeferredInstall ?? null;
  window.__matchtrainingDeferredInstall = null;
  publicar(lerEstadoInstalacao());

  return consumeInstallPrompt(event).then((outcome) => {
    if (outcome === 'accepted') {
      window.__matchtrainingAppInstalled = true;
    }
    publicar(lerEstadoInstalacao());
    return outcome;
  });
}

function copiarComTextarea(url: string) {
  if (typeof document === 'undefined') {
    return false;
  }
  const area = document.createElement('textarea');
  area.value = url;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.focus();
  area.select();
  try {
    return document.execCommand('copy');
  } finally {
    document.body.removeChild(area);
  }
}

export function enderecoParaCopiar() {
  if (typeof window === 'undefined') {
    return WEB_APP_ORIGIN;
  }
  return resolvePublicAppUrl(window.location.hostname, window.location.origin);
}

export async function copiarEnderecoMatchTraining() {
  const url = enderecoParaCopiar();
  const writeText = navigator.clipboard?.writeText?.bind(navigator.clipboard);
  const ok = await copyTextWithFallback(url, {
    writeText,
    fallbackCopy: () => copiarComTextarea(url),
  });
  return { ok, url };
}

export function usePwaInstall() {
  const [atual, setAtual] = useState(estado);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }
    const ouvinte = () => setAtual(estado);
    ouvintes.add(ouvinte);
    iniciarCapturaInstalacao();
    publicar(lerEstadoInstalacao());
    return () => {
      ouvintes.delete(ouvinte);
    };
  }, []);

  return Platform.OS === 'web' ? atual : OCULTO;
}

export function PwaInstallCapture() {
  usePwaInstall();
  return null;
}
