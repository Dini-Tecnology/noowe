import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ApiService from '@okinawa/shared/services/api';
import { getSupabaseClient } from '@okinawa/shared/services/supabase';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';
import type { CustomerAssistanceHub, RestaurantApproval } from '@okinawa/shared/services/supabase-api';
import { useRestaurantRole } from '../../../contexts/RestaurantRoleContext';
import type { KdsOrder, KdsStatus, OrderStatus, TabOrder } from './v2Types';
import { useRegisterRemoteRefresh } from './remoteRefreshRegistry';
import { saoPauloDateKey } from './calendarDate';
import { userErrorMessage } from '@okinawa/shared/utils/user-error-message';
import { formatTableLabel } from './tableLabel';
import { ACTIVE_CALL_STATUSES } from './liveStatus';
import { kdsCardStatus } from './kdsItems';
import { flattenMenuRows, type MenuItemSummary } from './menuRows';

export { flattenMenuRows, type MenuItemSummary };

type AsyncState<T> = {
  data: T;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

type RawOrderItem = {
  id?: string;
  name?: string;
  quantity?: number;
  total_price?: number | string | null;
  unit_price?: number | string | null;
  status?: string;
  expected_ready_at?: string | null;
  special_instructions?: string | null;
};

type RawOrder = {
  id: string;
  table_number?: string | number | null;
  table_id?: string | null;
  order_type?: string | null;
  status?: string;
  total_amount?: number | string | null;
  subtotal?: number | string | null;
  tip_amount?: number | string | null;
  created_at?: string;
  updated_at?: string;
  customer?: {
    full_name?: string | null;
    email?: string | null;
  } | null;
  customer_name?: string | null;
  special_instructions?: string | null;
  order_items?: RawOrderItem[];
};

type RawKdsItem = {
  id: string;
  order_id: string;
  table_number?: string | number | null;
  customer_name?: string | null;
  name?: string | null;
  quantity?: number;
  status?: string;
  order_status?: string;
  expected_ready_at?: string | null;
  created_at?: string;
  order_created_at?: string;
  special_instructions?: string | null;
  allergens?: string[] | null;
  dinerAllergies?: string | null;
  fromWaitlist?: boolean | null;
};

type RawTable = {
  id: string;
  table_number?: string | number | null;
  seats?: number | string | null;
  status?: string | null;
  section?: string | null;
  shape?: string | null;
  qr_code?: string | null;
  merged_into_id?: string | null;
  merged_into_number?: string | null;
  effective_seats?: number | string | null;
  merged_children?: { id: string; table_number?: string | number | null; seats?: number | string | null }[] | null;
  can_rearrange?: boolean | null;
  active_session?: {
    id?: string | null;
    guest_name?: string | null;
    guest_count?: number | string | null;
    started_at?: string | null;
    total_spent?: number | string | null;
    spent_hidden?: boolean | null;
    remaining_cents?: number | string | null;
    partial_payment?: boolean | null;
    headcount?: number | string | null;
    origin?: string | null;
    origin_name?: string | null;
    idle_since?: string | null;
  } | null;
  active_reservation?: {
    id?: string | null;
    customer_name?: string | null;
    party_size?: number | string | null;
  } | null;
};

export type SessionOrigin = 'qr' | 'reservation' | 'queue' | 'staff';

const ORIGIN_LABELS: Record<SessionOrigin, string> = { qr: 'QR', reservation: 'Reserva', queue: 'Fila', staff: 'Equipe' };

/** Texto do chip de origem; a reserva mostra o nome do cliente. */
export function originChipLabel(origin: SessionOrigin | null, name: string | null): string | null {
  if (!origin) return null;
  return origin === 'reservation' && name ? `Reserva · ${name}` : ORIGIN_LABELS[origin];
}

export function idleMinutesSince(idleSince: string | null | undefined, now: Date = new Date()): number | null {
  if (!idleSince) return null;
  const ms = now.getTime() - new Date(idleSince).getTime();
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 60000) : null;
}

