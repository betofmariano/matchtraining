export type Evento = {
  id: number;
  evento: string;
  local_id: number;
  ativo: boolean;
  encerrado: boolean;
  inscricaoSite: boolean;
  tipoEvento: string;
  mensagem: string;
  regulamento: string;
  whatsappConfirmacao: string;
  logoUrl: string;
  bannerUrl: string;
  nomeLocal: string;
};

export type Titular = {
  id: number;
  titular: string;
  matricula: string;
  telefone: string;
  telefoneLimpo: string;
  socioAtleta: boolean;
  excluir: boolean;
  eventos_id: number;
  regulamentoLido: boolean;
  created_at: number | null;
};

export type Inscrito = {
  id: number;
  matriculado: string;
  titular: string;
  titulares_id: number;
  socioAtleta: boolean;
  matricula: string;
  telefone: string;
  telefoneLimpo: string;
  problemaSaude: boolean;
  problemaSaudeDesc: string;
  dataNascimento: string;
  regulamentoLido: boolean;
  eventos_id: number;
  excluir: boolean;
};

export type Esporte = {
  id: number;
  esporte: string;
  eventos_id: number;
  inscricaoLiberada: boolean;
  inscricaoUnica: boolean;
  aceitaJustificativa: boolean;
  created_at: number | null;
};

export type Turma = {
  id: number;
  turma: string;
  esportes_id: number;
  eventos_id: number;
  inscricaoLiberada: boolean;
  listaEspera: boolean;
  observacao: string;
  esporte: string;
  created_at: number | null;
};

export type Horario = {
  id: number;
  created_at: number | null;
  eventos_id: number;
  esportes_id: number;
  turmas_id: number;
  hora: number;
  minutos: number;
  segunda: boolean;
  terca: boolean;
  quarta: boolean;
  quinta: boolean;
  sexta: boolean;
  sabado: boolean;
  domingo: boolean;
  esporte: string;
  turma: string;
};

export type ListaEspera = {
  id: number;
  nome: string;
  telefone: string;
  inscritosmodalidades_id: number;
  inscritos_id: number;
  esportes_id: number;
  turmas_id: number;
  esporte: string;
  turma: string;
  eventos_id: number;
  created_at: number | null;
  excluir: boolean;
  numeroExclusao: number;
};

export type Aluno = {
  id: number;
  nome: string;
  inscritosmodalidades_id: number;
  esportes_id: number;
  turmas_id: number;
  confParticipacao: boolean;
  inscritos_id: number;
  telefone: string;
  telefoneLimpo: string;
  esporte: string;
  turma: string;
  eventos_id: number;
  excluir: boolean;
  created_at: number | null;
  numeroExclusao: number;
  dataExclusao: number | null;
};

export type Aula = {
  id: number;
  turma: string;
  esportes_id: number;
  turmas_id: number;
  esporte: string;
  horarioAula: number | null;
  listaPresenca: boolean;
  contagemFeita: boolean;
  totalAlunos: number;
  totalPresentes: number;
  faltasJustificadas: number;
  aulaCancelada: boolean;
  motivoCancelamento: string;
  eventos_id: number;
  excluir: boolean;
  created_at: number | null;
  data: string;
  hora: number;
  minutos: number;
};

export type ChamadaAluno = {
  id: number;
  aulas_id: number;
  esportes_id: number;
  turmas_id: number;
  horarioAula: number | null;
  alunos_id: number;
  alunoPresente: boolean;
  faltaJustificada: boolean;
  alunoNome: string;
  data: string;
  hora: number;
  minutos: number;
  eventos_id: number;
  excluir: boolean;
};

export type AtestadoEnviado = {
  id: number;
  created_at: number | null;
  eventos_id: number;
  inscritos_id: number;
  alunos_id: number;
  confirmado: boolean;
  nome: string;
  modalidades: string[];
  atestado: string;
};

export type AtestadoAprovado = {
  id: number;
  eventos_id: number;
  nome: string;
  esporte: string;
  turma: string;
  motivo: string;
  inicio: string;
  final: string;
};

export type JustificativaEnviada = {
  id: number;
  created_at: number | null;
  eventos_id: number;
  inscritos_id: number;
  confirmado: boolean;
  nome: string;
  modalidades: string[];
  justificativa: string;
  dataInicial: number | null;
  dataFinal: number | null;
};

export type JustificativaAprovada = {
  id: number;
  eventos_id: number;
  nome: string;
  turma: string;
  turmas_id: number;
  motivo: string;
  inicio: number | null;
  final: number | null;
};

/** 0 sem registro, 1 presente, 2 falta justificada, 3 falta. */
export type PresencaMapa = 0 | 1 | 2 | 3;

export type MapaFrequencia = {
  colunas: { aulaId: number; rotulo: string; hora: string }[];
  alunos: { id: number; nome: string; presencas: PresencaMapa[] }[];
};

export type ResumoPresencaTurma = {
  id: number;
  eventos_id: number;
  esportes_id: number;
  turmas_id: number;
  modalidade: string;
  turma: string;
  alunos: number;
  aulas: number;
  listaPresenca: number;
  presentes: number;
  faltasJustificadas: number;
};

export type InscricaoModalidade = {
  id: number;
  matriculado: string;
  titular: string;
  gerado: boolean;
  listaEspera: boolean;
  inscritos_id: number;
  esportes_id: number;
  turmas_id: number;
  telefone: string;
  telefoneLimpo: string;
  esporte: string;
  turma: string;
  confParticipacao: boolean;
  excluir: boolean;
  eventos_id: number;
  created_at: number | null;
};
