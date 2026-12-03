import { API_ENDPOINTS } from '@/constants/api';
import { readAuthToken } from '@/services/auth-service';
import type {
  Aluno,
  AtestadoAprovado,
  AtestadoEnviado,
  JustificativaAprovada,
  JustificativaEnviada,
  MapaFrequencia,
  PresencaMapa,
  ResumoPresencaTurma,
  Aula,
  ChamadaAluno,
  Esporte,
  Evento,
  Horario,
  InscricaoModalidade,
  Inscrito,
  ListaEspera,
  Titular,
  Turma,
} from '@/types/matricula';
import { asBoolean } from '@/utils/boolean';
import { formatNome } from '@/utils/nome';
import { toTelefoneLimpo } from '@/utils/phone';

import { apiRequest, asList } from './api';

function text(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function numberId(value: unknown): number {
  const id = Number(value);
  return Number.isFinite(id) ? id : 0;
}

function mapEvento(raw: unknown): Evento | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  const local = item._locais && typeof item._locais === 'object'
    ? (item._locais as Record<string, unknown>)
    : null;

  return {
    id,
    evento: text(item.evento),
    local_id: numberId(item.local_id),
    ativo: asBoolean(item.ativo),
    encerrado: asBoolean(item.encerrado),
    inscricaoSite: asBoolean(item.inscricaoSite),
    tipoEvento: text(item.tipoEvento),
    mensagem: text(item.mensagem),
    regulamento: text(item.regulamento),
    whatsappConfirmacao: text(item.whatsappConfirmacao),
    logoUrl: text(item.logoUrl),
    bannerUrl: text(item.bannerUrl),
    nomeLocal: text(local?.nomeLocal),
  };
}

function mapTitular(raw: unknown): Titular | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  return {
    id,
    titular: text(item.titular),
    matricula: text(item.matricula),
    telefone: text(item.telefone),
    telefoneLimpo: text(item.telefoneLimpo),
    socioAtleta: asBoolean(item.socioAtleta),
    excluir: asBoolean(item.excluir),
    eventos_id: numberId(item.eventos_id),
    regulamentoLido: asBoolean(item.regulamentoLido),
    created_at: typeof item.created_at === 'number' ? item.created_at : null,
  };
}

function mapInscrito(raw: unknown): Inscrito | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  return {
    id,
    matriculado: text(item.matriculado),
    titular: text(item.titular),
    titulares_id: numberId(item.titulares_id),
    socioAtleta: asBoolean(item.socioAtleta),
    matricula: text(item.matricula),
    telefone: text(item.telefone),
    telefoneLimpo: text(item.telefoneLimpo),
    problemaSaude: asBoolean(item.problemaSaude),
    problemaSaudeDesc: text(item.problemaSaudeDesc),
    dataNascimento: text(item.dataNascimento),
    regulamentoLido: asBoolean(item.regulamentoLido),
    eventos_id: numberId(item.eventos_id),
    excluir: asBoolean(item.excluir),
  };
}

function mapEsporte(raw: unknown): Esporte | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  return {
    id,
    esporte: text(item.esporte),
    eventos_id: numberId(item.eventos_id),
    inscricaoLiberada: asBoolean(item.inscricaoLiberada),
    inscricaoUnica: asBoolean(item.inscricaoUnica),
    aceitaJustificativa: asBoolean(item.aceitaJustificativa),
    created_at: numberId(item.created_at) || null,
  };
}

function mapTurma(raw: unknown): Turma | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  const esportes =
    item._esportes && typeof item._esportes === 'object'
      ? (item._esportes as Record<string, unknown>)
      : null;

  return {
    id,
    turma: text(item.turma),
    esportes_id: numberId(item.esportes_id),
    eventos_id: numberId(item.eventos_id),
    inscricaoLiberada: asBoolean(item.inscricaoLiberada),
    listaEspera: asBoolean(item.listaEspera),
    observacao: text(item.observacao),
    esporte: text(esportes?.esporte ?? item.esporte),
    created_at: numberId(item.created_at) || null,
  };
}

function mapModalidade(raw: unknown): InscricaoModalidade | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  return {
    id,
    matriculado: text(item.matriculado),
    titular: text(item.titular),
    gerado: asBoolean(item.gerado),
    listaEspera: asBoolean(item.listaEspera),
    inscritos_id: numberId(item.inscritos_id),
    esportes_id: numberId(item.esportes_id),
    turmas_id: numberId(item.turmas_id),
    telefone: text(item.telefone),
    telefoneLimpo: text(item.telefoneLimpo),
    esporte: text(item.esporte),
    turma: text(item.turma),
    confParticipacao: asBoolean(item.confParticipacao),
    excluir: asBoolean(item.excluir),
    eventos_id: numberId(item.eventos_id),
    created_at: typeof item.created_at === 'number' ? item.created_at : null,
  };
}

export async function fetchEventos(): Promise<Evento[]> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.eventos);
  return asList<unknown>(payload)
    .map(mapEvento)
    .filter((item): item is Evento => item !== null);
}

export async function fetchEvento(eventosId: number): Promise<Evento | null> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.eventoById(eventosId));
  return mapEvento(payload);
}

export async function fetchEsportes(eventosId: number): Promise<Esporte[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.esportes}?eventos_id=${eventosId}`,
  );

  return asList<unknown>(payload)
    .map(mapEsporte)
    .filter((item): item is Esporte => item !== null)
    .sort((a, b) => a.esporte.localeCompare(b.esporte, 'pt-BR'));
}

export async function criarEsporte(input: {
  eventosId: number;
  esporte: string;
  inscricaoLiberada: boolean;
  inscricaoUnica: boolean;
}): Promise<Esporte> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.esportes, {
    method: 'POST',
    body: {
      eventos_id: input.eventosId,
      esporte: input.esporte.trim(),
      inscricaoLiberada: input.inscricaoLiberada,
      inscricaoUnica: input.inscricaoUnica,
      aceitaJustificativa: false,
    },
  });
  const esporte = mapEsporte(payload);

  if (!esporte) {
    throw new Error('A modalidade foi enviada, mas a resposta não trouxe o registro.');
  }

  return esporte;
}

export async function atualizarEsporte(input: {
  esporte: Esporte;
  nome: string;
  inscricaoLiberada: boolean;
  inscricaoUnica: boolean;
}): Promise<Esporte> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.esporteById(input.esporte.id), {
    method: 'PUT',
    body: {
      eventos_id: input.esporte.eventos_id,
      esporte: input.nome.trim(),
      inscricaoLiberada: input.inscricaoLiberada,
      inscricaoUnica: input.inscricaoUnica,
      aceitaJustificativa: input.esporte.aceitaJustificativa,
      ...(input.esporte.created_at ? { created_at: input.esporte.created_at } : {}),
    },
  });
  const esporte = mapEsporte(payload);

  if (!esporte) {
    throw new Error('A modalidade foi alterada, mas a resposta não trouxe o registro.');
  }

  return esporte;
}

export async function excluirEsporte(esporteId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.esporteById(esporteId), { method: 'DELETE' });
}

export async function fetchTurmas(eventosId: number): Promise<Turma[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.turmas}?eventos_id=${eventosId}`,
  );

  return asList<unknown>(payload)
    .map(mapTurma)
    .filter((item): item is Turma => item !== null);
}

