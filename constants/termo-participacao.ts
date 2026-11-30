import type { Evento } from '@/types/matricula';

export type SecaoTermo = {
  titulo: string;
  texto: string;
};

export type TermoParticipacao = {
  titulo: string;
  subtitulo: string;
  secoes: SecaoTermo[];
};

const TERMO_JOCKEY: TermoParticipacao = {
  titulo: 'Termo de participação',
  subtitulo: 'Escolinhas do Jockey Club Uberaba',
  secoes: [
    {
      titulo: 'Saúde e segurança',
      texto:
        'Como participante ou responsável legal pelo aluno inscrito, declaro que, até onde tenho conhecimento, não há impedimento de saúde para a prática da modalidade escolhida. Comprometo-me a comunicar à equipe das Escolinhas qualquer condição ou restrição que possa afetar a participação e a seguir as orientações de segurança da equipe.',
    },
    {
      titulo: 'Riscos da atividade',
      texto:
        'Estou ciente de que a prática esportiva envolve riscos próprios da modalidade, como quedas, choques e lesões, inclusive em atividades organizadas pelas Escolinhas fora do clube.',
    },
    {
      titulo: 'Uso de imagem',
      texto:
        'Não farei qualquer restrição quanto à utilização de imagens pelos programas da instituição, voluntários e outros parceiros, em cartazes, jornais, revistas, dentre outros.',
    },
  ],
};

const TERMOS_POR_EVENTO: Record<number, TermoParticipacao> = {
  18: TERMO_JOCKEY,
};

function termoDoClube(evento: Pick<Evento, 'evento'>): TermoParticipacao | null {
  if (evento.evento.trim().toLocaleLowerCase('pt-BR') === 'jockey club uberaba') {
    return TERMO_JOCKEY;
  }

  return null;
}

export function termoDoEvento(evento: Pick<Evento, 'id' | 'evento' | 'regulamento'>): TermoParticipacao {
  const configurado = TERMOS_POR_EVENTO[evento.id] ?? termoDoClube(evento);

  if (configurado) {
    return configurado;
  }

  const texto = evento.regulamento.trim();

  return {
    titulo: 'Termo de participação',
    subtitulo: evento.evento,
    secoes: texto ? [{ titulo: '', texto }] : [],
  };
}
