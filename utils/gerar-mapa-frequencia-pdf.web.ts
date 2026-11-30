import type { GerarMapaFrequenciaPdfInput } from '@/utils/gerar-mapa-frequencia-pdf';
import type { PresencaMapa } from '@/types/matricula';

export type { GerarMapaFrequenciaPdfInput };

const PDF_COLORS = {
  navy: [27, 43, 75] as [number, number, number],
  headerBg: [244, 246, 250] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  headerBorder: [197, 197, 197] as [number, number, number],
};

function corPreenchimento(status: PresencaMapa): [number, number, number] {
  if (status === 1) {
    return [34, 160, 107];
  }

  if (status === 2) {
    return [245, 196, 0];
  }

  if (status === 3) {
    return [17, 17, 17];
  }

  return [255, 255, 255];
}

function corBorda(status: PresencaMapa): [number, number, number] {
  if (status === 1) {
    return [34, 160, 107];
  }

  if (status === 2) {
    return [245, 196, 0];
  }

  if (status === 3) {
    return [17, 17, 17];
  }

  return [197, 197, 197];
}

function drawStatusBox(
  doc: import('jspdf').jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  status: PresencaMapa,
) {
  const padding = 0.7;
  const boxX = x + padding;
  const boxY = y + padding;
  const boxWidth = Math.max(width - padding * 2, 2);
  const boxHeight = Math.max(height - padding * 2, 3);
  const [fillR, fillG, fillB] = corPreenchimento(status);
  const [borderR, borderG, borderB] = corBorda(status);

  doc.setFillColor(fillR, fillG, fillB);
  doc.setDrawColor(borderR, borderG, borderB);
  doc.setLineWidth(0.25);
  doc.roundedRect(boxX, boxY, boxWidth, boxHeight, 0.8, 0.8, 'FD');
}

function drawLegendSwatch(doc: import('jspdf').jsPDF, x: number, y: number, status: PresencaMapa) {
  drawStatusBox(doc, x - 0.7, y - 3.2, 6, 4.5, status);
}

function drawLegend(doc: import('jspdf').jsPDF, marginLeft: number, legendY: number) {
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...PDF_COLORS.navy);
  doc.text('Legenda:', marginLeft, legendY);

  doc.setFont('helvetica', 'normal');
  const items: { status: PresencaMapa; label: string }[] = [
    { status: 1, label: 'Presente' },
    { status: 2, label: 'Falta justificada' },
    { status: 3, label: 'Falta' },
    { status: 0, label: 'Sem Lista de Presença' },
  ];
  let x = marginLeft;
  const itemsY = legendY + 5;

  items.forEach((item) => {
    drawLegendSwatch(doc, x + 2, itemsY, item.status);
    doc.text(item.label, x + 10, itemsY);
    x += doc.getTextWidth(item.label) + 18;
  });
}

function formatarGeradoEm(agora: Date) {
  const dia = String(agora.getDate()).padStart(2, '0');
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const ano = agora.getFullYear();
  const hora = String(agora.getHours()).padStart(2, '0');
  const minutos = String(agora.getMinutes()).padStart(2, '0');

  return `${dia}/${mes}/${ano} ${hora}:${minutos}`;
}

function slugArquivo(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function gerarMapaFrequenciaPdf(input: GerarMapaFrequenciaPdfInput): Promise<void> {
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
  const { evento, modalidade, turma, mapa } = input;
  const filename = `mapa-frequencia-${slugArquivo(modalidade)}-${Date.now()}.pdf`;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...PDF_COLORS.navy);
  doc.text('Mapa de Frequência', pageWidth / 2, 14, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Evento: ${evento || '—'}`, marginLeft, 24);
  doc.text(`Modalidade: ${modalidade}`, marginLeft, 30);
  doc.text(`Turma: ${turma}`, marginLeft, 36);
  doc.text(`Total de alunos: ${mapa.alunos.length}`, marginLeft, 42);
  doc.text(`Gerado em: ${formatarGeradoEm(new Date())}`, marginLeft, 48);

  const legendY = 54;
  drawLegend(doc, marginLeft, legendY);
  const tableStartY = legendY + 10;

  const head = ['Nome', ...mapa.colunas.map((coluna) => `${coluna.rotulo}\n${coluna.hora}`)];
  const body = mapa.alunos.map((aluno) => [aluno.nome, ...mapa.colunas.map(() => '')]);
  const nameColumnWidth = 100;
  const nameFontSize = 10;
  const dateFontSize = 8;
  const dateColumnCount = Math.max(mapa.colunas.length, 1);
  const dateColumnWidth = (pageWidth - marginLeft * 2 - nameColumnWidth) / dateColumnCount;

  autoTable(doc, {
    startY: tableStartY,
    head: [head],
    body,
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: dateFontSize,
      cellPadding: 1.5,
      overflow: 'linebreak',
      valign: 'middle',
      halign: 'center',
      fillColor: PDF_COLORS.white,
      textColor: PDF_COLORS.navy,
      lineColor: PDF_COLORS.headerBorder,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: PDF_COLORS.headerBg,
      textColor: PDF_COLORS.navy,
      fontStyle: 'bold',
      fontSize: dateFontSize,
    },
    columnStyles: {
      0: { cellWidth: nameColumnWidth, halign: 'left', fontStyle: 'bold', fontSize: nameFontSize },
      ...Object.fromEntries(
        mapa.colunas.map((_, index) => [index + 1, { cellWidth: dateColumnWidth, minCellHeight: 8 }]),
      ),
    },
    margin: { left: marginLeft, right: marginLeft },
    didParseCell: (data) => {
      if (data.column.index === 0) {
        data.cell.styles.fontSize = nameFontSize;
        data.cell.styles.fontStyle = 'bold';
      }

      if (data.section === 'body' && data.column.index > 0) {
        data.cell.text = [''];
      }

      if (data.section === 'head' && data.column.index > 0) {
        data.cell.styles.fillColor = PDF_COLORS.white;
      }
    },
    willDrawCell: (data) => {
      if (data.section === 'head' && data.column.index > 0) {
        drawStatusBox(doc, data.cell.x, data.cell.y, data.cell.width, data.cell.height, 0);
      }
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index === 0) {
        return;
      }

      const aluno = mapa.alunos[data.row.index];
      const valor = aluno?.presencas[data.column.index - 1];

      if (valor == null) {
        return;
      }

      drawStatusBox(doc, data.cell.x, data.cell.y, data.cell.width, data.cell.height, valor);
    },
  });

  doc.save(filename);
}