export async function fetchEsporte(esporteId: number): Promise<Esporte | null> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.esporteById(esporteId));
  return mapEsporte(payload);
}

export async function fetchTurmasModalidade(eventosId: number, esportesId: number): Promise<Turma[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.turmasModalidade}?eventos_id=${eventosId}&esportes_id=${esportesId}`,
  );

  return asList<unknown>(payload)
    .map(mapTurma)
    .filter((item): item is Turma => item !== null)
    .sort((a, b) => a.turma.localeCompare(b.turma, 'pt-BR'));
}

export async function criarTurma(input: {
  eventosId: number;
  esportesId: number;
  turma: string;
  inscricaoLiberada: boolean;
  listaEspera: boolean;
  observacao: string;
}): Promise<Turma> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.turmas, {
    method: 'POST',
    body: {
      eventos_id: input.eventosId,
      esportes_id: input.esportesId,
      turma: input.turma.trim(),
      inscricaoLiberada: input.inscricaoLiberada,
      listaEspera: input.listaEspera,
      observacao: input.observacao.trim(),
    },
  });
  const turma = mapTurma(payload);

  if (!turma) {
    throw new Error('A turma foi enviada, mas a resposta não trouxe o registro.');
  }

  return turma;
}

export async function atualizarTurma(input: {
  turma: Turma;
  esportesId: number;
  nome: string;
  inscricaoLiberada: boolean;
  listaEspera: boolean;
  observacao: string;
}): Promise<Turma> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.turmaById(input.turma.id), {
    method: 'PUT',
    body: {
      eventos_id: input.turma.eventos_id,
      esportes_id: input.esportesId,
      turma: input.nome.trim(),
      inscricaoLiberada: input.inscricaoLiberada,
      listaEspera: input.listaEspera,
      observacao: input.observacao.trim(),
      created_at: input.turma.created_at,
    },
  });
  const turma = mapTurma(payload);

  if (!turma) {
    throw new Error('A turma foi alterada, mas a resposta não trouxe o registro.');
  }

  return turma;
}

export async function excluirTurma(turmaId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.turmaById(turmaId), { method: 'DELETE' });
}

function mapHorario(raw: unknown): Horario | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  const esportes =
    item._esportes && typeof item._esportes === 'object'
      ? (item._esportes as Record<string, unknown>)
      : null;
  const turma =
    item._turmas && typeof item._turmas === 'object'
      ? (item._turmas as Record<string, unknown>)
      : null;
  const hora = numberId(item.hora);
  const minutos = numberId(item.minutos);

  return {
    id,
    created_at: numberId(item.created_at) || null,
    eventos_id: numberId(item.eventos_id),
    esportes_id: numberId(item.esportes_id),
    turmas_id: numberId(item.turmas_id),
    hora: Math.min(23, Math.max(0, hora)),
    minutos: Math.min(59, Math.max(0, minutos)),
    segunda: asBoolean(item.segunda),
    terca: asBoolean(item.terca),
    quarta: asBoolean(item.quarta),
    quinta: asBoolean(item.quinta),
    sexta: asBoolean(item.sexta),
    sabado: asBoolean(item.sabado),
    domingo: asBoolean(item.domingo),
    esporte: text(esportes?.esporte),
    turma: text(turma?.turma),
  };
}

export async function fetchHorarios(eventosId: number): Promise<Horario[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.horarios}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapHorario)
    .filter((item): item is Horario => item !== null);
}

export async function criarHorario(input: {
  eventosId: number;
  esportesId: number;
  turmasId: number;
  hora: number;
  minutos: number;
  segunda: boolean;
  terca: boolean;
  quarta: boolean;
  quinta: boolean;
  sexta: boolean;
  sabado: boolean;
  domingo: boolean;
}): Promise<Horario> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.horarios, {
    method: 'POST',
    body: {
      eventos_id: input.eventosId,
      esportes_id: input.esportesId,
      turmas_id: input.turmasId,
      hora: input.hora,
      minutos: input.minutos,
      segunda: input.segunda,
      terca: input.terca,
      quarta: input.quarta,
      quinta: input.quinta,
      sexta: input.sexta,
      sabado: input.sabado,
      domingo: input.domingo,
    },
  });
  const horario = mapHorario(payload);

  if (!horario) {
    throw new Error('O horário foi enviado, mas a resposta não trouxe o registro.');
  }

  return horario;
}

export async function atualizarHorario(input: {
  horario: Horario;
  segunda: boolean;
  terca: boolean;
  quarta: boolean;
  quinta: boolean;
  sexta: boolean;
  sabado: boolean;
  domingo: boolean;
}): Promise<Horario> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.horarioById(input.horario.id), {
    method: 'PATCH',
    body: {
      eventos_id: input.horario.eventos_id,
      esportes_id: input.horario.esportes_id,
      turmas_id: input.horario.turmas_id,
      hora: input.horario.hora,
      minutos: input.horario.minutos,
      segunda: input.segunda,
      terca: input.terca,
      quarta: input.quarta,
      quinta: input.quinta,
      sexta: input.sexta,
      sabado: input.sabado,
      domingo: input.domingo,
      created_at: input.horario.created_at,
    },
  });
  const horario = mapHorario(payload);

  if (horario) {
    return {
      ...input.horario,
      ...horario,
      esporte: horario.esporte || input.horario.esporte,
      turma: horario.turma || input.horario.turma,
    };
  }

  return {
    ...input.horario,
    segunda: input.segunda,
    terca: input.terca,
    quarta: input.quarta,
    quinta: input.quinta,
    sexta: input.sexta,
    sabado: input.sabado,
    domingo: input.domingo,
  };
}

export async function excluirHorario(horarioId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.horarioById(horarioId), { method: 'DELETE' });
}

export async function buscarTitularPorMatricula(input: {
  eventosId: number;
  matricula: string;
  socioAtleta?: boolean;
}): Promise<Titular | null> {
  const params = new URLSearchParams({
    matricula: input.matricula.trim(),
    eventos_id: String(input.eventosId),
    socioAtleta: input.socioAtleta ? 'true' : 'false',
  });
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.titularMatricula}?${params.toString()}`,
  );
  const titulares = asList<unknown>(payload)
    .map(mapTitular)
    .filter((item): item is Titular => item !== null && !item.excluir);

  if (titulares.length === 0) {
    return null;
  }

  return titulares.sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0))[0];
}

export async function criarTitular(input: {
  eventosId: number;
  matricula: string;
  titular: string;
  telefone: string;
}): Promise<Titular> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.titulares, {
    method: 'POST',
    body: {
      titular: formatNome(input.titular),
      matricula: input.matricula.trim(),
      telefone: input.telefone.trim(),
      telefoneLimpo: toTelefoneLimpo(input.telefone),
      eventos_id: input.eventosId,
      regulamentoLido: false,
      socioAtleta: false,
    },
  });
  const titular = mapTitular(payload);

  if (!titular) {
    throw new Error('O titular foi enviado, mas a resposta não trouxe o registro.');
  }

  return titular;
}

function digitosDoTelefone(telefone: string, telefoneLimpo: string): string {
  return toTelefoneLimpo(telefoneLimpo) || toTelefoneLimpo(telefone);
}

