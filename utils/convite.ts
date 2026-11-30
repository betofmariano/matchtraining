const SESSAO_CONVITE = 'matchtraining.convite';

export type SessaoConvite = {
  token: string;
  telefone: string;
};

export function urlCadastroGestor(token: string): string {
  const origem =
    process.env.EXPO_PUBLIC_APP_URL?.replace(/\/$/, '') ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8081');
  const destino = new URL('/signup', origem);
  destino.searchParams.set('token', token);
  return destino.toString();
}

export function mensagemConvite(token: string): string {
  return `Você foi convidado para criar uma conta de gestor no MatchTraining. Abra o cadastro: ${urlCadastroGestor(token)}`;
}

export function salvarSessaoConvite(sessao: SessaoConvite): void {
  if (typeof sessionStorage === 'undefined') {
    return;
  }

  sessionStorage.setItem(SESSAO_CONVITE, JSON.stringify(sessao));
}

export function lerSessaoConvite(): SessaoConvite | null {
  if (typeof sessionStorage === 'undefined') {
    return null;
  }

  const bruto = sessionStorage.getItem(SESSAO_CONVITE);

  if (!bruto) {
    return null;
  }

  try {
    const sessao = JSON.parse(bruto) as SessaoConvite;

    if (typeof sessao.token === 'string' && typeof sessao.telefone === 'string' && sessao.telefone) {
      return sessao;
    }
  } catch {
    return null;
  }

  return null;
}

export function limparSessaoConvite(): void {
  if (typeof sessionStorage === 'undefined') {
    return;
  }

  sessionStorage.removeItem(SESSAO_CONVITE);
}
