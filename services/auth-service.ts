import { API_ENDPOINTS, XANO_API_BASE_URL } from '@/constants/api';
import { ApiError, apiRequest, extractErrorMessage } from '@/services/api';
import type { GestorUser } from '@/types/user';

const TOKEN_KEY = 'matchtraining.authToken';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function flag(value: unknown): boolean {
  return value === true || value === 'true' || value === 1;
}

function urlAbsoluta(valor: string): string {
  if (/^https?:\/\//i.test(valor)) {
    return valor;
  }

  if (valor.startsWith('/')) {
    return `${new URL(XANO_API_BASE_URL).origin}${valor}`;
  }

  return '';
}

function urlDeFoto(value: unknown): string {
  if (typeof value === 'string') {
    return urlAbsoluta(value.trim());
  }

  if (!value || typeof value !== 'object') {
    return '';
  }

  const foto = value as Record<string, unknown>;
  const candidatos = [foto.url, foto.path];

  for (const candidato of candidatos) {
    if (typeof candidato === 'string') {
      const url = urlAbsoluta(candidato.trim());

      if (url) {
        return url;
      }
    }
  }

  return '';
}

export function mapGestorUser(raw: unknown): GestorUser | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = Number(item.id);

  if (!Number.isFinite(id) || id <= 0) {
    return null;
  }

  return {
    id,
    email: text(item.email),
    nome: text(item.nome),
    gestor: flag(item.gestor),
    administrador: flag(item.administrador),
    aprovado: flag(item.aprovado),
    bloqueado: flag(item.bloqueado),
    excluido: flag(item.excluido),
    fotoUrl: urlDeFoto(item.fotoUser) || urlDeFoto(item.Foto) || urlDeFoto(item.foto),
  };
}

export function readAuthToken(): string | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }

  const token = localStorage.getItem(TOKEN_KEY);
  return token && token.trim() ? token : null;
}

export function saveAuthToken(token: string): void {
  if (typeof localStorage === 'undefined') {
    return;
  }

  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  if (typeof localStorage === 'undefined') {
    return;
  }

  localStorage.removeItem(TOKEN_KEY);
}

function authTokenFrom(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    return '';
  }

  const token = (payload as Record<string, unknown>).authToken;
  return typeof token === 'string' ? token.trim() : '';
}

function mensagemCadastro(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const param =
      record.payload &&
      typeof record.payload === 'object' &&
      typeof (record.payload as Record<string, unknown>).param === 'string'
        ? (record.payload as Record<string, unknown>).param
        : '';

    if (param === 'fotoUsuario') {
      return 'Não foi possível enviar a foto. Selecione outra imagem.';
    }
  }

  const message = extractErrorMessage(payload) ?? '';
  const normalizada = message.toLowerCase();

  if (normalizada.includes('already') || normalizada.includes('in use') || normalizada.includes('exist')) {
    return 'Este e-mail já está cadastrado. Entre com a conta existente.';
  }

  if (message.trim()) {
    return message;
  }

  if (status === 413) {
    return 'A foto é grande demais. Escolha uma imagem menor.';
  }

  return 'Não foi possível concluir o cadastro.';
}

export async function cadastrarGestor(dados: {
  nome: string;
  email: string;
  telefone: string;
  password: string;
  foto: File;
}): Promise<void> {
  const corpo = new FormData();
  corpo.append('nome', dados.nome.trim());
  corpo.append('email', dados.email.trim());
  corpo.append('telefone', dados.telefone);
  corpo.append('password', dados.password);
  corpo.append('fotoUsuario', dados.foto, dados.foto.name || 'foto.jpg');

  let response: Response;

  try {
    response = await fetch(`${XANO_API_BASE_URL}${API_ENDPOINTS.auth.signup}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
      },
      body: corpo,
    });
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor. Tente novamente.');
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(mensagemCadastro(payload, response.status), response.status);
  }
}

export async function loginGestor(email: string, password: string): Promise<string> {
  try {
    const payload = await apiRequest<unknown>(API_ENDPOINTS.auth.login, {
      method: 'POST',
      body: {
        email: email.trim(),
        password,
      },
    });
    const token = authTokenFrom(payload);

    if (!token) {
      throw new ApiError('E-mail ou senha inválidos.');
    }

    return token;
  } catch (error) {
    if (error instanceof ApiError) {
      const message = error.message.toLowerCase();

      if (message.includes('invalid') || message.includes('credential') || error.status === 401) {
        throw new ApiError('E-mail ou senha inválidos.');
      }
    }

    throw error;
  }
}

export async function getMe(token: string): Promise<GestorUser> {
  const response = await fetch(`${XANO_API_BASE_URL}${API_ENDPOINTS.auth.me}`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError('Sessão expirada. Entre novamente.', response.status);
  }

  const user = mapGestorUser(payload);

  if (!user) {
    throw new ApiError('Não foi possível carregar o gestor.');
  }

  return user;
}