function telefoneIgualAoTitular(
  inscrito: Pick<Inscrito, 'telefone' | 'telefoneLimpo'>,
  titular: Pick<Titular, 'telefone' | 'telefoneLimpo'>,
): boolean {
  return digitosDoTelefone(inscrito.telefone, inscrito.telefoneLimpo) === digitosDoTelefone(titular.telefone, titular.telefoneLimpo);
}

export async function atualizarTitular(input: {
  titular: Titular;
  nome: string;
  telefone: string;
  matricula?: string;
  inscritos?: Inscrito[];
}): Promise<void> {
  const nome = formatNome(input.nome);
  const telefone = input.telefone.trim();
  const telefoneLimpo = toTelefoneLimpo(telefone);
  const matricula = (input.matricula ?? input.titular.matricula).trim();

  await apiRequest(API_ENDPOINTS.alterarTelefoneTitular, {
    method: 'PUT',
    body: {
      titulares_id: input.titular.id,
      titular: nome,
      telefone,
    },
  });

  await apiRequest(API_ENDPOINTS.titularById(input.titular.id), {
    method: 'PATCH',
    body: {
      titular: nome,
      matricula,
      telefone,
      telefoneLimpo,
    },
  });

  const relacionados = (input.inscritos ?? []).filter((item) => item.titulares_id === input.titular.id);

  await Promise.all(
    relacionados.map((inscrito) => {
      const acompanhaTelefone = telefoneIgualAoTitular(inscrito, input.titular);

      return apiRequest(API_ENDPOINTS.inscritoById(inscrito.id), {
        method: 'PUT',
        body: {
          matriculado: inscrito.matriculado,
          titular: nome,
          titulares_id: inscrito.titulares_id,
          socioAtleta: inscrito.socioAtleta,
          matricula,
          telefone: acompanhaTelefone ? telefone : inscrito.telefone,
          telefoneLimpo: acompanhaTelefone ? telefoneLimpo : inscrito.telefoneLimpo,
          problemaSaude: inscrito.problemaSaude,
          problemaSaudeDesc: inscrito.problemaSaudeDesc,
          dataNascimento: inscrito.dataNascimento,
          regulamentoLido: inscrito.regulamentoLido,
          eventos_id: inscrito.eventos_id,
          excluir: inscrito.excluir,
        },
      });
    }),
  );
}

function registrosDaTabela(payload: unknown): unknown[] | null {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === 'object' && Array.isArray((payload as { items?: unknown }).items)) {
    return (payload as { items: unknown[] }).items;
  }

  return null;
}

export async function fetchTitulares(eventosId: number): Promise<Titular[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.titulares}?eventos_id=${eventosId}`);
  const registros = registrosDaTabela(payload);

  if (registros) {
    return registros
      .map(mapTitular)
      .filter((item): item is Titular => item !== null && !item.excluir && item.eventos_id === eventosId);
  }

  // Se a listagem não vier como array, cada titular entra uma vez,
  // na ordem do GET de inscritos, que já vem por titular.
  const inscritos = await fetchInscritos(eventosId);
  const vistos = new Set<number>();
  const titulares: Titular[] = [];

  for (const inscrito of inscritos) {
    if (!inscrito.titulares_id || vistos.has(inscrito.titulares_id)) {
      continue;
    }

    vistos.add(inscrito.titulares_id);
    titulares.push({
      id: inscrito.titulares_id,
      titular: inscrito.titular,
      matricula: inscrito.matricula,
      telefone: inscrito.telefone,
      telefoneLimpo: inscrito.telefoneLimpo,
      socioAtleta: inscrito.socioAtleta,
      excluir: false,
      eventos_id: inscrito.eventos_id,
      regulamentoLido: inscrito.regulamentoLido,
      created_at: null,
    });
  }

  return titulares;
}

export async function fetchTitularesSemInscritos(eventosId: number): Promise<Titular[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.titularesSemInscritos}?eventos_id=${eventosId}`,
  );
  const registros = registrosDaTabela(payload) ?? asList<unknown>(payload);

  return registros
    .map(mapTitular)
    .filter(
      (item): item is Titular =>
        item !== null && !item.excluir && (item.eventos_id === eventosId || item.eventos_id === 0),
    )
    .sort((a, b) => a.titular.localeCompare(b.titular, 'pt-BR'));
}

export async function excluirTitular(titular: Titular): Promise<void> {
  await apiRequest(API_ENDPOINTS.titularById(titular.id), {
    method: 'PATCH',
    body: { excluir: true },
  });
}

export async function excluirInscrito(inscrito: Inscrito): Promise<void> {
  await apiRequest(API_ENDPOINTS.inscritoById(inscrito.id), {
    method: 'PUT',
    body: {
      matriculado: inscrito.matriculado,
      titular: inscrito.titular,
      titulares_id: inscrito.titulares_id,
      socioAtleta: inscrito.socioAtleta,
      matricula: inscrito.matricula,
      telefone: inscrito.telefone,
      telefoneLimpo: inscrito.telefoneLimpo,
      problemaSaude: inscrito.problemaSaude,
      problemaSaudeDesc: inscrito.problemaSaudeDesc,
      dataNascimento: inscrito.dataNascimento,
      regulamentoLido: inscrito.regulamentoLido,
      eventos_id: inscrito.eventos_id,
      excluir: true,
    },
  });
}

export async function fetchInscritosModalidades(eventosId: number): Promise<InscricaoModalidade[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.inscritosModalidades}?eventos_id=${eventosId}`,
  );

  return asList<unknown>(payload)
    .map(mapModalidade)
    .filter((item): item is InscricaoModalidade => item !== null && !item.excluir && item.eventos_id === eventosId);
}

export async function alterarModalidadeDaInscricao(input: {
  inscricaoId: number;
  esporte: Esporte;
  turma: Turma;
}): Promise<void> {
  await apiRequest(API_ENDPOINTS.modalidadeAlterar, {
    method: 'PATCH',
    body: {
      inscritosmodalidades_id: input.inscricaoId,
      esportes_id: input.esporte.id,
      turmas_id: input.turma.id,
      esporte: input.esporte.esporte,
      turma: input.turma.turma,
    },
  });
}

export async function excluirModalidadeDaInscricao(inscricaoId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.modalidadeExcluir, {
    method: 'PATCH',
    body: { inscritosmodalidades_id: inscricaoId },
  });
}

/** Envia a mensagem de aprovação da inscrição. O Xano monta e dispara o WhatsApp. */
export async function enviarConfirmacaoInscricao(inscricaoId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.enviarConfirmacao, {
    method: 'POST',
    body: { inscritosmodalidades_id: inscricaoId },
  });
}

/** Gera o aluno e envia a mensagem. O endpoint gerarAlunoNovo já faz as duas coisas. */
export async function gerarAlunoDaModalidade(inscricaoId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.gerarAluno, {
    method: 'POST',
    body: { inscritosmodalidades_id: inscricaoId },
  });
}

export async function fetchInscricaoModalidade(inscricaoId: number): Promise<InscricaoModalidade | null> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.inscritoModalidadeById(inscricaoId));
  return mapModalidade(payload);
}

export async function fetchInscritos(eventosId: number): Promise<Inscrito[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.inscritos}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapInscrito)
    .filter((item): item is Inscrito => item !== null && !item.excluir && item.eventos_id === eventosId);
}

export async function fetchInscritosPorMatricula(input: {
  eventosId: number;
  matricula: string;
}): Promise<Inscrito[]> {
  const params = new URLSearchParams({
    eventos_id: String(input.eventosId),
    matricula: input.matricula.trim(),
  });
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.inscritosPorMatricula}?${params.toString()}`,
  );

  return asList<unknown>(payload)
    .map(mapInscrito)
    .filter((item): item is Inscrito => item !== null && !item.excluir)
    .sort((a, b) => a.matriculado.localeCompare(b.matriculado, 'pt-BR'));
}

