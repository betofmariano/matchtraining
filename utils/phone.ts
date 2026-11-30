export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * DDD + número, só dígitos, sem 0 inicial e sem o DDI 55.
 * O 55 sai só quando o tamanho indica código do país (12 ou 13 dígitos).
 * DDD 55 nacional, com 10 ou 11 dígitos, permanece.
 */
export function toTelefoneLimpo(value: string): string {
  const digits = onlyDigits(value).replace(/^0+/, '');

  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return digits.slice(2);
  }

  return digits;
}

export function telefoneLimpoValido(value: string): boolean {
  const digits = toTelefoneLimpo(value);
  return digits.length === 10 || digits.length === 11;
}

/** Máscara (99)99999-9999. Com 10 dígitos, o hífen fica no telefone fixo: (99)9999-9999. */
export function maskTelefone(value: string): string {
  const digits = toTelefoneLimpo(value).slice(0, 11);

  if (!digits) {
    return '';
  }

  if (digits.length <= 2) {
    return `(${digits}`;
  }

  const ddd = digits.slice(0, 2);
  const number = digits.slice(2);

  if (digits.length > 10) {
    return `(${ddd})${number.slice(0, 5)}-${number.slice(5, 9)}`;
  }

  if (number.length <= 4) {
    return `(${ddd})${number}`;
  }

  return `(${ddd})${number.slice(0, 4)}-${number.slice(4, 8)}`;
}
