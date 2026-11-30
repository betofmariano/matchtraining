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
  doc.text(`Evento: ${input.evento || '—'}`, marginLeft, 24);
  doc.text(`Período: ${formatarDia(input.dataInicial)} a ${formatarDia(input.dataFinal)}`, marginLeft, 30);
  doc.text(`Modalidade: ${input.modalidade || 'Todas'}`, marginLeft, 36);
  doc.text(`Turma: ${input.turma || 'Todas'}`, marginLeft, 42);
  doc.text(`Total de alunos: ${input.totalAlunos}`, marginLeft, 48);
  doc.text(`Total presentes: ${input.totalPresentes}`, marginLeft, 54);
  doc.text(`Gerado em: ${formatarGeradoEm(agora)}`, marginLeft, 60);

  autoTable(doc, {
    startY: 66,
    head: [[
      'Modalidade',
      'Turma',
      'Alunos turma',
      'Aulas período',
      'Lista presença',
      'Total presente',
      'Faltas justif.',
      'Índice % Presença',
    ]],
    body: input.linhas.map((item) => [
      item.modalidade,
      item.turma,
      String(item.alunos),
      String(item.aulas),
      String(item.listaPresenca),
      String(item.presentes),
      String(item.faltasJustificadas),
      indicePresenca(item.presentes, item.listaPresenca),
    ]),
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 12,
      cellPadding: 1.6,
      overflow: 'linebreak',
      valign: 'middle',
      textColor: NAVY,
    },
    headStyles: {
      fillColor: HEADER,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
    },
    didParseCell: (data) => {
      if (data.column.index === 0 || data.column.index === 1) {
        data.cell.styles.halign = 'left';
      }
    },
    columnStyles: {
      0: { cellWidth: 40, halign: 'left' },
      1: { cellWidth: 78, halign: 'left' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 24, halign: 'center' },
      4: { cellWidth: 26, halign: 'center' },
      5: { cellWidth: 26, halign: 'center' },
      6: { cellWidth: 24, halign: 'center' },
      7: { cellWidth: 22, halign: 'center' },
    },
    margin: { left: marginLeft, right: marginLeft },
  });

  doc.save(`presenca-por-turmas-${Date.now()}.pdf`);
}