export async function criarInscrito(input: {
  eventosId: number;
  titular: Titular;
  matriculado: string;
  dataNascimento: string;
  problemaSaude: boolean;
  problemaSaudeDesc: string;
}): Promise<Inscrito> {
  const telefone = input.titular.telefone;
  const payload = await apiRequest<unknown>(API_ENDPOINTS.inscritos, {
    method: 'POST',
    body: {
      matriculado: formatNome(input.matriculado),
      titular: input.titular.titular,
      titulares_id: input.titular.id,
      socioAtleta: false,
      matricula: input.titular.matricula,
      telefone,
      telefoneLimpo: input.titular.telefoneLimpo || toTelefoneLimpo(telefone),
      problemaSaude: input.problemaSaude,
      problemaSaudeDesc: input.problemaSaude ? input.problemaSaudeDesc.trim() : '',
      dataNascimento: input.dataNascimento,
      regulamentoLido: true,
      eventos_id: input.eventosId,
    },
  });
  const inscrito = mapInscrito(payload);

  if (!inscrito) {
    throw new Error('O inscrito foi enviado, mas a resposta não trouxe o registro.');
  }

  return inscrito;
}

export async function fetchModalidadesDoInscrito(input: {
  eventosId: number;
  inscritosId: number;
}): Promise<InscricaoModalidade[]> {
  const params = new URLSearchParams({
    eventos_id: String(input.eventosId),
    inscritos_id: String(input.inscritosId),
  });
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.modalidadesPorInscricao}?${params.toString()}`,
  );

  return asList<unknown>(payload)
    .map(mapModalidade)
    .filter((item): item is InscricaoModalidade => item !== null && !item.excluir);
}

export async function fetchModalidadesDaConsulta(input: {
  eventosId: number;
  inscritosId: number;
}): Promise<InscricaoModalidade[]> {
  const params = new URLSearchParams({
    eventos_id: String(input.eventosId),
    inscritos_id: String(input.inscritosId),
  });
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.modalidadesPorInscricao}?${params.toString()}`,
  );

  return asList<unknown>(payload)
    .map(mapModalidade)
    .filter((item): item is InscricaoModalidade => item !== null);
}

export async function enviarAtestado(input: {
  eventosId: number;
  inscritosId: number;
  modalidades: string[];
  atestado: string;
}): Promise<void> {
  await apiRequest(API_ENDPOINTS.atestadosEnviados, {
    method: 'POST',
    body: {
      eventos_id: input.eventosId,
      inscritos_id: input.inscritosId,
      confirmado: false,
      modalidades: input.modalidades,
      atestado: input.atestado,
    },
  });
}

function mapAtestado(raw: unknown): AtestadoEnviado | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = Number(item.id);
  const eventosId = Number(item.eventos_id);
  const criado = Number(item.created_at);
  const inscrito =
    item._inscritos && typeof item._inscritos === 'object' && !Array.isArray(item._inscritos)
      ? (item._inscritos as Record<string, unknown>)
      : null;
  const modalidades = Array.isArray(item.modalidades)
    ? item.modalidades.flatMap((valor) => (typeof valor === 'string' && valor.trim() ? [valor.trim()] : []))
    : [];

  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(eventosId)) {
    return null;
  }

  return {
    id,
    created_at: Number.isFinite(criado) ? criado : null,
    eventos_id: eventosId,
    inscritos_id: Number(item.inscritos_id) || 0,
    alunos_id: Number(item.alunos_id) || 0,
    confirmado: asBoolean(item.confirmado),
    nome: text(inscrito?.matriculado).trim(),
    modalidades,
    atestado: text(item.atestado),
  };
}

/** A lista segue o envio, do mais novo para o mais antigo. O GET não vem nessa ordem. */
export async function fetchAtestadosEnviados(eventosId: number): Promise<AtestadoEnviado[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.atestadosEnviados}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapAtestado)
    .filter((item): item is AtestadoEnviado => item !== null && item.eventos_id === eventosId)
    .sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0) || b.id - a.id);
}

export async function confirmarAtestado(item: AtestadoEnviado, confirmado: boolean): Promise<void> {
  await apiRequest(API_ENDPOINTS.atestadoEnviadoById(item.id), {
    method: 'PATCH',
    body: {
      eventos_id: item.eventos_id,
      inscritos_id: item.inscritos_id,
      alunos_id: item.alunos_id,
      confirmado,
      modalidades: item.modalidades,
      atestado: item.atestado,
    },
  });
}

export async function excluirAtestado(atestadoId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.atestadoEnviadoById(atestadoId), { method: 'DELETE' });
}

function mapAtestadoAprovado(raw: unknown): AtestadoAprovado | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = Number(item.id);
  const eventosId = Number(item.eventos_id);
  const aluno =
    item._alunos && typeof item._alunos === 'object' && !Array.isArray(item._alunos)
      ? (item._alunos as Record<string, unknown>)
      : null;

  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(eventosId) || asBoolean(item.excluir)) {
    return null;
  }

  return {
    id,
    eventos_id: eventosId,
    nome: text(aluno?.nome).trim(),
    esporte: text(aluno?.esporte).trim(),
    turma: text(aluno?.turma).trim(),
    motivo: text(item.observacao).trim(),
    inicio: text(item.dataInicial),
    final: text(item.dataFinal),
  };
}

/** A ordem é a do GET. */
export async function fetchAtestadosAprovados(eventosId: number): Promise<AtestadoAprovado[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.atestadosAprovados}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapAtestadoAprovado)
    .filter((item): item is AtestadoAprovado => item !== null && item.eventos_id === eventosId);
}

function instante(value: unknown): number | null {
  const numero = Number(value);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

function mapJustificativaEnviada(raw: unknown): JustificativaEnviada | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = Number(item.id);
  const eventosId = Number(item.eventos_id);
  const criado = Number(item.created_at);
  const inscrito =
    item._inscritos && typeof item._inscritos === 'object' && !Array.isArray(item._inscritos)
      ? (item._inscritos as Record<string, unknown>)
      : null;
  const modalidades = Array.isArray(item.modalidades)
    ? item.modalidades.flatMap((valor) => (typeof valor === 'string' && valor.trim() ? [valor.trim()] : []))
    : [];

  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(eventosId)) {
    return null;
  }

  return {
    id,
    created_at: Number.isFinite(criado) ? criado : null,
    eventos_id: eventosId,
    inscritos_id: Number(item.inscritos_id) || 0,
    confirmado: asBoolean(item.confirmado),
    nome: text(inscrito?.matriculado).trim(),
    modalidades,
    justificativa: text(item.justificativa).trim(),
    dataInicial: instante(item.dataInicial),
    dataFinal: instante(item.dataFinal),
  };
}

