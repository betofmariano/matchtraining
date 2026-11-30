import type { MapaFrequencia, PresencaMapa } from '@/types/matricula';

export type GerarMapaFrequenciaPdfInput = {
  evento: string;
  modalidade: string;
  turma: string;
  mapa: MapaFrequencia;
};

export async function gerarMapaFrequenciaPdf(_input: GerarMapaFrequenciaPdfInput): Promise<void> {
  throw new Error('A geração de PDF está disponível na versão web.');
}
