export const ROTULOS_SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'] as const;

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

export type CelulaCalendario = {
  data: Date;
  noMes: boolean;
};

export function normalizarDia(data: Date): Date {
  const dia = new Date(data);
  dia.setHours(0, 0, 0, 0);
  return dia;
}

export function mesmoDia(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function nomeMes(indice: number): string {
  return MESES[indice] ?? MESES[0];
}

export function dentroDoIntervalo(data: Date, minimo?: Date, maximo?: Date): boolean {
  const tempo = normalizarDia(data).getTime();
  if (minimo && tempo < normalizarDia(minimo).getTime()) {
    return false;
  }
  if (maximo && tempo > normalizarDia(maximo).getTime()) {
    return false;
  }
  return true;
}

export function somarMes(ano: number, mes: number, delta: number): { ano: number; mes: number } {
  const data = new Date(ano, mes + delta, 1);
  return { ano: data.getFullYear(), mes: data.getMonth() };
}

export function gradeDoMes(ano: number, mes: number): CelulaCalendario[] {
  const primeiro = new Date(ano, mes, 1);
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  let offset = primeiro.getDay() - 1;
  if (offset < 0) {
    offset = 6;
  }

  const celulas: CelulaCalendario[] = [];
  const diasAntes = new Date(ano, mes, 0).getDate();

  for (let indice = offset - 1; indice >= 0; indice -= 1) {
    celulas.push({
      data: normalizarDia(new Date(ano, mes - 1, diasAntes - indice)),
      noMes: false,
    });
  }

  for (let dia = 1; dia <= diasNoMes; dia += 1) {
    celulas.push({ data: normalizarDia(new Date(ano, mes, dia)), noMes: true });
  }

  let seguinte = 1;
  while (celulas.length < 42) {
    celulas.push({
      data: normalizarDia(new Date(ano, mes + 1, seguinte)),
      noMes: false,
    });
    seguinte += 1;
  }

  return celulas;
}

export function isoDeData(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function dataDeIso(valor: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!match) {
    return null;
  }
  const data = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (data.getFullYear() !== Number(match[1]) || data.getMonth() !== Number(match[2]) - 1 || data.getDate() !== Number(match[3])) {
    return null;
  }
  return normalizarDia(data);
}

export function formatarDia(valor: string): string {
  const data = dataDeIso(valor);
  if (!data) {
    return '';
  }
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${data.getFullYear()}`;
}