/** A lista segue o envio, do mais novo para o mais antigo. O GET não vem nessa ordem. */
export async function fetchJustificativasEnviadas(eventosId: number): Promise<JustificativaEnviada[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.justificativasEnviadas}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapJustificativaEnviada)
    .filter((item): item is JustificativaEnviada => item !== null && item.eventos_id === eventosId)
    .sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0) || b.id - a.id);
}

export async function confirmarJustificativa(item: JustificativaEnviada, confirmado: boolean): Promise<void> {
  await apiRequest(API_ENDPOINTS.justificativaEnviadaById(item.id), {
    method: 'PATCH',
    body: {
      eventos_id: item.eventos_id,
      inscritos_id: item.inscritos_id,
      confirmado,
      justificativa: item.justificativa,
      dataInicial: item.dataInicial,
      dataFinal: item.dataFinal,
      modalidades: item.modalidades,
    },
  });
}

export async function excluirJustificativa(justificativaId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.justificativaEnviadaById(justificativaId), { method: 'DELETE' });
}

function mapJustificativaAprovada(raw: unknown): JustificativaAprovada | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = Number(item.id);
  const eventosId = Number(item.eventos_id);
  const aluno =
    item._alunos && typeof item._alunos === 'object' && !Array.isArray(item._alunos)
      ? (item._alunos as Record<string, unknown>)
      : null;
  const turma =
    item._turmas && typeof item._turmas === 'object' && !Array.isArray(item._turmas)
      ? (item._turmas as Record<string, unknown>)
      : null;

  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(eventosId) || asBoolean(item.excluir)) {
    return null;
  }

  return {
    id,
    eventos_id: eventosId,
    nome: text(aluno?.nome).trim(),
    turma: text(turma?.turma).trim(),
    turmas_id: numberId(item.turmas_id),
    motivo: text(item.observacao).trim(),
    inicio: instante(item.inicio),
    final: instante(item.final),
  };
}

/** A ordem é a do GET. */
export async function fetchJustificativasAprovadas(eventosId: number): Promise<JustificativaAprovada[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.justificativasAprovadas}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapJustificativaAprovada)
    .filter((item): item is JustificativaAprovada => item !== null && item.eventos_id === eventosId);
}

export async function enviarJustificativa(input: {
  eventosId: number;
  inscritosId: number;
  modalidades: string[];
  justificativa: string;
  dataInicial: number;
  dataFinal: number;
}): Promise<void> {
  await apiRequest(API_ENDPOINTS.justificativasEnviadas, {
    method: 'POST',
    body: {
      eventos_id: input.eventosId,
      inscritos_id: input.inscritosId,
      confirmado: false,
      justificativa: input.justificativa.trim(),
      dataInicial: input.dataInicial,
      dataFinal: input.dataFinal,
      modalidades: input.modalidades,
    },
  });
}

export async function criarInscricaoModalidade(input: {
  eventosId: number;
  inscrito: Inscrito;
  esporte: Esporte;
  turma: Turma;
}): Promise<InscricaoModalidade> {
  const telefone = input.inscrito.telefone;
  const payload = await apiRequest<unknown>(API_ENDPOINTS.inscritosModalidades, {
    method: 'POST',
    body: {
      matriculado: input.inscrito.matriculado,
      titular: input.inscrito.titular,
      gerado: input.turma.listaEspera,
      listaEspera: input.turma.listaEspera,
      inscritos_id: input.inscrito.id,
      esportes_id: input.esporte.id,
      turmas_id: input.turma.id,
      telefone,
      telefoneLimpo: input.inscrito.telefoneLimpo || toTelefoneLimpo(telefone),
      esporte: input.esporte.esporte,
      turma: input.turma.turma,
      eventos_id: input.eventosId,
    },
  });
  const inscricao = mapModalidade(payload);

  if (!inscricao) {
    throw new Error('A modalidade foi enviada, mas a resposta não trouxe o registro.');
  }

  return inscricao;
}

function numeroOpcional(value: unknown): number | undefined {
  if (value == null || value === '') {
    return undefined;
  }

  const numero = Number(value);
  return Number.isFinite(numero) ? numero : undefined;
}

export async function atualizarInscricaoModalidade(input: {
  inscricao: InscricaoModalidade;
  esporte: Esporte;
  turma: Turma;
}): Promise<InscricaoModalidade> {
  const atual = await apiRequest<Record<string, unknown>>(
    API_ENDPOINTS.inscritoModalidadeById(input.inscricao.id),
  );

  if (!atual || typeof atual !== 'object') {
    throw new Error('Não foi possível ler a modalidade para alterar.');
  }

  const gerado = input.turma.listaEspera;
  const body: Record<string, unknown> = {
    matriculado: text(atual.matriculado) || input.inscricao.matriculado,
    titular: text(atual.titular) || input.inscricao.titular,
    gerado,
    listaEspera: gerado,
    inscritos_id: numberId(atual.inscritos_id) || input.inscricao.inscritos_id,
    esportes_id: input.esporte.id,
    turmas_id: input.turma.id,
    telefone: text(atual.telefone) || input.inscricao.telefone,
    esporte: input.esporte.esporte,
    turma: input.turma.turma,
    confParticipacao: asBoolean(atual.confParticipacao),
    excluir: asBoolean(atual.excluir),
    eventos_id: numberId(atual.eventos_id) || input.inscricao.eventos_id,
    enviarConfirmacao: asBoolean(atual.enviarConfirmacao),
    whatsappRecusado: asBoolean(atual.whatsappRecusado),
    telefoneErrado: asBoolean(atual.telefoneErrado),
  };
  const telefoneLimpo = text(atual.telefoneLimpo) || input.inscricao.telefoneLimpo;

  if (telefoneLimpo) {
    body.telefoneLimpo = telefoneLimpo;
  }

  const createdAt = numeroOpcional(atual.created_at);
  const numeroExclusao = numeroOpcional(atual.numeroExclusao);
  const dataExclusao = numeroOpcional(atual.dataExclusao);

  if (createdAt) {
    body.created_at = createdAt;
  }

  if (numeroExclusao) {
    body.numeroExclusao = numeroExclusao;
  }

  if (dataExclusao) {
    body.dataExclusao = dataExclusao;
  }

  const payload = await apiRequest<unknown>(API_ENDPOINTS.inscritoModalidadeById(input.inscricao.id), {
    method: 'PATCH',
    body,
  });
  const inscricao = mapModalidade(payload);

  if (!inscricao) {
    throw new Error('A modalidade foi alterada, mas a resposta não trouxe o registro.');
  }

  return inscricao;
}

function mapListaEspera(raw: unknown): ListaEspera | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  return {
    id,
    nome: text(item.nome),
    telefone: text(item.telefone),
    inscritosmodalidades_id: numberId(item.inscritosmodalidades_id),
    inscritos_id: numberId(item.inscritos_id),
    esportes_id: numberId(item.esportes_id),
    turmas_id: numberId(item.turmas_id),
    esporte: text(item.esporte),
    turma: text(item.turma),
    eventos_id: numberId(item.eventos_id),
    created_at: typeof item.created_at === 'number' ? item.created_at : null,
    excluir: asBoolean(item.excluir),
    numeroExclusao: numberId(item.numeroExclusao),
  };
}

