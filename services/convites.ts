import { API_ENDPOINTS } from '@/constants/api';
import { ApiError, apiRequest, asList } from '@/services/api';
import { readAuthToken } from '@/services/auth-service';

const VALIDADE_MS = 48 * 60 * 60 * 1000;

export type ConviteGestor = {
  id: number;
  users_id: number;
  telefone: string;
  token: string;
  validade: number | null;
  usado: boolean;
};

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function flag(value: unknown): boolean {
  return value === true || value === 'true' || value === 1;
}

function mapConvite(raw: unknown): ConviteGestor | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = Number(item.id);

  if (!Number.isFinite(id) || id <= 0) {
    return null;
  }

  const validade = Number(item.validade);

  return {
    id,
    users_id: Number(item.users_id) || 0,
    telefone: text(item.telefone),
    token: text(item.token),
    validade: Number.isFinite(validade) && validade > 0 ? validade : null,
    usado: flag(item.usado),
  };
}

function gerarToken(): string {
  const bytes = new Uint8Array(32);

  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}${Math.random().toString(16).slice(2)}`;
}

export async function criarConviteGestor(input: {
  telefone: string;
  usersId: number;
}): Promise<ConviteGestor> {
  const token = gerarToken();
  const validade = Date.now() + VALIDADE_MS;
  const payload = await apiRequest<unknown>(API_ENDPOINTS.gestorConvidado, {
    method: 'POST',
    token: readAuthToken(),
    body: {
      users_id: input.usersId,
      telefone: input.telefone,
      token,
      validade,
      usado: false,
    },
  });
  const convite = mapConvite(payload);

  if (!convite || !convite.token) {
    throw new ApiError('O convite foi criado sem o token de validação.');
  }

  return convite;
}

export async function validarConvite(token: string): Promise<ConviteGestor> {
  const limpo = token.trim();

  if (!limpo) {
    throw new ApiError('Link de convite inválido.');
  }

  const payload = await apiRequest<unknown>(API_ENDPOINTS.gestorConvidado);
  const convite = asList<unknown>(payload)
    .map(mapConvite)
    .find((item): item is ConviteGestor => item !== null && item.token === limpo);

  if (!convite || convite.usado) {
    throw new ApiError('Este convite é inválido ou já foi utilizado.');
  }

  if (convite.validade !== null && Date.now() > convite.validade) {
    throw new ApiError('Este convite expirou.');
  }

  const atualizado = await apiRequest<unknown>(API_ENDPOINTS.gestorConvidadoById(convite.id), {
    method: 'PATCH',
    body: {
      users_id: convite.users_id,
      telefone: convite.telefone,
      token: convite.token,
      validade: convite.validade,
      usado: true,
    },
  });

  return mapConvite(atualizado) ?? { ...convite, usado: true };
}
