/** Mesmo tratamento do Bubble: trim, minúsculas e iniciais maiúsculas. */
export function formatNome(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (chunk) => chunk.toUpperCase());
}

export function nomeCompletoValido(value: string): boolean {
  const parts = formatNome(value).split(' ').filter(Boolean);
  return parts.length >= 2 && parts.every((part) => part.length >= 2);
}