export type V2Table = {
  id: string;
  label: string;
  seats: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning' | 'payment' | 'partial_payment' | 'blocked';
  guests: number;
  guestName: string | null;
  totalSpent: number;
  /** O servidor não entrega o consumo desta mesa a este perfil (aditivo, item G). */
  spentHidden: boolean;
  /** Quanto falta pagar, em centavos; nulo para quem não vê a conta (resposta 86). */
  remainingCents: number | null;
  /** Parte da conta já foi paga: o Maître vê o estado, sem valores. */
  partialPayment: boolean;
  sessionId: string | null;
  reservationId: string | null;
  reservationName: string | null;
  reservationGuests: number;
  time: string;
  section: string;
  shape: string;
  hasQR: boolean;
  /** Mesa principal à qual esta está unida (ADR-018); null se não for uma mesa filha. */
  mergedIntoId: string | null;
  mergedIntoLabel: string | null;
  /** Soma dos lugares do grupo de mesas unidas; igual a `seats` numa mesa sozinha. */
  effectiveSeats: number;
  mergedChildren: { id: string; label: string; seats: number }[];
  /** Pessoas que a sessão ativa acomoda (0 sem sessão). */
  headcount: number;
  /** O papel logado pode trocar, juntar e separar mesas (servidor decide). */
  canRearrange: boolean;
  /** De onde veio a comanda (ADR-021): QR, reserva (com nome), fila ou aberta pela equipe. */
  origin: SessionOrigin | null;
  originLabel: string | null;
  /** Há quanto tempo a comanda está parada, em minutos; null se ainda dentro do tempo do alerta. */
  idleMinutes: number | null;
};

export type DashboardSnapshot = {
  restaurant_id?: string;
  generated_at?: string;
  orders_today: number;
  /** Pedidos pagos no dia: a base do ticket médio. */
  paid_orders_today: number;
  active_orders: number;
  revenue_today: number;
  tables: {
    total: number;
    occupied: number;
    available: number;
    reserved: number;
    cleaning: number;
  };
  open_calls: number;
  kds_queue: number;
};

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function elapsedLabel(value?: string | null): string {
  if (!value) return '';
  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return '';

  const diffMinutes = Math.max(0, Math.floor((Date.now() - then) / 60000));
  return diffMinutes < 1 ? 'agora' : minutesLabel(diffMinutes);
}

/** F1-5: um só formato de tempo decorrido nas telas da equipe ("45min", "3h 5min", "2d 15h"), nunca "3805min". */
export function minutesLabel(totalMinutes: number): string {
  const m = Math.max(0, Math.floor(totalMinutes));
  if (m < 60) return `${m}min`;
  const hours = Math.floor(m / 60);
  if (hours < 24) return m % 60 ? `${hours}h ${m % 60}min` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
}