function mapAluno(raw: unknown): Aluno | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  return {
    id,
    nome: text(item.nome),
    inscritosmodalidades_id: numberId(item.inscritosmodalidades_id),
    esportes_id: numberId(item.esportes_id),
    turmas_id: numberId(item.turmas_id),
    confParticipacao: asBoolean(item.confParticipacao),
    inscritos_id: numberId(item.inscritos_id),
    telefone: text(item.telefone),
    telefoneLimpo: text(item.telefoneLimpo),
    esporte: text(item.esporte),
    turma: text(item.turma),
    eventos_id: numberId(item.eventos_id),
    excluir: asBoolean(item.excluir),
    created_at: typeof item.created_at === 'number' ? item.created_at : null,
    numeroExclusao: numberId(item.numeroExclusao),
    dataExclusao: typeof item.dataExclusao === 'number' ? item.dataExclusao : null,
  };
}

function mapAula(raw: unknown): Aula | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  const esportes =
    item._esportes && typeof item._esportes === 'object'
      ? (item._esportes as Record<string, unknown>)
      : null;
  const turmas =
    item._turmas && typeof item._turmas === 'object'
      ? (item._turmas as Record<string, unknown>)
      : null;

  return {
    id,
    turma: text(item.turma) || text(turmas?.turma),
    esportes_id: numberId(item.esportes_id),
    turmas_id: numberId(item.turmas_id),
    esporte: text(esportes?.esporte ?? item.esporte),
    horarioAula: typeof item.horarioAula === 'number' ? item.horarioAula : null,
    listaPresenca: asBoolean(item.listaPresenca),
    contagemFeita: asBoolean(item.contagemFeita),
    totalAlunos: numberId(item.totalAlunos),
    totalPresentes: numberId(item.totalPresentes),
    faltasJustificadas: numberId(item.faltasJustificadas),
    aulaCancelada: asBoolean(item.aulaCancelada),
    motivoCancelamento: text(item.motivoCancelamento),
    eventos_id: numberId(item.eventos_id),
    excluir: asBoolean(item.excluir),
    created_at: typeof item.created_at === 'number' ? item.created_at : null,
    data: text(item.data),
    hora: numberId(item.hora),
    minutos: numberId(item.minutos),
  };
}

export async function fetchListaEspera(eventosId: number): Promise<ListaEspera[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.listaEspera}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapListaEspera)
    .filter((item): item is ListaEspera => item !== null && !item.excluir && item.eventos_id === eventosId)
    // O GET não vem por entrada. A lista segue created_at, que é o "Entrou em".
    .sort((a, b) => (a.created_at ?? 0) - (b.created_at ?? 0));
}

export async function alterarListaEspera(input: {
  item: ListaEspera;
  esporte: Esporte;
  turma: Turma;
}): Promise<void> {
  await apiRequest(API_ENDPOINTS.listaEsperaById(input.item.id), {
    method: 'PATCH',
    body: {
      nome: input.item.nome,
      telefone: input.item.telefone,
      inscritosmodalidades_id: input.item.inscritosmodalidades_id,
      inscritos_id: input.item.inscritos_id,
      esportes_id: input.esporte.id,
      turmas_id: input.turma.id,
      esporte: input.esporte.esporte,
      turma: input.turma.turma,
      eventos_id: input.item.eventos_id,
      excluir: input.item.excluir,
      ...(input.item.created_at ? { created_at: input.item.created_at } : {}),
      ...(input.item.numeroExclusao ? { numeroExclusao: input.item.numeroExclusao } : {}),
    },
  });
}

export async function excluirListaEspera(listaEsperaId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.listaEsperaExcluir, {
    method: 'PATCH',
    body: { listaespera_id: listaEsperaId },
  });
}

/** Gera o aluno da lista de espera e envia a mensagem. */
export async function gerarAlunoDaEspera(listaEsperaId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.gerarAlunoEspera, {
    method: 'POST',
    body: { listaespera_id: listaEsperaId },
  });
}

export async function fetchListaEsperaItem(listaEsperaId: number): Promise<ListaEspera | null> {
  try {
    const payload = await apiRequest<unknown>(API_ENDPOINTS.listaEsperaById(listaEsperaId));
    return mapListaEspera(payload);
  } catch {
    return null;
  }
}

export async function fetchAlunos(eventosId: number): Promise<Aluno[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.alunos}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapAluno)
    .filter((item): item is Aluno => item !== null && !item.excluir && item.eventos_id === eventosId);
}

