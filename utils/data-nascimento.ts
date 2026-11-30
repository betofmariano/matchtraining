const DATA_NASCIMENTO = /^(\d{2})\/(\d{2})\/(\d{2})$/;

/** Mantém a digitação em dd/mm/yy. Um ano com quatro dígitos vira os dois finais. */
export function maskDataNascimento(value: string): string {
  const digits = value.replace(/\D/g, '');
  const normalized = digits.length >= 8 ? `${digits.slice(0, 4)}${digits.slice(6, 8)}` : digits.slice(0, 6);
  const day = normalized.slice(0, 2);
  const month = normalized.slice(2, 4);
  const year = normalized.slice(4, 6);

  if (!month) {
    return day;
  }

  if (!year) {
    return `${day}/${month}`;
  }

  return `${day}/${month}/${year}`;
}

function anoCompleto(ano: number): number {
  return ano >= 30 ? 1900 + ano : 2000 + ano;
}

export function dataNascimentoValida(value: string): boolean {
  const match = DATA_NASCIMENTO.exec(value);

  if (!match) {
    return false;
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = anoCompleto(Number(match[3]));
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
