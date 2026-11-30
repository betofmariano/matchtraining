import { ApiError } from '@/services/api';

/** Pede ao servidor da aplicação para enviar o convite pelo Wzap.chat. */
export async function enviarConviteWzap(telefoneLimpo: string, tokenConvite: string): Promise<void> {
  let response: Response;

  try {
    response = await fetch('/api/enviar-convite', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        telefone: telefoneLimpo,
        token: tokenConvite,
      }),
    });
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor do WhatsApp.');
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && typeof (payload as { message?: unknown }).message === 'string'
        ? (payload as { message: string }).message
        : 'Não foi possível enviar o convite pelo WhatsApp.';
    throw new ApiError(message, response.status);
  }
}
