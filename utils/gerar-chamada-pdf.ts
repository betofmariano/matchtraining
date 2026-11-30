export type GerarChamadaPdfInput = {
  modalidade: string;
  turma: string;
  quando: string;
  linhas: { nome: string; presente: boolean; quando: string }[];
};

export async function gerarChamadaPdf(_input: GerarChamadaPdfInput): Promise<void> {
  throw new Error('A geração de PDF está disponível na versão web.');
}