function clockLabel(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function mapOrderStatus(status?: string): OrderStatus {
  if (status === 'ready') return 'ready';
  if (status === 'preparing' || status === 'open_for_additions') return 'preparing';
  return 'new';
}

function itemLabel(item: RawOrderItem | RawKdsItem): string {
  const quantity = toNumber(item.quantity, 1);
  return `${quantity}x ${item.name || 'Item'}`;
}

/**
 * N1-3 / C1-1 / O7-4: o ticket do KDS mostra observação, alergia de quem vai comer e alérgenos do prato.
 * A alergia vem em maiúsculas para não passar despercebida.
 */
export function kdsItemLabel(item: RawKdsItem): string {
  const allergens = Array.isArray(item.allergens) ? item.allergens.filter(Boolean) : [];
  return [
    itemLabel(item),
    item.special_instructions?.trim() ? `obs: ${item.special_instructions.trim()}` : null,
    item.dinerAllergies?.trim() ? `ALERGIA: ${item.dinerAllergies.trim().toUpperCase()}` : null,
    allergens.length ? `contém ${allergens.join(', ')}` : null,
  ].filter(Boolean).join(' · ');
}

export function shortOrderId(id: string): string {
  return `#${id.slice(0, 8).toUpperCase()}`;
}

export function customerDisplayName(customerName?: string | null): string {
  return customerName?.trim() || 'Cliente';
}

export function customerInitials(customerName?: string | null): string {
  const parts = customerDisplayName(customerName).split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('pt-BR');
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('pt-BR');
}

export function mapOrderToTabOrder(raw: RawOrder): TabOrder {
  const items = Array.isArray(raw.order_items) ? raw.order_items : [];
  const itemTotal = items.reduce((sum, item) => sum + toNumber(item.total_price), 0);
  const total = toNumber(raw.total_amount, toNumber(raw.subtotal, itemTotal));

  return {
    id: raw.id,
    table: raw.table_number ? `${formatTableLabel(raw.table_number)}` : raw.table_id ? 'Mesa vinculada' : 'Sem mesa',
    items: items.length ? items.map(itemLabel) : ['Pedido sem itens vinculados'],
    total,
    time: clockLabel(raw.created_at) || elapsedLabel(raw.created_at),
    status: mapOrderStatus(raw.status),
    rawStatus: raw.status || 'pending',
    orderType: raw.order_type ?? null,
    customerName: raw.customer?.full_name || raw.customer_name || raw.customer?.email || undefined,
    notes: raw.special_instructions || undefined,
    createdAt: raw.created_at,
  };
}

export function mapKdsRowsToOrders(rows: RawKdsItem[]): KdsOrder[] {
  const grouped = new Map<string, KdsOrder>();

  for (const row of rows) {
    const existing = grouped.get(row.order_id);
    const item: [string, string] = [
      kdsItemLabel(row),
      row.expected_ready_at ? clockLabel(row.expected_ready_at) : elapsedLabel(row.created_at),
    ];

    if (existing) {
      existing.items.push(item);
      existing.itemIds.push(row.id);
      existing.itemStates.push({ id: row.id, status: row.status ?? 'pending' });
      existing.status = kdsCardStatus(existing.itemStates);
      continue;
    }

    grouped.set(row.order_id, {
      id: row.order_id,
      itemIds: [row.id],
      itemStates: [{ id: row.id, status: row.status ?? 'pending' }],
      // Pedido sem mesa (retirada): quem a cozinha chama é o nome do cliente.
      // O6-7: quem pediu da fila ainda não tem mesa: o pedido vai para a Área de espera.
      table: row.table_number ? `${formatTableLabel(row.table_number)}`
        : row.fromWaitlist ? `Área de espera${row.customer_name ? ` · ${row.customer_name}` : ''}`
          : row.customer_name ? `Sem mesa · ${row.customer_name}` : 'Sem mesa',
      meta: `${elapsedLabel(row.order_created_at || row.created_at)} na fila`,
      status: kdsCardStatus([{ id: row.id, status: row.status ?? 'pending' }]),
      items: [item],
      time: clockLabel(row.order_created_at || row.created_at),
      customerName: row.customer_name || undefined,
    });
  }

  return Array.from(grouped.values());
}

export function mapTable(raw: RawTable): V2Table {
  const status = (raw.status || 'available') as V2Table['status'];
  const sessionGuestName = raw.active_session?.guest_name?.trim() || null;
  const reservationName = raw.active_reservation?.customer_name?.trim() || null;
  // CA-B2: quem está de fato na comanda (headcount), não o número digitado na abertura.
  const sessionGuests = toNumber(raw.active_session?.headcount, toNumber(raw.active_session?.guest_count, 0));
  const reservationGuests = toNumber(raw.active_reservation?.party_size, 0);
  return {
    id: raw.id,
    label: String(raw.table_number || raw.id.slice(0, 4)),
    seats: toNumber(raw.seats, 1),
    status,
    guests: sessionGuests || reservationGuests,
    guestName: sessionGuestName || reservationName,
    totalSpent: toNumber(raw.active_session?.total_spent, 0),
    spentHidden: Boolean(raw.active_session?.spent_hidden),
    remainingCents: raw.active_session?.remaining_cents == null ? null : toNumber(raw.active_session.remaining_cents, 0),
    partialPayment: Boolean(raw.active_session?.partial_payment),
    sessionId: raw.active_session?.id || null,
    reservationId: raw.active_reservation?.id || null,
    reservationName,
    reservationGuests,
    time: elapsedLabel(raw.active_session?.started_at),
    section: raw.section || 'Salao',
    shape: raw.shape || 'rectangle',
    hasQR: Boolean(raw.qr_code),
    mergedIntoId: raw.merged_into_id || null,
    mergedIntoLabel: raw.merged_into_number ? String(raw.merged_into_number) : null,
    effectiveSeats: toNumber(raw.effective_seats, toNumber(raw.seats, 1)),
    mergedChildren: (raw.merged_children ?? []).map((child) => ({
      id: child.id,
      label: String(child.table_number ?? child.id.slice(0, 4)),
      seats: toNumber(child.seats, 1),
    })),
    headcount: toNumber(raw.active_session?.headcount, sessionGuests),
    canRearrange: raw.can_rearrange === true,
    origin: (['qr', 'reservation', 'queue', 'staff'] as const).find((o) => o === raw.active_session?.origin) ?? null,
    originLabel: raw.active_session
      ? originChipLabel(
        (['qr', 'reservation', 'queue', 'staff'] as const).find((o) => o === raw.active_session?.origin) ?? null,
        raw.active_session.origin_name?.trim() || null,
      )
      : null,
    idleMinutes: idleMinutesSince(raw.active_session?.idle_since),
  };
}

// Pedidos avisam por kds_signals, que todo perfil lê: orders tem valores, e a cozinha não enxerga essa tabela.
export function useRealtimeRefresh(table: string, restaurantId: string | null, refresh: () => void) {
  useRegisterRemoteRefresh(refresh);
  const refreshRef = useRef(refresh);
  useEffect(() => { refreshRef.current = refresh; }, [refresh]);

  useEffect(() => {
    if (!restaurantId) return;
    const supabase = getSupabaseClient();
    // React Native fast refresh / remounts can leave a subscribed channel with
    // the same topic briefly alive. Supabase forbids adding postgres_changes
    // callbacks to an already subscribed topic, so each effect owns a unique one.
    const channelName = `rt_${table}_${restaurantId}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes' as any, {
        event: '*',
        schema: 'public',
        table,
        filter: `restaurant_id=eq.${restaurantId}`,
      }, () => { void refreshRef.current(); })
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, [table, restaurantId]);
}

export function useRestaurantOrders(options?: { includeDelivered?: boolean }): AsyncState<TabOrder[]> {
  const [data, setData] = useState<TabOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();
  const statuses = options?.includeDelivered
    ? 'pending,confirmed,preparing,open_for_additions,ready,delivered'
    : 'pending,confirmed,preparing,open_for_additions,ready';

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await ApiService.getRestaurantOrders({
        status: statuses,
      });
      setData((Array.isArray(raw) ? raw : []).map(mapOrderToTabOrder));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar pedidos'));
    } finally {
      setLoading(false);
    }
  }, [statuses]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('kds_signals', restaurantId, refresh);

  return { data, loading, error, refresh };
}

/** `stationKind` restringe a fila à estação da tela: a cozinha não vê nem avança o item do bar (OP-01). */
export function useKdsOrders(stationKind?: 'kitchen' | 'bar'): AsyncState<KdsOrder[]> {
  const [data, setData] = useState<KdsOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await ApiService.getKitchenOrders({ stationKind });
      setData(mapKdsRowsToOrders(Array.isArray(raw) ? raw : []));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar KDS'));
    } finally {
      setLoading(false);
    }
  }, [stationKind]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  // order_items don't carry restaurant_id directly; subscribe to orders channel
  // and re-fetch when any order changes (covers item status updates too)
  useRealtimeRefresh('kds_signals', restaurantId, refresh);

  return { data, loading, error, refresh };
}

export function useRestaurantTables(): AsyncState<V2Table[]> {
  const [data, setData] = useState<V2Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      if (!restaurantId) {
        setData([]);
        return;
      }
      const raw = await supabaseApiAdapter.getRestaurantTables(restaurantId);
      setData((Array.isArray(raw) ? raw : []).map(mapTable));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar mesas'));
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('tables', restaurantId, refresh);
  useRealtimeRefresh('table_sessions', restaurantId, refresh);
  useRealtimeRefresh('kds_signals', restaurantId, refresh);

  return { data, loading, error, refresh };
}

const EMPTY_CUSTOMER_ASSISTANCE_HUB: CustomerAssistanceHub = {
  generated_at: '',
  onboarding: [],
  allergens: [],
  feedback: [],
  feedback_stats: {
    positive: 0,
    neutral: 0,
    negative: 0,
    collected: 0,
    pending: 0,
  },
  special_requests: [],
};

export function useCustomerAssistanceHub(): AsyncState<CustomerAssistanceHub> {
  const [data, setData] = useState<CustomerAssistanceHub>(EMPTY_CUSTOMER_ASSISTANCE_HUB);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      if (!restaurantId) {
        setData(EMPTY_CUSTOMER_ASSISTANCE_HUB);
        return;
      }
      const result = await supabaseApiAdapter.getCustomerAssistanceHub(restaurantId);
      setData({
        ...EMPTY_CUSTOMER_ASSISTANCE_HUB,
        ...result,
        onboarding: Array.isArray(result?.onboarding) ? result.onboarding : [],
        allergens: Array.isArray(result?.allergens) ? result.allergens : [],
        feedback: Array.isArray(result?.feedback) ? result.feedback : [],
        special_requests: Array.isArray(result?.special_requests) ? result.special_requests : [],
        feedback_stats: {
          ...EMPTY_CUSTOMER_ASSISTANCE_HUB.feedback_stats,
          ...(result?.feedback_stats || {}),
        },
      });
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar assistência ao cliente'));
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('customer_feedback', restaurantId, refresh);
  useRealtimeRefresh('restaurant_special_requests', restaurantId, refresh);
  useRealtimeRefresh('tables', restaurantId, refresh);
  useRealtimeRefresh('table_sessions', restaurantId, refresh);

  return { data, loading, error, refresh };
}

export type WaitlistEntry = {
  id: string;
  customerName: string;
  partySize: number;
  /** Setor pedido ao entrar na fila ('qualquer' = sem preferência). */
  preference: string;
  status: string;
  position: number | null;
  estimatedWaitMinutes: number | null;
  calledAt: string | null;
};

function mapWaitlistEntry(raw: any): WaitlistEntry {
  return {
    id: raw.id,
    customerName: raw.customer_name || raw.customer?.full_name || 'Cliente',
    partySize: toNumber(raw.party_size, 1),
    preference: typeof raw.preference === 'string' ? raw.preference : 'qualquer',
    status: raw.status || 'waiting',
    position: raw.position ?? null,
    estimatedWaitMinutes: raw.estimated_wait_minutes ?? null,
    calledAt: raw.called_at ?? null,
  };
}

export function useWaitlist(): AsyncState<WaitlistEntry[]> {
  const [data, setData] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getWaitlist(restaurantId ?? undefined);
      setData((Array.isArray(raw) ? raw : []).map(mapWaitlistEntry));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar fila de espera'));
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('waitlist_entries', restaurantId, refresh);

  return { data, loading, error, refresh };
}

export type TableBill = {
  orderId: string;
  /** Comanda aberta é cobrada pelo saldo da sessão, não pelo pedido. */
  tableSessionId: string | null;
  tableNumber: string;
  totalAmount: number;
  paymentMethod: string | null;
  isPaid: boolean;
  status: string;
};

function mapTableBill(raw: any): TableBill {
  return {
    orderId: raw.order_id,
    tableSessionId: raw.table_session_id ?? null,
    tableNumber: String(raw.table_number ?? '?'),
    totalAmount: toNumber(raw.total_amount, 0),
    paymentMethod: raw.payment_method ?? null,
    isPaid: Boolean(raw.is_paid),
    status: raw.status || 'pending',
  };
}

export function useTableBills(): AsyncState<TableBill[]> {
  const [data, setData] = useState<TableBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getTableBills();
      setData((Array.isArray(raw) ? raw : []).map(mapTableBill));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar pagamentos'));
    } finally {
      setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('kds_signals', restaurantId, refresh);

  return { data, loading, error, refresh };
}

export function useDashboardSnapshot(): AsyncState<DashboardSnapshot | null> {
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await ApiService.getDashboardSnapshot();
      setData({
        restaurant_id: raw?.restaurant_id,
        generated_at: raw?.generated_at,
        orders_today: toNumber(raw?.orders_today),
        paid_orders_today: toNumber(raw?.paid_orders_today),
        active_orders: toNumber(raw?.active_orders),
        revenue_today: toNumber(raw?.revenue_today),
        tables: {
          total: toNumber(raw?.tables?.total),
          occupied: toNumber(raw?.tables?.occupied),
          available: toNumber(raw?.tables?.available),
          reserved: toNumber(raw?.tables?.reserved),
          cleaning: toNumber(raw?.tables?.cleaning),
        },
        open_calls: toNumber(raw?.open_calls),
        kds_queue: toNumber(raw?.kds_queue),
      });
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useRegisterRemoteRefresh(refresh);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
    void refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}

export type StaffMember = {
  id: string;
  userId: string;
  fullName: string;
  email?: string;
  avatarUrl?: string;
  role: string;
  isActive: boolean;
  shift: {
    id: string;
    startTime: string;
    endTime: string;
    status: string;
  } | null;
  salesValue: number;
  tipsValue: number;
  operationalStatus: 'inactive' | 'on_shift' | 'scheduled' | 'active';
};

function mapStaffMember(raw: {
  id?: string;
  role_id?: string;
  user_id: string;
  full_name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  role: string;
  is_active: boolean;
  shift?: { id: string; start_time: string; end_time: string; status: string } | null;
  sales_value?: number | string | null;
  tips_value?: number | string | null;
  operational_status?: StaffMember['operationalStatus'];
}): StaffMember {
  return {
    id: raw.id || raw.role_id || raw.user_id,
    userId: raw.user_id,
    fullName: raw.full_name || raw.email || 'Sem nome',
    email: raw.email ?? undefined,
    avatarUrl: raw.avatar_url ?? undefined,
    role: raw.role,
    isActive: Boolean(raw.is_active),
    shift: raw.shift ? {
      id: raw.shift.id,
      startTime: raw.shift.start_time,
      endTime: raw.shift.end_time,
      status: raw.shift.status,
    } : null,
    salesValue: toNumber(raw.sales_value),
    tipsValue: toNumber(raw.tips_value),
    operationalStatus: raw.operational_status || (raw.is_active ? 'active' : 'inactive'),
  };
}

export function useStaff(): AsyncState<StaffMember[]> {
  const [data, setData] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getStaff();
      setData((Array.isArray(raw) ? raw : []).map(mapStaffMember));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar equipe'));
    } finally {
      setLoading(false);
    }
  }, []);

  useRegisterRemoteRefresh(refresh);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);

  return { data, loading, error, refresh };
}

export function useApprovals(): AsyncState<RestaurantApproval[]> {
  const [data, setData] = useState<RestaurantApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getApprovals(restaurantId ?? undefined, 'pending');
      setData(raw.map((approval) => ({ ...approval, amount: toNumber(approval.amount) })));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar aprovações'));
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useRegisterRemoteRefresh(refresh);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('approvals', restaurantId, refresh);

  return { data, loading, error, refresh };
}

export type CashRegisterSession = {
  sessionId: string | null;
  isOpen: boolean;
  openingBalance: number;
  cashSales: number;
  cardSales: number;
  pixSales: number;
  /** Null enquanto o caixa está aberto para quem não é Dono: o fechamento é cego. */
  expectedBalance: number | null;
  /** O dinheiro na gaveta passou do limite configurado. */
  suggestSangria: boolean;
};

function mapCashRegister(raw: any): CashRegisterSession {
  const session = raw?.session ?? raw;
  const movements = Array.isArray(session?.movements) ? session.movements : [];
  const inflows = movements.reduce((total: number, movement: any) => {
    return /^(sale|reforco|reinforcement)$/i.test(String(movement?.type || ''))
      ? total + toNumber(movement?.amount)
      : total;
  }, 0);
  return {
    sessionId: session?.session_id ?? session?.id ?? null,
    isOpen: Boolean(session?.is_open ?? session?.status === 'open'),
    openingBalance: toNumber(session?.opening_balance),
    cashSales: toNumber(session?.cash_sales, inflows),
    cardSales: toNumber(session?.card_sales),
    pixSales: toNumber(session?.pix_sales),
    expectedBalance: session?.expected_balance == null ? null : toNumber(session.expected_balance),
    suggestSangria: session?.suggest_sangria === true,
  };
}

export function useCashRegister(): AsyncState<CashRegisterSession | null> {
  const [data, setData] = useState<CashRegisterSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getCashRegister();
      setData(raw?.session ? mapCashRegister(raw) : null);
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar caixa'));
    } finally {
      setLoading(false);
    }
  }, []);

  useRegisterRemoteRefresh(refresh);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);

  return { data, loading, error, refresh };
}

export type CashMovement = {
  id: string;
  label: string;
  amount: number;
  isCredit: boolean;
  time: string;
};

function mapCashMovement(raw: any, index: number): CashMovement {
  const type: string = raw?.type || raw?.movement_type || '';
  const amount = toNumber(raw?.amount);
  // Withdrawals ("sangria") are the one movement type that reduces the
  // drawer; everything else (sales, reinforcements) increases it.
  const isCredit = !/sangria|withdraw/i.test(type) && amount >= 0;
  const label =
    raw?.description ||
    { sangria: 'Sangria', withdrawal: 'Sangria', reinforcement: 'Reforço', reforco: 'Reforço' }[type] ||
    (raw?.is_cash === false ? 'Venda' : type || 'Movimentação');
  return {
    id: raw?.id || `${index}`,
    label,
    amount: Math.abs(amount),
    isCredit,
    time: clockLabel(raw?.created_at),
  };
}

export function useCashMovements(): AsyncState<CashMovement[]> {
  const [data, setData] = useState<CashMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getCashRegister();
      // VM-06: o dinheiro lançado sem caixa aberto aparece também, rotulado "Lançado antes da abertura".
      const movements = [raw?.session?.movements, raw?.before_opening].flatMap((list) => (Array.isArray(list) ? list : []));
      setData(movements.map(mapCashMovement));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar movimentações'));
    } finally {
      setLoading(false);
    }
  }, []);

  useRegisterRemoteRefresh(refresh);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);

  return { data, loading, error, refresh };
}

export type Reservation = {
  id: string;
  customerName: string;
  time: string;
  clock: string;
  partySize: number;
  status: string;
  tableNumber: string | number | null;
  customerPhone: string | null;
  specialRequests?: string;
};

type RawReservation = {
  id: string;
  customer_name?: string | null;
  customer?: { full_name?: string | null; email?: string | null; phone?: string | null } | null;
  reservation_time: string;
  party_size: number;
  status: string;
  table_number?: string | number | null;
  table?: { table_number?: string | number | null } | null;
  special_requests?: string | null;
};

function mapReservation(raw: RawReservation): Reservation {
  return {
    id: raw.id,
    customerName:
      raw.customer_name?.trim()
      || raw.customer?.full_name?.trim()
      || raw.customer?.email?.trim()
      || 'Cliente',
    time: raw.reservation_time,
    clock: clockLabel(raw.reservation_time),
    partySize: toNumber(raw.party_size, 1),
    status: raw.status,
    tableNumber: raw.table_number ?? raw.table?.table_number ?? null,
    customerPhone: raw.customer?.phone?.trim() || null,
    specialRequests: raw.special_requests ?? undefined,
  };
}

export function useReservations(dateISO?: string): AsyncState<Reservation[]> {
  const [data, setData] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();
  const date = dateISO || saoPauloDateKey();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      let raw: RawReservation[] = [];
      if (restaurantId) {
        try {
          raw = await supabaseApiAdapter.getRestaurantReservations(restaurantId, date);
        } catch {
          raw = await supabaseApiAdapter.getReservations({ date });
        }
      } else {
        raw = await supabaseApiAdapter.getReservations({ date });
      }
      setData((Array.isArray(raw) ? raw : []).map(mapReservation));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar reservas'));
    } finally {
      setLoading(false);
    }
  }, [date, restaurantId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('reservations', restaurantId, refresh);

  return { data, loading, error, refresh };
}

export type StockItem = {
  id: string;
  name: string;
  category: string;
  unit: string;
  currentLevel: number;
  minLevel: number;
  isLow: boolean;
};

function mapStockItem(raw: {
  id: string;
  name: string;
  category?: string | null;
  unit?: string | null;
  current_level?: number | string | null;
  min_level?: number | string | null;
}): StockItem {
  const currentLevel = toNumber(raw.current_level);
  const minLevel = toNumber(raw.min_level);
  return {
    id: raw.id,
    name: raw.name,
    category: raw.category || 'Geral',
    unit: raw.unit || 'un',
    currentLevel,
    minLevel,
    isLow: minLevel > 0 && currentLevel <= minLevel,
  };
}

export function useStock(): AsyncState<StockItem[]> {
  const [data, setData] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getStock();
      setData((Array.isArray(raw) ? raw : []).map(mapStockItem));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar estoque'));
    } finally {
      setLoading(false);
    }
  }, []);

  useRegisterRemoteRefresh(refresh);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);

  return { data, loading, error, refresh };
}

export function useMenuItems(): AsyncState<MenuItemSummary[]> {
  const [data, setData] = useState<MenuItemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getMenu(undefined, true);
      setData(flattenMenuRows(raw));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar cardápio'));
    } finally {
      setLoading(false);
    }
  }, []);

  useRegisterRemoteRefresh(refresh);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);

  return { data, loading, error, refresh };
}

export type ServiceCall = {
  id: string;
  tableNumber: string | number | null;
  callType: string;
  status: string;
  createdAt?: string;
};

function mapServiceCall(raw: {
  id: string;
  table_number?: string | number | null;
  call_type: string;
  status: string;
  created_at?: string;
}): ServiceCall {
  return {
    id: raw.id,
    tableNumber: raw.table_number ?? null,
    callType: raw.call_type,
    status: raw.status,
    createdAt: raw.created_at,
  };
}

export function useServiceCalls(): AsyncState<ServiceCall[]> {
  const [data, setData] = useState<ServiceCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { restaurantId } = useRestaurantRole();

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const raw = await supabaseApiAdapter.getServiceCalls(undefined, ACTIVE_CALL_STATUSES);
      setData((Array.isArray(raw) ? raw : []).map(mapServiceCall));
    } catch (err) {
      setError(userErrorMessage(err, 'Erro ao carregar chamados'));
    } finally {
      setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: the async loader sets state after its request resolves, not synchronously
  useEffect(() => { void refresh(); }, [refresh]);
  useRealtimeRefresh('service_calls', restaurantId, refresh);

  return { data, loading, error, refresh };
}

export function useFilteredOrders(orders: TabOrder[], activeTab: 'all' | OrderStatus) {
  return useMemo(() => {
    if (activeTab === 'all') return orders;
    return orders.filter((order) => order.status === activeTab);
  }, [orders, activeTab]);
}
