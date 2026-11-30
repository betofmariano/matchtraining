import { Platform } from 'react-native';

const INSTALACAO_RECUSADA_KEY = 'matchtraining_instalacao_recusada';

let recusadaEmMemoria = false;

function podeUsarLocalStorage(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined';
}

function ehLocalhost(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

function apagarRegistro(): void {
  if (!podeUsarLocalStorage()) {
    return;
  }

  try {
    window.localStorage.removeItem(INSTALACAO_RECUSADA_KEY);
  } catch {
    // Sem o registro gravado, o aviso volta na próxima abertura.
  }
}

export function instalacaoFoiRecusada(): boolean {
  if (ehLocalhost()) {
    apagarRegistro();
    return false;
  }

  if (recusadaEmMemoria) {
    return true;
  }

  if (!podeUsarLocalStorage()) {
    return false;
  }

  try {
    return window.localStorage.getItem(INSTALACAO_RECUSADA_KEY) === '1';
  } catch {
    return false;
  }
}

export function recusarInstalacao(): void {
  recusadaEmMemoria = true;

  if (ehLocalhost()) {
    apagarRegistro();
    return;
  }

  if (!podeUsarLocalStorage()) {
    return;
  }

  try {
    window.localStorage.setItem(INSTALACAO_RECUSADA_KEY, '1');
  } catch {
    // A memória desta abertura ainda impede um novo pedido.
  }
}
