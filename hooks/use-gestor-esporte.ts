import { useEffect, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { fetchEventoGestores, gestorApenasEsporte, gestorOuGestorEsporte } from '@/services/usuarios';

export function useGestorEsporte(eventosId: number) {
  const { user, ready } = useAuth();
  const [somenteEsporte, setSomenteEsporte] = useState(false);
  const [gestor, setGestor] = useState(false);
  const [consultado, setConsultado] = useState(false);

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (!user || !Number.isFinite(eventosId) || eventosId <= 0) {
      setSomenteEsporte(false);
      setGestor(false);
      setConsultado(true);
      return;
    }

    let ativo = true;
    setConsultado(false);

    fetchEventoGestores(eventosId)
      .then((vinculos) => {
        if (ativo) {
          setSomenteEsporte(gestorApenasEsporte(vinculos, user.id));
          setGestor(gestorOuGestorEsporte(vinculos, user.id));
        }
      })
      .catch(() => {
        if (ativo) {
          setSomenteEsporte(false);
          setGestor(false);
        }
      })
      .finally(() => {
        if (ativo) {
          setConsultado(true);
        }
      });

    return () => {
      ativo = false;
    };
  }, [eventosId, ready, user]);

  return { pronto: ready && consultado, somenteEsporte, gestor };
}
