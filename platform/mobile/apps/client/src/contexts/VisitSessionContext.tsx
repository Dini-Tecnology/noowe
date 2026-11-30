import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ServiceModel } from '@okinawa/shared/config/capabilities';
import { getSupabaseClient } from '@/shared/services/supabase';
import customerBackend, { type AcceptTableUserInviteResult, type ServiceQrResolution, type VisitSession } from '../services/customer-backend';

const STORAGE_KEY = '@noowe/client/visit-session/v1';

/** Lançado por `openFromQr` quando `beforeCheckIn` recusa — nada foi aberto no servidor. */
export class QrCheckInCancelled extends Error {
  constructor() {
    super('QR check-in cancelled');
    this.name = 'QrCheckInCancelled';
  }
}

/** Mesmo código (P0010) que o servidor devolve no check-in, para cair no desfecho "fechado" já mapeado. */
export function restaurantClosedError(): Error & { code: string } {
  return Object.assign(new Error('Restaurante fechado no momento'), { code: 'P0010' });
}

export type OpenFromQrOptions = {
  dev?: boolean;
  /**
   * Chamado com o restaurante dono do QR antes de qualquer check-in. Devolver
   * false cancela sem tocar no servidor nem na sessão atual.
   */
  beforeCheckIn?: (resolution: ServiceQrResolution) => Promise<boolean>;
  /**
   * Chamado só por quem vai ABRIR uma mesa (ainda sem sessão ativa); devolve o tamanho do
   * grupo ou null para desistir (ADR-016). Quem entra numa mesa já aberta não é perguntado.
   */
  askPartySize?: (info: { seats: number | null }) => Promise<number | null>;
};

type VisitSessionContextValue = {
  session: VisitSession | null;
  restoring: boolean;
  /**
   * ADR-021: sem internet a comanda continua visível (guardada no aparelho) e nada novo pode ser
   * pedido. `true` enquanto a sessão mostrada não pôde ser confirmada no servidor.
   */
  offline: boolean;
  /** `dev` uses the emulator check-in, which skips the reservation/waitlist requirement (database dev flag). */
  openFromQr: (qrData: string, options?: OpenFromQrOptions) => Promise<VisitSession>;
  /** Abre a mesa depois que a recepção liberou a solicitação de abertura (ADR-016). */
  openFromApprovedRequest: (capacityRequestId: string) => Promise<VisitSession>;
  joinFromInvite: (token: string) => Promise<VisitSession>;
  /** Entra na mesa pelo código de 6 dígitos do convite (ADR-019). */
  joinFromInviteCode: (code: string) => Promise<VisitSession>;
  /**
   * Accepts an @username invite (ADR-011). Only an `accepted` result moves the
   * visit; `awaiting_capacity` and closed invites leave the current table as is.
   */
  joinFromUserInvite: (inviteId: string) => Promise<AcceptTableUserInviteResult>;
  /** `serviceModel` é a experiência escolhida na descoberta (ADR-017); ignorado com mesa aberta. */
  selectRestaurant: (restaurantId: string, serviceModel?: ServiceModel) => Promise<void>;
  selectWaitlistJourney: (restaurantId: string, waitlistEntryId: string, serviceModel: 'fine_dining' | 'casual_dining') => Promise<void>;
  /** `confirmUnpaid`: a pessoa confirmou sair sem pagar, e a parte fica com o titular. */
  leaveTable: (confirmUnpaid?: boolean) => Promise<void>;
  clearSession: () => Promise<void>;
  refreshSession: () => Promise<VisitSession | null>;
  completeCheckout: (tableSessionId: string) => Promise<void>;
};

const VisitSessionContext = createContext<VisitSessionContextValue | null>(null);

