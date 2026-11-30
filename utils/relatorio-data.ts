export function normalizar(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function formatarMatriculaEm(ms: number | null) {
  if (!ms) {
    return '';
  }

  const data = new Date(ms);
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = String(data.getFullYear()).slice(-2);
  const hora = String(data.getHours()).padStart(2, '0');
  const minutos = String(data.getMinutes()).padStart(2, '0');

  return `${dia}/${mes}/${ano} - ${hora}:${minutos}`;
}

export function hojeIso() {
  const data = new Date();
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');

  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function parseDia(valor: string) {
  const match = valor.trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);

  if (!match) {
    return null;
  }

  const dia = Number(match[1]);
  const mes = Number(match[2]);
  let ano = match[3] ? Number(match[3]) : new Date().getFullYear();

  if (ano < 100) {
    ano += 2000;
  }

  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return null;
  }

  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function diaDaAula(aula: { data: string; horarioAula: number | null }) {
  if (/^\d{4}-\d{2}-\d{2}/.test(aula.data)) {
    return aula.data.slice(0, 10);
  }

  if (!aula.horarioAula) {
    return '';
  }

  const data = new Date(aula.horarioAula);
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');

  return `${ano}-${mes}-${dia}`;
}

export function formatarDataAula(aula: {
  data: string;
  hora: number;
  minutos: number;
  horarioAula: number | null;
}) {
  const dia = diaDaAula(aula);

  if (!dia) {
    return '';
  }

  const [, mes, data] = dia.split('-');
  let hora = aula.hora;
  let minutos = aula.minutos;

  if (!aula.data && aula.horarioAula) {
    const quando = new Date(aula.horarioAula);
    hora = quando.getHours();
    minutos = quando.getMinutes();
  }

  return `${data}/${mes} - ${String(hora).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}
