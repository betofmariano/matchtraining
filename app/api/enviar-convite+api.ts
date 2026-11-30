import { mensagemConvite } from '@/utils/convite';

const WZAP_MESSAGES_URL = 'https://api.wzap.chat/v1/messages';

function somenteDigitos(value: string): string {
  return value.replace(/\D/g, '');
}

async function postarWzap(apiToken: string, body: string, authorization: string): Promise<Response> {
  return fetch(WZAP_MESSAGES_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authorization,
    },
    body,
  });
}

export async function POST(request: Request): Promise<Response> {
  let payload: unknown = null;

  try {
    payload = await request.json();
  } catch {
    payload = null;
  }

  const dados = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  const telefone = somenteDigitos(typeof dados.telefone === 'string' ? dados.telefone : '');
  const tokenConvite = typeof dados.token === 'string' ? dados.token.trim() : '';

  if (telefone.length < 10 || tokenConvite.length < 16) {
    return Response.json({ message: 'Telefone ou convite inválido.' }, { status: 400 });
  }

  const apiToken = process.env.WZAP_TOKEN?.trim() || process.env.EXPO_PUBLIC_WZAP_TOKEN?.trim();

  if (!apiToken) {
    return Response.json({ message: 'O envio pelo WhatsApp não está configurado.' }, { status: 500 });
  }

  const comPais = telefone.startsWith('55') ? telefone : `55${telefone}`;
  const body = JSON.stringify({
    phone: `+${comPais}`,
    message: mensagemConvite(tokenConvite),
    reference: 'matchtraining-convite',
  });

  try {
    let resposta = await postarWzap(apiToken, body, `Bearer ${apiToken}`);

    if (resposta.status === 401) {
      resposta = await postarWzap(apiToken, body, apiToken);
    }

    if (!resposta.ok) {
      return Response.json({ message: 'Não foi possível enviar o convite pelo WhatsApp.' }, { status: 502 });
    }
  } catch {
    return Response.json({ message: 'Não foi possível conectar ao servidor do WhatsApp.' }, { status: 502 });
  }

  return Response.json({ ok: true });
}
