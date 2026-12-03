import type { GerarResumoPresencaPdfInput } from '@/utils/gerar-resumo-presenca-pdf';

export type { GerarResumoPresencaPdfInput };

const NAVY: [number, number, number] = [27, 43, 75];
const HEADER: [number, number, number] = [36, 86, 168];

function formatarDia(iso: string) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!match) {
    return iso;
  }

  return `${match[3]}/${match[2]}/${match[1]}`;
}

function indicePresenca(presentes: number, lista: number) {
  if (lista <= 0) {
    return '0';
  }

  return String(Math.round((presentes / lista) * 100));
}

function formatarMilhar(valor: number) {
  const inteiro = String(Math.trunc(Math.abs(valor)));
  const comPonto = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return valor < 0 ? `-${comPonto}` : comPonto;
}

function formatarGeradoEm(agora: Date) {
  const dia = String(agora.getDate()).padStart(2, '0');
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const hora = String(agora.getHours()).padStart(2, '0');
  const minutos = String(agora.getMinutes()).padStart(2, '0');

  return `${dia}/${mes}/${agora.getFullYear()} ${hora}:${minutos}`;
}

export async function gerarResumoPresencaPdf(input: GerarResumoPresencaPdfInput): Promise<void> {
  const [{ default: jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf/dist/jspdf.es.min.js'),
    import('jspdf-autotable'),
  ]);

  const autoTable = autoTableModule.default;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const marginLeft = 10;
  const pageWidth = doc.internal.pageSize.getWidth();
  const agora = new Date();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...NAVY);
  doc.text('Presença por turmas', pageWidth / 2, 14, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);

  const margemDireita = pageWidth - marginLeft;
  doc.text(`Período: ${formatarDia(input.dataInicial)} a ${formatarDia(input.dataFinal)}`, marginLeft, 22);
  doc.text(`Total de alunos: ${formatarMilhar(input.totalAlunos)}`, pageWidth / 2, 22, { align: 'center' });
  doc.text(`Total presentes: ${formatarMilhar(input.totalPresentes)}`, margemDireita, 22, { align: 'right' });

  let inicioTabela = 28;
  if (input.modalidade) {
    doc.text(`Modalidade: ${input.modalidade}`, marginLeft, 28);
    inicioTabela = 34;
  }

  const larguraNumero = 17;
  const larguraModalidade = 56;
  const larguraTurma = 119;
  const paddingNumero = 1.6;
  const numeros = input.linhas.map((item) => [
    formatarMilhar(item.alunos),
    formatarMilhar(item.aulas),
    formatarMilhar(item.listaPresenca),
    formatarMilhar(item.presentes),
    formatarMilhar(item.faltasJustificadas),
    indicePresenca(item.presentes, item.listaPresenca),
  ]);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  const folgaDireita = numeros[0]?.map((_, coluna) => {
    const maior = numeros.reduce((atual, linha) => Math.max(atual, doc.getTextWidth(linha[coluna])), 0);
    return Math.max(0, (larguraNumero - paddingNumero * 2 - maior) / 2);
  }) ?? [];

  autoTable(doc, {
    startY: inicioTabela,
    head: [[
      'Modalidade',
      'Turma',
      'Alunos\nturma',
      'Aulas\nperíodo',
      'Lista\npresença',
      'Total\npresente',
      'Faltas\njustif.',
      'Índice %\nPresença',
    ]],
    body: input.linhas.map((item) => [
      item.modalidade,
      item.turma,
      formatarMilhar(item.alunos),
      formatarMilhar(item.aulas),
      formatarMilhar(item.listaPresenca),
      formatarMilhar(item.presentes),
      formatarMilhar(item.faltasJustificadas),
      indicePresenca(item.presentes, item.listaPresenca),
    ]),
    theme: 'plain',
    tableLineWidth: 0,
    styles: {
      font: 'helvetica',
      fontSize: 12,
      cellPadding: 1.6,
      overflow: 'linebreak',
      valign: 'middle',
      textColor: NAVY,
      lineWidth: 0,
    },
    headStyles: {
      fillColor: false,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      lineWidth: 0,
    },
    willDrawCell: (data) => {
      if (data.section !== 'head' || data.column.index !== 0) {
        return;
      }

      const largura = data.table.columns.reduce((soma, coluna) => soma + coluna.width, 0);
      data.doc.setFillColor(...HEADER);
      data.doc.setLineWidth(0.4);
      data.doc.setDrawColor(...HEADER);
      data.doc.rect(data.cell.x - 0.2, data.cell.y - 0.2, largura + 0.4, data.cell.height + 0.4, 'F');
    },
    didParseCell: (data) => {
      if (data.column.index === 0 || data.column.index === 1) {
        data.cell.styles.halign = 'left';
      }
      if (data.section === 'body' && data.column.index === 1) {
        data.cell.styles.fontSize = 10;
      }
      if (data.section === 'body' && data.column.index >= 2) {
        const folga = folgaDireita[data.column.index - 2] ?? 0;
        data.cell.styles.halign = 'right';
        data.cell.styles.cellPadding = {
          top: paddingNumero,
          right: paddingNumero + folga,
          bottom: paddingNumero,
          left: paddingNumero,
        };
      }
    },
    columnStyles: {
      0: { cellWidth: larguraModalidade, halign: 'left' },
      1: { cellWidth: larguraTurma, halign: 'left' },
      2: { cellWidth: larguraNumero, halign: 'center' },
      3: { cellWidth: larguraNumero, halign: 'center' },
      4: { cellWidth: larguraNumero, halign: 'center' },
      5: { cellWidth: larguraNumero, halign: 'center' },
      6: { cellWidth: larguraNumero, halign: 'center' },
      7: { cellWidth: larguraNumero, halign: 'center' },
    },
    margin: { left: marginLeft, right: marginLeft },
  });

  const fimTabela = (doc as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 28;
  const alturaPagina = doc.internal.pageSize.getHeight();
  let yGerado = fimTabela + 8;

  if (yGerado > alturaPagina - 12) {
    doc.addPage();
    yGerado = 14;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...NAVY);
  doc.text(`Gerado em: ${formatarGeradoEm(agora)}`, marginLeft, yGerado);

  doc.save(`presenca-por-turmas-${Date.now()}.pdf`);
}
