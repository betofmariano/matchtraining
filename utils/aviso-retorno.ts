let eventosIdPendente: number | null = null;

export function marcarAvisoRetorno(eventosId: number) {
  eventosIdPendente = eventosId;
}

export function avisoRetornoPendente(eventosId: number) {
  return eventosIdPendente === eventosId;
}

export function limparAvisoRetorno() {
  eventosIdPendente = null;
}
