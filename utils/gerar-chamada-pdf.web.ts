import type { GerarChamadaPdfInput } from '@/utils/gerar-chamada-pdf';

export type { GerarChamadaPdfInput };

const NAVY: [number, number, number] = [27, 43, 75];
const HEADER: [number, number, number] = [36, 86, 168];

export async function gerarChamadaPdf(input: GerarChamadaPdfInput): Promise<void> {
  const [{ default: jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf/dist/jspdf.es.min.js'),
    import('jspdf-autotable'),
  ]);

  const autoTable = autoTableModule.default;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const marginLeft = 14;
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...NAVY);
  doc.text('Lista de Presença', pageWidth / 2, 16, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(input.modalidade || '—', pageWidth / 2, 26, { align: 'center' });
  doc.text(input.turma || '—', pageWidth / 2, 32, { align: 'center' });
  doc.text(input.quando || '—', pageWidth / 2, 38, { align: 'center' });
  doc.text(`Quantidade de alunos: ${input.linhas.length}`, pageWidth / 2, 46, { align: 'center' });

  autoTable(doc, {
    startY: 52,
    head: [['Nome', 'Presença', 'Data']],
    body: input.linhas.map((item) => [item.nome, item.presente ? 'Sim' : 'Não', item.quando]),
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 11,
      cellPadding: 2,
      textColor: NAVY,
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 11,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 100 },
      1: { cellWidth: 32, halign: 'center' },
      2: { cellWidth: 40, halign: 'center' },
    },
    margin: { left: marginLeft, right: marginLeft },
  });

  doc.save(`lista-presenca-${Date.now()}.pdf`);
}