export async function fetchAlunosTurma(eventosId: number, turmasId: number): Promise<Aluno[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.alunosTurma}?eventos_id=${eventosId}&turmas_id=${turmasId}`,
  );

  return asList<unknown>(payload)
    .map(mapAluno)
    .filter((item): item is Aluno => item !== null && !item.excluir)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export async function alterarAluno(input: {
  item: Aluno;
  esporte: Esporte;
  turma: Turma;
}): Promise<void> {
  await apiRequest(API_ENDPOINTS.alunoById(input.item.id), {
    method: 'PATCH',
    body: {
      nome: input.item.nome,
      inscritosmodalidades_id: input.item.inscritosmodalidades_id,
      esportes_id: input.esporte.id,
      turmas_id: input.turma.id,
      confParticipacao: input.item.confParticipacao,
      inscritos_id: input.item.inscritos_id,
      telefone: input.item.telefone,
      telefoneLimpo: input.item.telefoneLimpo,
      esporte: input.esporte.esporte,
      turma: input.turma.turma,
      eventos_id: input.item.eventos_id,
      excluir: input.item.excluir,
      ...(input.item.created_at ? { created_at: input.item.created_at } : {}),
      ...(input.item.numeroExclusao ? { numeroExclusao: input.item.numeroExclusao } : {}),
      ...(input.item.dataExclusao ? { dataExclusao: input.item.dataExclusao } : {}),
    },
  });
}

export async function excluirAluno(alunosId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.alunosExcluir, {
    method: 'PATCH',
    body: { alunos_id: alunosId },
  });
}

function chaveAula(aula: Aula) {
  if (/^\d{4}-\d{2}-\d{2}/.test(aula.data)) {
    return `${aula.data.slice(0, 10)}T${String(aula.hora).padStart(2, '0')}:${String(aula.minutos).padStart(2, '0')}:${String(aula.id).padStart(8, '0')}`;
  }

  if (aula.horarioAula) {
    const quando = new Date(aula.horarioAula);
    const dia = `${quando.getFullYear()}-${String(quando.getMonth() + 1).padStart(2, '0')}-${String(quando.getDate()).padStart(2, '0')}`;
    const hora = String(quando.getHours()).padStart(2, '0');
    const minutos = String(quando.getMinutes()).padStart(2, '0');

    return `${dia}T${hora}:${minutos}:${String(aula.id).padStart(8, '0')}`;
  }

  return `0000-00-00T00:00:${String(aula.id).padStart(8, '0')}`;
}

const SLOTS_AULA = ['aula1', 'aula2', 'aula3', 'aula4', 'aula5', 'aula6', 'aula7', 'aula8', 'aula9'] as const;
const mapasEmAndamento = new Map<string, Promise<MapaFrequencia>>();

function numeroFrequencia(value: unknown) {
  const numero = Number(value);
  return Number.isFinite(numero) ? numero : 0;
}

function presencaMapa(value: unknown): PresencaMapa {
  const numero = numeroFrequencia(value);

  if (numero === 1 || numero === 2 || numero === 3) {
    return numero;
  }

  return 0;
}

function rotuloHoraAula(aula: Aula) {
  if (aula.horarioAula) {
    const quando = new Date(aula.horarioAula);
    const hora = String(quando.getHours()).padStart(2, '0');
    const minutos = String(quando.getMinutes()).padStart(2, '0');
    return `${hora}:${minutos}`;
  }

  return `${String(aula.hora).padStart(2, '0')}:${String(aula.minutos).padStart(2, '0')}`;
}

function rotuloDiaAula(aula: Aula) {
  const data = aula.data.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (data) {
    return `${data[3]}/${data[2]}`;
  }

  if (!aula.horarioAula) {
    return '';
  }

  const quando = new Date(aula.horarioAula);
  const dia = String(quando.getDate()).padStart(2, '0');
  const mes = String(quando.getMonth() + 1).padStart(2, '0');

  return `${dia}/${mes}`;
}

async function gerarMapaFrequencia(turmaId: number, dataInicio: number): Promise<MapaFrequencia> {
  const token = readAuthToken();

  if (!token) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  await apiRequest(`${API_ENDPOINTS.mapaFrequencia}?turma_id=${turmaId}&dataInicio=${dataInicio}`, { token });

  const payload = await apiRequest<unknown>(API_ENDPOINTS.frequencia, { token });
  const linhas = asList<unknown>(payload).flatMap((raw) => {
    if (!raw || typeof raw !== 'object') {
      return [];
    }

    const item = raw as Record<string, unknown>;

    if (numeroFrequencia(item.turmas_id) !== turmaId) {
      return [];
    }

    return [
      {
        id: numeroFrequencia(item.id),
        created_at: numeroFrequencia(item.created_at),
        nome: text(item.nome).trim(),
        alunos_id: numeroFrequencia(item.alunos_id),
        aulas: SLOTS_AULA.map((slot) => numeroFrequencia(item[slot])),
      },
    ];
  });
  const cabeca = linhas
    .filter((item) => !item.nome)
    .sort((a, b) => b.created_at - a.created_at)[0];

  if (!cabeca) {
    throw new Error('O mapa não retornou as aulas dessa turma.');
  }

  const slots = cabeca.aulas
    .map((aulaId, indice) => ({ aulaId, indice }))
    .filter((item) => item.aulaId > 0);
  const aulas = await Promise.all(
    slots.map(async (item) => {
      const aulaPayload = await apiRequest<unknown>(API_ENDPOINTS.aulaById(item.aulaId), { token });
      return mapAula(aulaPayload);
    }),
  );

  return {
    colunas: slots.map((item, indice) => ({
      aulaId: item.aulaId,
      rotulo: aulas[indice] ? rotuloDiaAula(aulas[indice]) : '',
      hora: aulas[indice] ? rotuloHoraAula(aulas[indice]) : '',
    })),
    alunos: linhas
      .filter((item) => item.nome && item.created_at >= cabeca.created_at)
      .map((item) => ({
        id: item.alunos_id || item.id,
        nome: item.nome,
        presencas: slots.map((slot) => presencaMapa(item.aulas[slot.indice])),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}

/** O endpoint recria a tabela frequencia da turma. A chamada em andamento é reaproveitada. */
export function buscarMapaFrequencia(turmaId: number, dataInicio: number): Promise<MapaFrequencia> {
  const chave = `${turmaId}:${dataInicio}`;
  const atual = mapasEmAndamento.get(chave);

  if (atual) {
    return atual;
  }

  const tarefa = gerarMapaFrequencia(turmaId, dataInicio).finally(() => {
    mapasEmAndamento.delete(chave);
  });
  mapasEmAndamento.set(chave, tarefa);

  return tarefa;
}

const resumosEmAndamento = new Map<string, Promise<ResumoPresencaTurma[]>>();

function nomeAddon(item: Record<string, unknown>, chave: string, campo: string) {
  const relacionado = item[chave];

  if (!relacionado || typeof relacionado !== 'object') {
    return '';
  }

  return text((relacionado as Record<string, unknown>)[campo]).trim();
}

function mapResumoPresenca(
  raw: unknown,
  eventosId: number,
  esportes: Map<number, string>,
  turmas: Map<number, string>,
): ResumoPresencaTurma | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);
  const evento = numberId(item.eventos_id);
  const esportesId = numberId(item.esportes_id);
  const turmasId = numberId(item.turmas_id);

  if (!id || evento !== eventosId) {
    return null;
  }

  const modalidade = nomeAddon(item, '_esportes', 'esporte') || text(item.esporte).trim() || esportes.get(esportesId) || '';
  const turma = nomeAddon(item, '_turmas', 'turma') || text(item.turma).trim() || turmas.get(turmasId) || '';

  return {
    id,
    eventos_id: evento,
    esportes_id: esportesId,
    turmas_id: turmasId,
    modalidade,
    turma,
    alunos: numeroFrequencia(item.alunos),
    aulas: numeroFrequencia(item.totalAulas),
    listaPresenca: numeroFrequencia(item.vagas),
    presentes: numeroFrequencia(item.presentes),
    faltasJustificadas: numeroFrequencia(item.faltasJustificadas),
  };
}

async function gerarResumoPresenca(
  eventosId: number,
  dataInicial: number,
  dataFinal: number,
): Promise<ResumoPresencaTurma[]> {
  const token = readAuthToken();

  if (!token) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  await apiRequest(
    `${API_ENDPOINTS.resumoPresenca}?dataInicial=${dataInicial}&dataFinal=${dataFinal}&eventos_id=${eventosId}`,
    { token },
  );

  const [payload, esportes, turmas] = await Promise.all([
    apiRequest<unknown>(API_ENDPOINTS.turmasPresenca, { token }),
    fetchEsportes(eventosId),
    fetchTurmas(eventosId),
  ]);
  const nomesEsporte = new Map(esportes.map((item) => [item.id, item.esporte]));
  const nomesTurma = new Map(turmas.map((item) => [item.id, item.turma]));

  return asList<unknown>(payload)
    .map((item) => mapResumoPresenca(item, eventosId, nomesEsporte, nomesTurma))
    .filter((item): item is ResumoPresencaTurma => item !== null)
    .sort((a, b) => {
      const modalidade = a.modalidade.localeCompare(b.modalidade, 'pt-BR');

      if (modalidade !== 0) {
        return modalidade;
      }

      return a.turma.localeCompare(b.turma, 'pt-BR');
    });
}

/** O endpoint apaga e recria turmasPresenca do evento. A chamada em andamento é reaproveitada. */
export function buscarResumoPresenca(
  eventosId: number,
  dataInicial: number,
  dataFinal: number,
): Promise<ResumoPresencaTurma[]> {
  const chave = `${eventosId}:${dataInicial}:${dataFinal}`;
  const atual = resumosEmAndamento.get(chave);

  if (atual) {
    return atual;
  }

  const tarefa = gerarResumoPresenca(eventosId, dataInicial, dataFinal).finally(() => {
    resumosEmAndamento.delete(chave);
  });
  resumosEmAndamento.set(chave, tarefa);

  return tarefa;
}

export async function fetchAulas(eventosId: number): Promise<Aula[]> {
  const payload = await apiRequest<unknown>(`${API_ENDPOINTS.aulas}?eventos_id=${eventosId}`);

  return asList<unknown>(payload)
    .map(mapAula)
    .filter((item): item is Aula => item !== null && !item.excluir && item.eventos_id === eventosId)
    // O GET não vem em ordem de horário. A programação segue data, hora e minutos.
    .sort((a, b) => chaveAula(a).localeCompare(chaveAula(b)));
}

export async function fetchAulasTurma(eventosId: number, turmasId: number): Promise<Aula[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.aulasTurma}?eventos_id=${eventosId}&turmas_id=${turmasId}`,
  );

  return asList<unknown>(payload)
    .map(mapAula)
    .filter((item): item is Aula => item !== null && !item.excluir);
}

