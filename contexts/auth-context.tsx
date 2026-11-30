import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getSafeMessage } from '@/services/api';
import {
  cadastrarGestor,
  clearAuthToken,
  getMe,
  loginGestor,
  readAuthToken,
  saveAuthToken,
} from '@/services/auth-service';
import type { GestorUser } from '@/types/user';

type SignUpInput = {
  nome: string;
  email: string;
  telefone: string;
  password: string;
  foto: File;
};

type AuthContextValue = {
  user: GestorUser | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (dados: SignUpInput) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<GestorUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = readAuthToken();

    if (!token) {
      setReady(true);
      return;
    }

    let active = true;

    getMe(token)
      .then((gestor) => {
        if (active) {
          setUser(gestor);
        }
      })
      .catch(() => {
        clearAuthToken();
      })
      .finally(() => {
        if (active) {
          setReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const token = await loginGestor(email, password);
    const gestor = await getMe(token);
    saveAuthToken(token);
    setUser(gestor);
  }, []);

  const signUp = useCallback(async (dados: SignUpInput) => {
    await cadastrarGestor(dados);
    clearAuthToken();
    setUser(null);
  }, []);

  const signOut = useCallback(() => {
    clearAuthToken();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      signIn,
      signUp,
      signOut,
    }),
    [ready, signIn, signOut, signUp, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth precisa estar dentro de AuthProvider.');
  }

  return context;
}

export function authErrorMessage(error: unknown): string {
  return getSafeMessage(error);
}