export function VisitSessionProvider({ children }: React.PropsWithChildren) {
  const [session, setSession] = useState<VisitSession | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [offline, setOffline] = useState(false);
  const currentSession = useRef<VisitSession | null>(null);
  const version = useRef(0);

  useEffect(() => {
    let cachedTable: VisitSession | null = null;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!stored) return;
        const parsed = JSON.parse(stored) as VisitSession;
        if (parsed.restaurantId && parsed.tableSessionId) cachedTable = parsed;
        // A cached table membership must be confirmed by the server.
        if (parsed.restaurantId && !parsed.tableSessionId && version.current === 0) {
          currentSession.current = parsed;
          setSession(parsed);
        }
      })
      .catch(() => AsyncStorage.removeItem(STORAGE_KEY))
      .then(async () => {
        const active = await customerBackend.getActiveVisit();
        if (version.current !== 0) return;
        currentSession.current = active ?? currentSession.current;
        setSession(currentSession.current);
        if (currentSession.current) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(currentSession.current));
        else await AsyncStorage.removeItem(STORAGE_KEY);
      })
      .catch(() => {
        // Sem internet: a comanda guardada continua visível, marcada como não confirmada. O servidor
        // é a fonte da verdade e a reconfirma assim que a conexão voltar (ADR-021).
        if (cachedTable && version.current === 0) {
          currentSession.current = cachedTable;
          setSession(cachedTable);
          setOffline(true);
        }
      })
      .finally(() => setRestoring(false));
  }, []);

  const persist = useCallback(async (next: VisitSession | null) => {
    version.current += 1;
    currentSession.current = next;
    setSession(next);
    setOffline(false);
    if (next) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const openFromQr = useCallback(async (qrData: string, options?: OpenFromQrOptions) => {
    const resolution = await customerBackend.resolveServiceQr(qrData);
    if (options?.beforeCheckIn && !(await options.beforeCheckIn(resolution))) throw new QrCheckInCancelled();
    const next = resolution.kind === 'counter'
      ? {
          restaurantId: resolution.restaurantId,
          tableId: '',
          tableSessionId: '',
          tableNumber: resolution.counterLabel,
          serviceModel: resolution.serviceModel,
        }
      : await (async () => {
          // Fechado: avisa antes de perguntar o nº de pessoas. O check-in do servidor segue barrando.
          if (resolution.isOpen === false && !options?.dev) throw restaurantClosedError();
          let partySize: number | undefined;
          // Só quem abre a mesa responde, e só onde o grupo não vem da reserva/fila (Fine).
          if (!resolution.hasActiveSession && resolution.asksPartySize !== false && options?.askPartySize) {
            const asked = await options.askPartySize({ seats: resolution.seats ?? null });
            if (asked == null) throw new QrCheckInCancelled();
            partySize = asked;
          }
          return options?.dev
            ? customerBackend.devCheckIn(qrData, resolution.serviceModel, partySize)
            : customerBackend.checkIn(qrData, resolution.serviceModel, partySize);
        })();
    await persist(next);
    return next;
  }, [persist]);

  const openFromApprovedRequest = useCallback(async (capacityRequestId: string) => {
    const next = await customerBackend.checkInApproved(capacityRequestId);
    await persist(next);
    return next;
  }, [persist]);

  const joinFromInvite = useCallback(async (token: string) => {
    const next = await customerBackend.joinTableInvite(token);
    await persist(next);
    return next;
  }, [persist]);

  const joinFromInviteCode = useCallback(async (code: string) => {
    const next = await customerBackend.joinTableByCode(code);
    await persist(next);
    return next;
  }, [persist]);

  const joinFromUserInvite = useCallback(async (inviteId: string) => {
    const result = await customerBackend.acceptTableUserInvite(inviteId);
    if (result.status === 'accepted' && result.visit) await persist(result.visit);
    return result;
  }, [persist]);

  const selectRestaurant = useCallback(async (restaurantId: string, serviceModel?: ServiceModel) => {
    // Already seated: keep the table session (and its model) instead of wiping it out.
    if (session?.tableSessionId) return;
    // Browsing the same restaurant: only the chosen experience may change.
    if (session?.restaurantId === restaurantId) {
      if (serviceModel && session.serviceModel !== serviceModel) await persist({ ...session, serviceModel });
      return;
    }
    await persist({ restaurantId, tableId: '', tableSessionId: '', tableNumber: '', ...(serviceModel ? { serviceModel } : {}) });
  }, [persist, session]);

  const selectWaitlistJourney = useCallback(async (
    restaurantId: string,
    waitlistEntryId: string,
    serviceModel: 'fine_dining' | 'casual_dining',
  ) => {
    if (session?.tableSessionId) return;
    await persist({ restaurantId, tableId: '', tableSessionId: '', tableNumber: '', waitlistEntryId, serviceModel });
  }, [persist, session]);

  const clearSession = useCallback(() => persist(null), [persist]);

  const refreshSession = useCallback(async () => {
    let active: VisitSession | null;
    try {
      active = await customerBackend.getActiveVisit();
    } catch (error) {
      // Não conseguiu confirmar: mantém a comanda que está na tela e avisa que está sem conexão.
      if (currentSession.current?.tableSessionId) setOffline(true);
      throw error;
    }
    // "Sem mesa" no servidor não apaga a experiência escolhida (ex.: Retirada), que só existe no aparelho.
    const chosen = currentSession.current && !currentSession.current.tableSessionId ? currentSession.current : null;
    await persist(active ?? chosen);
    return active;
  }, [persist]);

  // APP-01: a primeira restauração pode rodar antes do login (sem usuário, o servidor diz "sem visita").
  // Quando o usuário entra ou troca, a comanda ativa dele é buscada de novo.
  useEffect(() => {
    let auth;
    try { auth = getSupabaseClient()?.auth; } catch { return undefined; } // sem Supabase configurado (testes)
    if (!auth?.onAuthStateChange) return undefined;
    const { data } = auth.onAuthStateChange((event, authSession) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && authSession?.user) void refreshSession().catch(() => undefined);
      if (event === 'SIGNED_OUT') void persist(null);
    });
    return () => data.subscription.unsubscribe();
  }, [refreshSession, persist]);

  const completeCheckout = useCallback(async (tableSessionId: string) => {
    // Do not clear a newer visit if an older payment finishes in the background.
    if (currentSession.current?.tableSessionId === tableSessionId) await persist(null);
  }, [persist]);

  const leaveTable = useCallback(async (confirmUnpaid?: boolean) => {
    if (session?.tableSessionId) {
      await customerBackend.leaveTableSession(session.tableSessionId, confirmUnpaid === true);
    }
    await persist(null);
  }, [persist, session]);

  const value = useMemo(() => ({
    session, restoring, offline, openFromQr, openFromApprovedRequest, joinFromInvite, joinFromInviteCode, joinFromUserInvite, selectRestaurant, selectWaitlistJourney, leaveTable, clearSession, refreshSession, completeCheckout,
  }), [
    session, restoring, offline, openFromQr, openFromApprovedRequest, joinFromInvite, joinFromInviteCode, joinFromUserInvite, selectRestaurant, selectWaitlistJourney, leaveTable, clearSession, refreshSession, completeCheckout,
  ]);

  return <VisitSessionContext.Provider value={value}>{children}</VisitSessionContext.Provider>;
}

export function useVisitSession(): VisitSessionContextValue {
  const context = useContext(VisitSessionContext);
  if (!context) throw new Error('useVisitSession must be used inside VisitSessionProvider');
  return context;
}
