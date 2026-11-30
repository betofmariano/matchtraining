import type { ResumoPresencaTurma } from '@/types/matricula';

export type GerarResumoPresencaPdfInput = {
  evento: string;
  dataInicial: string;
  dataFinal: string;
  modalidade: string;
  turma: string;
  linhas: ResumoPresencaTurma[];
  totalAlunos: number;
  totalPresentes: number;
};

export async function gerarResumoPresencaPdf(_input: GerarResumoPresencaPdfInput): Promise<void> {
  throw new Error('A geração de PDF está disponível na versão web.');
}
