import { API_ENDPOINTS } from '@/constants/api';
import { apiRequest } from '@/services/api';
import { readAuthToken } from '@/services/auth-service';
import type { EventoGestor, UsuarioCadastro } from '@/types/user';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function flag(value: unknown): boolean {
  return value === true || value === 'true' || value === 1;
}

function mapUsuario(raw: unknown): UsuarioCadastro | null {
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
    nome: text(item.nome).trim(),
    email: text(item.email),
    telefone: text(item.telefone),
    foto: text(item.Foto),
    gestor: flag(item.gestor),
    gestorEsporte: flag(item.gestorEsporte),
    administrador: flag(item.administrador),
    aprovado: flag(item.aprovado),
    bloqueado: flag(item.bloqueado),
    excluido: flag(item.excluido),
  };
}

export async function fetchUsuarios(): Promise<UsuarioCadastro[]> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.users);
  const lista = Array.isArray(payload) ? payload : [];

  return lista
    .map(mapUsuario)
    .filter((item): item is UsuarioCadastro => item !== null && !item.excluido)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function esportesDoVinculo(value: unknown): EventoGestor['esportes'] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const registro = item as Record<string, unknown>;
    const aninhado =
      registro.Esportes && typeof registro.Esportes === 'object'
        ? (registro.Esportes as Record<string, unknown>)
        : registro;
    const id = Number(aninhado.id);
    const esporte = text(aninhado.esporte).trim();

    if (!Number.isFinite(id) || id <= 0) {
      return [];
    }

    return [{ id, esporte }];
  });
}

function mapEventoGestor(raw: unknown): EventoGestor | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = Number(item.id);
  const eventosId = Number(item.eventos_id);
  const usersId = Number(item.users_id);
  const usuario =
    item._users && typeof item._users === 'object' && !Array.isArray(item._users)
      ? (item._users as Record<string, unknown>)
      : null;

  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(eventosId) || !Number.isFinite(usersId)) {
    return null;
  }

  return {
    id,
    eventos_id: eventosId,
    users_id: usersId,
    nome: text(usuario?.nome).trim(),
    email: text(usuario?.email).trim(),
    gestor: flag(item.gestor),
    gestorEsporte: flag(item.gestorEsporte),
    gestorEvento: flag(item.gestorEvento),
    esportes: esportesDoVinculo(item.esportes_id),
  };
}

/** Gestor do evento vê qualquer modalidade. Gestor de esporte só as modalidades do vínculo. */
export function gestorDaModalidade(vinculos: EventoGestor[], usersId: number, esportesId: number): boolean {
  const vinculo = vinculos.find((item) => item.users_id === usersId);

  if (!vinculo) {
    return false;
  }

  return vinculo.gestor || vinculo.esportes.some((item) => item.id === esportesId);
}

/** Gestor do evento vê a programação inteira. Gestor de esporte fica nos últimos 30 dias. */
export function gestorDoEvento(vinculos: EventoGestor[], usersId: number): boolean {
  return Boolean(vinculos.find((item) => item.users_id === usersId)?.gestor);
}

/** Gestor do evento ou gestor de alguma modalidade. */
export function gestorOuGestorEsporte(vinculos: EventoGestor[], usersId: number): boolean {
  const vinculo = vinculos.find((item) => item.users_id === usersId);

  return Boolean(vinculo && (vinculo.gestor || vinculo.gestorEsporte));
}

/** Gestor só de modalidades deste evento não entra na Gestão. */
export function gestorApenasEsporte(vinculos: EventoGestor[], usersId: number): boolean {
  const vinculo = vinculos.find((item) => item.users_id === usersId);

  return Boolean(vinculo && vinculo.gestorEsporte && !vinculo.gestor);
}

/** A tela do Bubble ordena pelo nome. O GET não vem nessa ordem. */
export async function fetchEventoGestores(eventosId: number): Promise<EventoGestor[]> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.eventoGestores);
  const lista = Array.isArray(payload) ? payload : [];

  return lista
    .map(mapEventoGestor)
    .filter((item): item is EventoGestor => item !== null && item.eventos_id === eventosId)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id - b.id);
}

/** Sem modalidade: gestor. Com modalidade: gestor de esporte e a lista enviada. */
export async function adicionarGestorNoEvento(input: {
  eventosId: number;
  usersId: number;
  esportesIds: number[];
}): Promise<void> {
  const comEsportes = input.esportesIds.length > 0;
  const token = readAuthToken();

  await apiRequest(API_ENDPOINTS.eventoGestores, {
    method: 'POST',
    token,
    body: {
      eventos_id: input.eventosId,
      users_id: input.usersId,
      gestor: !comEsportes,
      gestorEsporte: comEsportes,
      gestorEvento: false,
      esportes_id: comEsportes ? input.esportesIds : [],
    },
  });
}

/** Sem modalidade: gestor do evento. Com modalidade: gestor de esporte. O contato do evento permanece. */
export async function alterarEventoGestor(input: {
  id: number;
  esportesIds: number[];
  gestorEvento: boolean;
}): Promise<void> {
  const comEsportes = input.esportesIds.length > 0;

  await apiRequest(API_ENDPOINTS.eventoGestorById(input.id), {
    method: 'PATCH',
    token: readAuthToken(),
    body: {
      gestor: !comEsportes,
      gestorEsporte: comEsportes,
      gestorEvento: input.gestorEvento,
      esportes_id: comEsportes ? input.esportesIds : [],
    },
  });
}

export async function excluirEventoGestor(eventoGestorId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.eventoGestorById(eventoGestorId), {
    method: 'DELETE',
    token: readAuthToken(),
  });
}
