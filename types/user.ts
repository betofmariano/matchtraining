export type UsuarioCadastro = {
  id: number;
  nome: string;
  email: string;
  telefone: string;
  foto: string;
  gestor: boolean;
  gestorEsporte: boolean;
  administrador: boolean;
  aprovado: boolean;
  bloqueado: boolean;
  excluido: boolean;
};

export type EventoGestor = {
  id: number;
  eventos_id: number;
  users_id: number;
  nome: string;
  email: string;
  gestor: boolean;
  gestorEsporte: boolean;
  gestorEvento: boolean;
  esportes: { id: number; esporte: string }[];
};

export type GestorUser = {
  id: number;
  email: string;
  nome: string;
  gestor: boolean;
  administrador: boolean;
  aprovado: boolean;
  bloqueado: boolean;
  excluido: boolean;
  fotoUrl: string;
};
