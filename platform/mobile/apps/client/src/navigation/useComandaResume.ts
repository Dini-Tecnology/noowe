import { useEffect, useRef } from 'react';
import { useVisitSession } from '../contexts/VisitSessionContext';
import { Notifications } from '../services/customer-push';
import { hasPendingTableInvite } from '../utils/pending-table-invite';
import { hasPendingTableQr } from '../utils/pending-table-qr';
import { goToComanda } from './comanda';

const RESUME_WINDOW_MS = 30_000;
const RECENT_PUSH_MS = 60_000;

/**
 * ADR-021: abrir o app com uma comanda ativa leva direto a ela. A comanda vem do servidor (a sessão é
 * restaurada por `customer_get_active_visit`), então vale igual depois de fechar o app ou em outro
 * celular. Roda uma vez por abertura e cede a quem já tem destino: QR/convite pendente ou push tocado.
 */
export function useResumeActiveComanda(navigation: any) {
  const { session, restoring } = useVisitSession();
  const decided = useRef(false);
  const openedAt = useRef<number | null>(null);
  useEffect(() => { openedAt.current = Date.now(); }, []);

  useEffect(() => {
    if (restoring || decided.current) return;
    // APP-01: a comanda pode chegar só depois do login; espera por ela na abertura, sem sequestrar a navegação depois.
    if (!session?.tableSessionId) {
      if (openedAt.current !== null && Date.now() - openedAt.current > RESUME_WINDOW_MS) decided.current = true;
      return;
    }
    decided.current = true;
    void (async () => {
      const [qr, invite, push] = await Promise.all([
        hasPendingTableQr(),
        hasPendingTableInvite(),
        Notifications.getLastNotificationResponseAsync().catch(() => null),
      ]);
      // Só um push que acabou de abrir o app tem destino próprio; o último push de dias atrás não conta.
      const recentPush = !!push && Date.now() - (push.notification?.date ?? 0) < RECENT_PUSH_MS;
      if (qr || invite || recentPush) return;
      goToComanda(navigation);
    })();
  }, [restoring, session?.tableSessionId, navigation]);
}