export async function alterarAula(input: { item: Aula; esporte: Esporte; turma: Turma }): Promise<void> {
  await apiRequest(API_ENDPOINTS.aulaById(input.item.id), {
    method: 'PATCH',
    body: {
      turma: input.turma.turma,
      esportes_id: input.esporte.id,
      turmas_id: input.turma.id,
      horarioAula: input.item.horarioAula,
      listaPresenca: input.item.listaPresenca,
      contagemFeita: input.item.contagemFeita,
      totalAlunos: input.item.totalAlunos,
      totalPresentes: input.item.totalPresentes,
      faltasJustificadas: input.item.faltasJustificadas,
      aulaCancelada: input.item.aulaCancelada,
      motivoCancelamento: input.item.motivoCancelamento,
      eventos_id: input.item.eventos_id,
      excluir: input.item.excluir,
      data: input.item.data,
      hora: input.item.hora,
      minutos: input.item.minutos,
      ...(input.item.created_at ? { created_at: input.item.created_at } : {}),
    },
  });
}

export async function excluirAula(aulasId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.aulaById(aulasId), { method: 'DELETE' });
}

export async function fetchAula(aulaId: number): Promise<Aula | null> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.aulaById(aulaId), { token: readAuthToken() });
  return mapAula(payload);
}

function mapChamada(raw: unknown): ChamadaAluno | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const id = numberId(item.id);

  if (!id) {
    return null;
  }

  return {
    id,
    aulas_id: numberId(item.aulas_id),
    esportes_id: numberId(item.esportes_id),
    turmas_id: numberId(item.turmas_id),
    horarioAula: typeof item.horarioAula === 'number' ? item.horarioAula : null,
    alunos_id: numberId(item.alunos_id),
    alunoPresente: asBoolean(item.alunoPresente),
    faltaJustificada: asBoolean(item.faltaJustificada),
    alunoNome: text(item.alunoNome).trim(),
    data: text(item.data),
    hora: numberId(item.hora),
    minutos: numberId(item.minutos),
    eventos_id: numberId(item.eventos_id),
    excluir: asBoolean(item.excluir),
  };
}

export async function fetchChamada(aulasId: number): Promise<ChamadaAluno[]> {
  const payload = await apiRequest<unknown>(
    `${API_ENDPOINTS.listaPresencaAula}?aulas_id=${aulasId}`,
    { token: readAuthToken() },
  );

  return asList<unknown>(payload)
    .map(mapChamada)
    .filter((item): item is ChamadaAluno => item !== null && !item.excluir)
    .sort((a, b) => a.alunoNome.localeCompare(b.alunoNome, 'pt-BR'));
}

function exigirSessao() {
  const token = readAuthToken();

  if (!token) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  return token;
}

/** O endpoint gera a chamada da aula e marca a lista como criada. */
export async function gerarChamada(aulasId: number): Promise<number | null> {
  const payload = await apiRequest<unknown>(API_ENDPOINTS.gerarListaPresenca(aulasId), {
    token: exigirSessao(),
  });

  return Array.isArray(payload) ? payload.length : null;
}

/** Apaga a chamada da aula para que ela possa ser gerada de novo. */
export async function excluirListaPresenca(aulasId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.excluirListaPresenca(aulasId), {
    token: exigirSessao(),
  });
}

/** O PATCH grava só o que recebe: sem o nome, apaga o aluno; sem o restante, acusa registro duplicado. */
export async function marcarPresenca(item: ChamadaAluno, alunoPresente: boolean): Promise<void> {
  await apiRequest(API_ENDPOINTS.chamadaById(item.id), {
    method: 'PATCH',
    token: exigirSessao(),
    body: {
      aulas_id: item.aulas_id,
      esportes_id: item.esportes_id,
      turmas_id: item.turmas_id,
      horarioAula: item.horarioAula,
      alunos_id: item.alunos_id,
      alunoNome: item.alunoNome,
      alunoPresente,
      faltaJustificada: item.faltaJustificada,
      data: item.data,
      hora: item.hora,
      minutos: item.minutos,
      eventos_id: item.eventos_id,
      excluir: item.excluir,
    },
  });
}

export async function excluirChamada(chamadaId: number): Promise<void> {
  await apiRequest(API_ENDPOINTS.chamadaById(chamadaId), {
    method: 'DELETE',
    token: exigirSessao(),
  });
}

export async function cancelarAula(aulaId: number, motivo: string): Promise<void> {
  const token = exigirSessao();

  await apiRequest(API_ENDPOINTS.aulaById(aulaId), {
    method: 'PATCH',
    token,
    body: {
      aulaCancelada: true,
      motivoCancelamento: motivo.trim(),
    },
  });

  try {
    await apiRequest(API_ENDPOINTS.faltaJustificada(aulaId), { token });
  } catch (error) {
    await apiRequest(API_ENDPOINTS.aulaById(aulaId), {
      method: 'PATCH',
      token,
      body: {
        aulaCancelada: false,
        motivoCancelamento: '',
      },
    }).catch(() => undefined);
    throw error;
  }
}

async function limparFaltasJustificadas(aulaId: number, token: string): Promise<void> {
  const chamada = await fetchChamada(aulaId);

  await Promise.all(
    chamada
      .filter((item) => item.faltaJustificada)
      .map((item) =>
        apiRequest(API_ENDPOINTS.chamadaById(item.id), {
          method: 'PATCH',
          token,
          body: { faltaJustificada: false },
        }),
      ),
  );
}

/** Tira o cancelamento da aula e desfaz a falta justificada gravada por ele. */
export async function desfazerCancelamentoAula(aulaId: number): Promise<void> {
  const token = exigirSessao();

  await limparFaltasJustificadas(aulaId, token);

  try {
    await apiRequest(API_ENDPOINTS.aulaById(aulaId), {
      method: 'PATCH',
      token,
      body: {
        aulaCancelada: false,
        motivoCancelamento: '',
      },
    });
  } catch (error) {
    await apiRequest(API_ENDPOINTS.faltaJustificada(aulaId), { token }).catch(() => undefined);
    throw error;
  }
}
