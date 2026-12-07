import { getActiveRestaurantId } from './active-restaurant';
import * as Crypto from 'expo-crypto';
import { getSupabaseClient } from './supabase';
import { getOptionalSupabaseSessionUser } from './supabase-auth';
import type { ServiceType } from '../config/service-types';
import type { Json } from '../types/database.generated';

export type CouponRow = {
  id: string; code: string; title: string; status: 'active' | 'scheduled' | 'paused' | 'sold_out' | 'ended'; discountKind: 'percent' | 'fixed' | 'free_item'; discountBps: number | null; discountCents: number | null;
  freeItemId: string | null; minOrderCents: number | null; services: string[] | null; scope: 'bill' | 'categories' | 'items'; scopeIds: string[] | null; dow: number[] | null; hoursFrom: string | null; hoursUntil: string | null;
  audience: string; inactiveDays: number | null; maxUses: number | null; maxUsesPerUser: number | null; validFrom: string; validUntil: string;
  isAuto: boolean; isVisible: boolean; locked: boolean;
  // Relatório: só vem para Dono e Gerente.
  uses?: number; discountGivenCents?: number; revenueCents?: number; avgTicketCents?: number; newCustomers?: number;
};

export type BillingCycle = 'monthly' | 'annual';
export type PlanSummary = {
  needsChoice: boolean; trialDays?: number; canceledAt?: string | null; dataAccessUntil?: string | null; planCode?: string; planName?: string; isContract?: boolean; cycle?: BillingCycle; status?: string; priceCents?: number | null;
  trialEndsAt?: string | null; periodEnd?: string; nextPlanCode?: string | null; nextCycle?: BillingCycle | null; cancelAt?: string | null;
  usage?: { orders: number; allowance: number | null; projectedOrders: number; projectedOverageCents: number; overageCents: number };
  promo?: { code: string; endsAt: string | null; lifetime?: boolean; startsWithFirstInvoice: boolean; priceAfterCents: number } | null;
  category?: string | null; billingHidden?: boolean; ordersSuspended?: boolean; locked?: string[];
};
export type PlanOption = {
  code: string; name: string; isContract: boolean; monthlyCents: number | null; annualCents: number | null; annualSavingsCents: number | null;
  orderAllowance: number | null; overageCents: number | null; features: string[]; suggested: boolean;
};
export type PlanInvoice = {
  id: string; kind: string; status: string; totalCents: number; dueAt: string; paidAt: string | null; periodStart: string; periodEnd: string;
  checkoutUrl: string | null; nfseStatus: string; nfseUrl: string | null; lines: { kind: string; description: string; amountCents: number }[];
};
export type CreditsView = {
  indexBps: number; tierCode: string | null; paidCents: number; revenueCents: number; minVolumeCents: number | null;
  marks: { code: string; name: string; minIndexBps: number; creditBps: number }[]; forecastCents: number;
  nextTier: { name: string; missingCents: number } | null; balanceCents: number; toRelease: { amountCents: number; availableFrom: string }[];
  expiringSoonCents: number; statement: { kind: string; amountCents: number; at: string; invoiceId: string | null; month: string | null }[];
};

export type PaymentStatement = {
  compensationCents?: number;
  paidCents: number; feeCents: number; refundedCents: number; netCents: number;
  payments: {
    paymentId: string; paidAt: string; method: string; external: boolean; paidCents: number; feeCents: number; netCents: number;
    refundedCents: number; status: string; feeDestination: 'returned' | 'kept' | null;
  }[];
};

export type TipMode = 'equal' | 'points' | 'hours';
export type CashSettings = { openingFloatCents: number; sangriaSuggestCents: number | null; breakLimitCents: number; dayTurnover: string };
export type DayStatus = {
  dayId: string; businessDate: string; startedAt: string; openSessions: number; cashOpen: boolean;
  unclosedDays: { dayId: string; businessDate: string }[];
  pendingBreaks: { sessionId: string; differenceCents: number; closedAt: string }[];
};
export type TipRules = {
  mode: TipMode; retentionBps: number; rolePoints: Record<string, number>; capBps: number; taxRegime: 'simples_nacional' | 'outros' | null;
  pending: { mode: TipMode; retentionBps: number; rolePoints: Record<string, number>; effectiveDay: string } | null;
};
export type MyTip = { businessDate: string; role: string | null; amountCents: number; mode: TipMode };
export type RefundablePayment = {
  paymentId: string; method: string; provider: string; amountCents: number; availableCents: number; createdAt: string;
  tableSessionId: string | null; orderId: string | null; tableNumber: string | null; pendingApproval: boolean;
};

/** Valor em `cents` só chega para o Dono: para o Gerente o acerto é cego. */
export type TeamCashInHand = { userId: string; name: string; cents: number | null };
export type CounterOrder = { orderId: string; orderNumber: string | null; counterCode?: string | null; callName: string | null; totalCents: number; createdAt: string; items: string[] };
export type ManagerSummary = {
  plan: { name: string | null; status: string | null };
  /** Líquido por forma de pagamento no dia aberto. Dinheiro vem nulo com o caixa aberto (fechamento cego). */
  cash: { method: string; external: boolean; netCents: number | null }[];
  tips: {
    poolTodayCents: number;
    last: { businessDate: string; mode: TipMode; poolCents: number; retainedCents: number; distributedCents: number;
      lines: { name: string; role: string | null; amountCents: number }[] } | null;
  };
};

export type SessionBill = {
  balanceCents: number;
  chargeBaseCents: number;
  feeCents: number;
  totalWithFeeCents: number;
  feeBps: number;
  totalWithoutFeeCents: number;
  /** Desconto do cupom no valor mostrado. Inclui o automático. */
  couponDiscountCents: number;
  couponRefusal: string | null;
  feeOrTipMode: 'service_fee' | 'tip';
  adjusted: boolean;
  acceptedVouchers: string[];
  tapActive: boolean;
  /** Quem já pagou nesta mesa. */
  // Maître vê quem pagou, sem o valor.
  payers: { name: string; baseCents: number | null; method: string | null }[];
};

export type ChargePolicyRow = {
  serviceModel: string;
  feeOrTipMode: string;
  serviceFeeBps: number;
  tipPresetsBps: number[];
  tipDefaultBps: number | null;
  splitModes: string[];
  prepaid: boolean;
};

export type SupabaseOrderItemInput = {
  menu_item_id: string;
  quantity: number;
  special_instructions?: string;
};

export type SupabaseOrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'completed' | 'cancelled';
export type SupabaseReservationStatus = 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';

export interface TableQRCode {
  id: string | null;
  table_id: string;
  table_number: string;
  section: string | null;
  qr_code_data: string | null;
  is_active: boolean;
  expires_at: string | null;
  created_at: string | null;
}

/** O que o app vê do cadastro fiscal: o token da Focus fica no Vault e só existe aqui como `hasToken`. */
export interface FiscalConfigView {
  cnpj: string;
  ie: string | null;
  razaoSocial: string;
  nomeFantasia: string | null;
  stateCode: string;
  regimeTributario: string;
  taxDefaults: Record<string, string | undefined>;
  environment: 'homologation' | 'production';
  serviceFeeInDocument: boolean;
  isActive: boolean;
  hasToken: boolean;
}

export interface FiscalIssue {
  id: string;
  status: 'blocked' | 'rejected' | 'failed' | 'authorized';
  error_code?: string | null;
  error_message: string | null;
  /** 'failed': a venda foi estornada e a SEFAZ não cancelou a nota. */
  cancel_status?: string | null;
  cancel_error?: string | null;
  total_cents: number;
  created_at: string;
  table_sessions: { tables: { table_number: string | null } | null } | null;
  orders: { order_number: string | null } | null;
}

/** Turno da escala, como cada pessoa vê (resposta 45). */
export interface StaffShift {
  id: string; staff_id: string; staff_name: string | null; date: string; start_time: string; end_time: string;
  role: string | null; area: string | null; station_id: string | null; station_name: string | null; status: string;
}

/** Linha de venda do dia para o sistema fiscal do restaurante, no plano sem NFC-e (resposta 81). */
export interface FiscalSaleLine {
  documentId: string; at: string; table: string | null; orderNumber: string | null; description: string; quantity: number;
  grossCents: number; discountCents: number; feeCents: number; payments: { method: string; weightCents: number }[] | null;
}

/** Nota que continua valendo depois de um estorno parcial ou fora do prazo: o contador do restaurante trata (resposta 63). */
export interface FiscalRefundReview {
  id: string;
  total_cents: number;
  refund_review_at: string;
  refund_review_cents: number;
  refund_review_reason: string | null;
  number: string | null;
  table_sessions: { tables: { table_number: string | null } | null } | null;
  orders: { order_number: string | null } | null;
}

export interface SupabaseCreateOrderInput {
  restaurant_id: string;
  items: SupabaseOrderItemInput[];
  delivery_address?: { street: string; city: string; state: string; zip: string; complement?: string };
  order_type: 'dine_in' | 'pickup' | 'delivery';
  table_id?: string;
}

export interface SupabaseRestaurantOrdersParams {
  restaurant_id?: string;
  status?: string;
  date?: string;
  table_id?: string;
}

export interface SupabaseCreateReservationInput {
  restaurant_id: string;
  reservation_time: string;
  party_size: number;
  special_requests?: string;
}

export type AssistanceSentiment = 'positive' | 'neutral' | 'negative';
export type AssistanceServiceStage = 'main' | 'dessert' | 'finishing' | 'other';
export type AssistanceSpecialRequestStatus = 'pending' | 'acknowledged' | 'resolved' | 'dismissed';

export interface AssistanceOnboardingTable {
  table_id: string;
  table_number: string;
  section: string | null;
  seats: number;
  status: string;
  guest_name: string | null;
  guest_count: number;
  table_session_id: string | null;
  qr_code_data: string;
  qr_code_image: string | null;
}

export interface AssistanceAllergenGroup {
  key: string;
  name: string;
  item_count: number;
  items: string[];
  affected_customers: {
    table_id: string;
    table_number: string;
    customer_id: string;
    customer_name: string;
  }[];
}

export interface AssistanceFeedbackCandidate {
  table_session_id: string;
  table_id: string;
  table_number: string;
  customer_name: string;
  guest_count: number;
  service_stage: AssistanceServiceStage;
  feedback_id: string | null;
  sentiment: AssistanceSentiment | null;
  rating: number | null;
  note: string | null;
  collected_at: string | null;
  collected_by_name: string | null;
}

export interface AssistanceSpecialRequest {
  id: string;
  table_id: string | null;
  table_number: string | null;
  table_session_id: string | null;
  reservation_id: string | null;
  customer_id: string | null;
  customer_name: string | null;
  request_type: 'birthday' | 'accessibility' | 'vip' | 'dietary' | 'courtesy' | 'photo' | 'other';
  source: 'customer' | 'staff' | 'reservation' | 'system';
  title: string;
  description: string;
  action_label: string | null;
  priority: number;
  status: AssistanceSpecialRequestStatus;
  assigned_to: string | null;
  assigned_to_name: string | null;
  handled_by: string | null;
  handled_by_name: string | null;
  handled_note: string | null;
  due_at: string | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CustomerAssistanceHub {
  generated_at: string;
  onboarding: AssistanceOnboardingTable[];
  allergens: AssistanceAllergenGroup[];
  feedback: AssistanceFeedbackCandidate[];
  feedback_stats: {
    positive: number;
    neutral: number;
    negative: number;
    collected: number;
    pending: number;
  };
  special_requests: AssistanceSpecialRequest[];
}

export interface CreateAssistanceSpecialRequestInput {
  restaurantId: string;
  requestType: AssistanceSpecialRequest['request_type'];
  title: string;
  description: string;
  tableId?: string;
  tableSessionId?: string;
  reservationId?: string;
  customerId?: string;
  actionLabel?: string;
  priority?: number;
  dueAt?: string;
  metadata?: Record<string, unknown>;
}

export type RestaurantApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface StaffInvite {
  id: string;
  email: string | null;
  roles: string[];
  primaryRole: string;
  expiresAt: string;
}

export interface StaffInviteSent {
  id: string;
  code: string;
  link: string;
  email: string | null;
  emailed: boolean;
  expiresAt: string;
}

export interface ExpeditionOrder {
  orderId: string;
  label: string;
  createdAt: string;
  allergy: string | null;
  ready: boolean;
  heldCourses: string[];
  items: { id: string; name: string; quantity: number; status: string; course: string | null }[];
}

export interface StaffTask {
  id: string;
  kind: string;
  type: 'action' | 'notice';
  title: string;
  detail: string | null;
  priority: number;
  audienceRoles: string[];
  primaryRoles: string[];
  createdAt?: string | null;
}

export interface RestaurantApproval {
  id: string;
  restaurant_id: string;
  type: string;
  item_name: string;
  table_id: string | null;
  table_number: string | null;
  requester_id: string;
  requester_name: string;
  resolver_id: string | null;
  resolver_name: string | null;
  reason: string;
  resolution_note: string | null;
  amount: number;
  status: RestaurantApprovalStatus;
  order_id: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

/** ADR-007 / G2b — entrada acima da lotação aguardando a recepção. */
export type CapacityRequestStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';
export type CapacityApprovalReason = 'cadeira_extra' | 'crianca_colo' | 'walk_in_liberado' | 'troca_de_mesa' | 'juncao_mesas';
/** `join`: entrar numa mesa aberta lotada · `open`: abrir uma mesa (ADR-016). */
export type CapacityRequestKind = 'join' | 'open';

export interface TableMoveResult { tableSessionId: string; tableId: string; tableNumber: string; previousTableNumber: string }
export interface TableMergeResult { mainTableId: string; childTableIds: string[]; effectiveSeats: number }
export interface TableUnmergeResult { mainTableId: string; releasedTableIds: string[] }
export interface ReservationTableResult { reservationId: string; tableId: string; tableNumber: string; effectiveSeats: number }

export interface CapacityRequestUserCard {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CapacityRequest {
  id: string;
  restaurantId: string;
  /** Null nos pedidos de abertura de mesa (`requestKind: 'open'`). */
  tableSessionId: string | null;
  tableId: string;
  tableNumber: string;
  seats: number;
  occupiedSeats: number;
  occupiedSeatsAtRequest: number;
  capacityAtRequest: number;
  seatCount: number;
  requestKind: CapacityRequestKind;
  /** Por que a recepção precisa decidir: grupo acima dos lugares ou fila ativa. */
  reason: 'capacity' | 'queue_active' | null;
  status: CapacityRequestStatus;
  decisionReason: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  expiresAt: string;
  createdAt: string;
  requestedUser: CapacityRequestUserCard;
  invitedBy: CapacityRequestUserCard | null;
  /** Mesas do grupo da solicitação (a mesa principal e as unidas a ela; ADR-018). */
  tableGroup?: { id: string; tableNumber: string; seats: number }[];
  /** Pessoas que a sessão já acomoda; null nos pedidos de abertura. */
  headcount?: number | null;
  /** Server-computed from capacity_override_roles: the waiter sees but cannot decide. */
  canDecide: boolean;
}

export interface SupabaseReservationsParams {
  date?: string;
  status?: SupabaseReservationStatus | string;
}

export type QuickPanelTab = 'new' | 'preparing' | 'awaiting_pickup' | 'picked_up' | 'not_picked_up' | 'scheduled';

export type QuickPanelOrder = {
  id: string;
  shortRef: string;
  callName: string | null;
  consumptionMode: 'dine_here' | 'takeaway' | null;
  paymentStatus: string;
  fulfillmentStatus: string;
  totalCents: number;
  refundedCents: number;
  createdAt: string;
  paidAt: string | null;
  acceptedAt: string | null;
  pickupSlotStart: string | null;
  pickupExpiresAt: string | null;
  pickedUpAt: string | null;
  recallCount: number;
  /** C1-2: alergia de quem vai receber; a conferência exige confirmação. */
  allergyNote?: string | null;
  /** Cartão de selos completo do cliente, ainda sem o prêmio entregue. */
  stampRewardCardId?: string | null;
  acceptDeadline: string | null;
  tab: QuickPanelTab | null;
  items: { id: string; menu_item_id: string; name?: string; quantity: number; status: string }[];
};

export type QuickPanelSettings = {
  ordersPaused: boolean;
  acceptMode: 'auto' | 'manual';
  acceptTimeoutMin: number;
  pickupExpiryMin: number;
  noPickupPolicy: 'none' | 'store_credit';
  defaultPrepMin: number;
  closeOrdersBeforeMin: number;
  pixExpiryMin: number;
  distanceWarningKm: number;
  pickupCapacityPerSlot: number | null;
  pickupLocation: string | null;
};

export type QuickPanel = {
  restaurantId: string;
  orders: QuickPanelOrder[];
  settings: QuickPanelSettings;
  estimatedPrepMinutes: number;
};

/** Campos editáveis da política do Quick (o servidor valida as faixas). */
export type RoomPolicy = {
  reservationNoShowMin: number;
  queueCallToleranceMin: number;
  sessionIdleAlertMin: number;
  /** Fixo em 5 min (ADR-021); só leitura. */
  reservationCheckInLeadMin: number;
};

export type QuickPolicyPatch = Partial<{
  pickupExpiryMin: number;
  pickupCapacityPerSlot: number | null;
  noPickupPolicy: 'none' | 'store_credit';
  acceptMode: 'auto' | 'manual';
  acceptTimeoutMin: number;
  defaultPrepMin: number;
  closeOrdersBeforeMin: number;
  pixExpiryMin: number;
  distanceWarningKm: number;
  pickupLocation: string | null;
}>;

/** Rascunho do editor de personalização. `id` ausente = grupo/opção nova; com `id`, o servidor atualiza no lugar. */
export interface ItemCustomizationDraft {
  groups: {
    id?: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    options: { id?: string; name: string; priceDeltaCents: number; isAvailable: boolean }[];
  }[];
  removable: string[];
  upsellItemIds: string[];
}

export interface SupabaseApiAdapter {
  // ── Conta de recebimento (Asaas) ───────────────────────────────────────────
  getPaymentAccount(restaurantId: string): Promise<any>;
  startPaymentAccount(restaurantId: string, account: Record<string, unknown>): Promise<any>;
  // ── Orders ──────────────────────────────────────────────────────────────────
  createOrder(data: SupabaseCreateOrderInput): Promise<any>;
  getMyOrders(): Promise<any>;
  getOrder(id: string): Promise<any>;
  getRestaurantOrders(params?: SupabaseRestaurantOrdersParams): Promise<any>;
  updateOrderStatus(orderId: string, status: SupabaseOrderStatus | string, estimated_time?: number, reason?: string): Promise<any>;
  cancelOrder(id: string, reason?: string): Promise<any>;
  // ── Tables ───────────────────────────────────────────────────────────────────
  getRestaurantTables(restaurantId?: string): Promise<any>;
  getRestaurantTable(tableId: string): Promise<any>;
  createRestaurantTable(restaurantId: string, data: Record<string, unknown>): Promise<any>;
  updateRestaurantTable(tableId: string, data: Record<string, unknown>): Promise<any>;
  deleteRestaurantTable(tableId: string): Promise<any>;
  updateTableStatus(tableId: string, status: string, notes?: string): Promise<any>;
  updateTableNotes(tableId: string, notes: string): Promise<any>;
  getMyTables(restaurantId?: string): Promise<any>;
  openTableSession(tableId: string, guestName?: string, guestCount?: number): Promise<any>;
  checkInReservation(reservationId: string, tableId: string, guestName?: string, guestCount?: number): Promise<any>;
  /** Encerramento manual da comanda (ADR-021): o motivo é obrigatório e fica no audit_log. */
  closeTableSession(sessionId: string, reason: string): Promise<any>;
  // ── KDS ──────────────────────────────────────────────────────────────────────
  getKdsQueue(restaurantId?: string, stationId?: string, stationKind?: 'kitchen' | 'bar'): Promise<any>;
  getBarQueue(restaurantId?: string): Promise<any>;
  updateOrderItemStatus(itemId: string, status: string, reason?: string): Promise<any>;
  /** Reprovar com `itemIds` devolve só esses itens à estação (ADR-013, critério Q1 #9). */
  completeQuickQualityCheck(orderId: string, passed: boolean, checklist: Record<string, boolean>, reason?: string, itemIds?: string[]): Promise<any>;
  confirmQuickPickup(orderId: string, pickupCode: string): Promise<any>;
  /** Retirada por código digitado: o servidor acha o pedido pronto do dia com esse código. */
  confirmQuickPickupByCode(restaurantId: string, pickupCode: string): Promise<any>;
  redeemStampReward(cardId: string): Promise<any>;
  /** Painel Quick: pedidos por aba + configurações (roda as expirações antes de ler). */
  getQuickPanel(restaurantId: string): Promise<QuickPanel>;
  acceptQuickOrder(orderId: string): Promise<any>;
  /** Cancelar ou recusar: motivo obrigatório, estorno integral e audit_log no servidor. */
  cancelQuickOrder(orderId: string, reason: string): Promise<any>;
  refundQuickItem(orderItemId: string, reason: string): Promise<any>;
  recallQuickPickup(orderId: string): Promise<any>;
  setQuickOrdersPaused(restaurantId: string, paused: boolean): Promise<any>;
  updateQuickServicePolicy(restaurantId: string, patch: QuickPolicyPatch): Promise<any>;
  /** Política do salão (ADR-021): tolerâncias de reserva e fila e alerta de comanda parada. */
  getRoomPolicy(restaurantId: string): Promise<RoomPolicy>;
  updateRoomPolicy(restaurantId: string, patch: Partial<Omit<RoomPolicy, 'reservationCheckInLeadMin'>>): Promise<RoomPolicy>;
  /** Cadastro fiscal (ADR-030): só dono e gerente, e a resposta nunca traz o token. */
  getFiscalConfig(restaurantId: string): Promise<{ config: FiscalConfigView | null; openIssues: number }>;
  /** Token em branco mantém o que está no Vault. */
  saveFiscalConfig(restaurantId: string, config: Record<string, unknown>, focusToken: string): Promise<FiscalConfigView>;
  /** Notas que esperam a gerência: bloqueadas, rejeitadas ou com tentativas esgotadas. */
  getFiscalIssues(restaurantId: string): Promise<FiscalIssue[]>;
  getFiscalRefundReviews(restaurantId: string): Promise<FiscalRefundReview[]>;
  exportFiscalSales(restaurantId: string, day: string): Promise<FiscalSaleLine[]>;
  tipNeedsConfirm(amountCents: number, tipCents: number): Promise<boolean>;
  /** Motivo obrigatório e audit_log no servidor. */
  retryFiscalDocument(documentId: string, reason: string): Promise<any>;
  fireCourse(orderId: string, course: string): Promise<any>;
  /** P2-4: trilha de auditoria dos últimos dias (Dono e Gerente). */
  listAuditLogs(restaurantId: string, days?: number): Promise<{ id: string; action: string; entityType: string | null; reason: string | null; at: string; who: string }[]>;
  /** S1-4: o garçom lança o pedido da mesa; preço e titular vêm do servidor. */
  placeTableOrder(tableId: string, items: { menu_item_id: string; quantity: number }[], idempotencyKey: string): Promise<any>;
  /** N3-5 / O7-3: pedidos prontos para sair e cursos segurados para disparar. */
  getExpedition(restaurantId: string): Promise<ExpeditionOrder[]>;
  /** Libera o pedido inteiro; com alergia, quem libera confirma que conferiu (C1-2). */
  releaseOrder(orderId: string, allergyConfirmed?: boolean): Promise<any>;
  getCookStations(restaurantId?: string): Promise<any>;
  createCookStation(restaurantId: string, data: Record<string, unknown>): Promise<any>;
  updateCookStation(stationId: string, data: Record<string, unknown>): Promise<any>;
  deleteCookStation(stationId: string): Promise<any>;
  getKdsConfig(restaurantId?: string): Promise<any>;
  updateKdsConfig(restaurantId: string, config: Record<string, unknown>): Promise<any>;
  // ── Dashboard ────────────────────────────────────────────────────────────────
  getDashboardSnapshot(restaurantId?: string): Promise<any>;
  // ── Reservations ─────────────────────────────────────────────────────────────
  createReservation(data: SupabaseCreateReservationInput): Promise<any>;
  getMyReservations(): Promise<any>;
  getReservations(params?: SupabaseReservationsParams): Promise<any>;
  getReservation(id: string): Promise<any>;
  updateReservationStatus(id: string, status: SupabaseReservationStatus | string, extra?: Record<string, unknown>): Promise<any>;
  updateReservation(id: string, patch: Record<string, unknown>): Promise<any>;
  getRestaurantReservations(restaurantId: string, date?: string, status?: string[]): Promise<any>;
  updateRestaurantReservationStatus(reservationId: string, status: string, tableId?: string, notes?: string): Promise<any>;
  getWaitlist(restaurantId?: string): Promise<any>;
  updateWaitlistEntry(entryId: string, action: 'call' | 'seat' | 'no_show'): Promise<any>;
  getTableBills(restaurantId?: string): Promise<any>;
  getMyRestaurants(): Promise<any>;
  // ── Service Calls ─────────────────────────────────────────────────────────────
  getServiceCalls(restaurantId?: string, status?: string[]): Promise<any>;
  acknowledgeServiceCall(callId: string): Promise<any>;
  resolveServiceCall(callId: string): Promise<any>;
  getCapacityRequests(restaurantId: string, status?: CapacityRequestStatus | null): Promise<CapacityRequest[]>;
  resolveCapacityRequest(
    requestId: string,
    decision:
      | { approve: true; reason: 'cadeira_extra' | 'crianca_colo' | 'walk_in_liberado'; note?: string }
      | { approve: true; reason: 'troca_de_mesa'; targetTableId: string; note?: string }
      | { approve: true; reason: 'juncao_mesas'; tableIds: string[]; note?: string }
      | { approve: false; note?: string },
  ): Promise<CapacityRequest>;
  // ── Troca e junção de mesas (ADR-018) ─────────────────────────────────────
  moveTableSession(sessionId: string, targetTableId: string, note?: string): Promise<TableMoveResult>;
  mergeTables(mainTableId: string, childTableIds: string[], note?: string): Promise<TableMergeResult>;
  unmergeTables(mainTableId: string, childTableIds?: string[] | null, note?: string): Promise<TableUnmergeResult>;
  assignReservationTable(reservationId: string, tableId: string, note?: string): Promise<ReservationTableResult>;
  createServiceCall(restaurantId: string, tableId?: string, callType?: string, message?: string): Promise<any>;
  getCallStats(restaurantId?: string): Promise<any>;
  // ── Customer Assistance ───────────────────────────────────────────────────
  getCustomerAssistanceHub(restaurantId?: string): Promise<CustomerAssistanceHub>;
  collectCustomerFeedback(
    tableSessionId: string,
    sentiment: AssistanceSentiment,
    rating?: number,
    note?: string,
    serviceStage?: AssistanceServiceStage,
  ): Promise<any>;
  createAssistanceSpecialRequest(input: CreateAssistanceSpecialRequestInput): Promise<any>;
  getMyAssistanceSpecialRequests(restaurantId?: string): Promise<any[]>;
  updateAssistanceSpecialRequestStatus(
    requestId: string,
    status: Exclude<AssistanceSpecialRequestStatus, 'pending'>,
    handledNote?: string,
    assignedTo?: string,
  ): Promise<any>;
  getApprovals(restaurantId?: string, status?: RestaurantApprovalStatus | null): Promise<RestaurantApproval[]>;
  resolveApproval(approvalId: string, status: Exclude<RestaurantApprovalStatus, 'pending'>, resolutionNote?: string): Promise<any>;
  requestApproval(input: {
    restaurantId: string;
    type: string;
    itemName: string;
    reason: string;
    amount?: number;
    tableId?: string;
    orderId?: string;
    orderItemId?: string;
  }): Promise<any>;
  // ── Cash Register ──────────────────────────────────────────────────────────────
  getCashRegister(restaurantId?: string): Promise<any>;
  getCashRegisterHistory(restaurantId?: string, limit?: number): Promise<any>;
  openCashRegister(restaurantId: string, openingBalance: number): Promise<any>;
  addCashMovement(sessionId: string, type: string, amount: number, description?: string, isCash?: boolean, orderId?: string): Promise<any>;
  closeCashRegister(sessionId: string, actualBalance: number, closingNotes?: string): Promise<any>;
  // ── Financial ──────────────────────────────────────────────────────────────────
  getFinancialSummary(restaurantId?: string, from?: string, to?: string): Promise<any>;
  getTransactions(restaurantId?: string, from?: string, to?: string, limit?: number): Promise<any>;
  getTipsSummary(restaurantId?: string, from?: string, to?: string): Promise<any>;
  getReports(restaurantId?: string, from?: string, to?: string): Promise<any>;
  getFinancialDashboard(restaurantId?: string, from?: string, to?: string): Promise<any>;
  getSatisfactionRecurrence(restaurantId?: string, from?: string, to?: string): Promise<any>;
  createBill(restaurantId: string, supplierName: string, amount: number, dueDate: string, category?: string): Promise<any>;
  updateBillStatus(billId: string, status: string): Promise<any>;
  deleteBill(billId: string): Promise<any>;
  getCustomers(restaurantId?: string, limit?: number): Promise<any>;
  getAttendantRatings(restaurantId: string): Promise<any>;
  getShifts(restaurantId?: string, from?: string, to?: string): Promise<any>;
  getMyShifts(restaurantId: string): Promise<StaffShift[]>;
  getDayTeamShifts(restaurantId: string, area: 'floor' | 'kitchen'): Promise<StaffShift[]>;
  createShift(restaurantId: string, staffId: string, date: string, startTime: string, endTime: string, role?: string, notes?: string, area?: string, stationId?: string): Promise<any>;
  getShiftOptions(restaurantId: string): Promise<{ areas: string[]; stations: { id: string; name: string }[] }>;
  updateShift(shiftId: string, patch: Record<string, unknown>): Promise<any>;
  deleteShift(shiftId: string): Promise<any>;
  getIntegrations(restaurantId: string): Promise<any>;
  setIntegrationConnection(restaurantId: string, provider: string, isConnected: boolean, externalStoreId?: string): Promise<any>;
  // ── Menu ───────────────────────────────────────────────────────────────────────
  getMenu(restaurantId?: string, includeUnavailable?: boolean): Promise<any>;
  createMenuItem(restaurantId: string, data: Record<string, unknown>): Promise<any>;
  updateMenuItem(itemId: string, data: Record<string, unknown>): Promise<any>;
  toggleMenuItem(itemId: string, isAvailable: boolean): Promise<any>;
  deleteMenuItem(itemId: string): Promise<any>;
  /** ADR-013 §2.9: grupos (com opções indisponíveis), ingredientes removíveis e upsell de um item. */
  getItemCustomization(itemId: string): Promise<ItemCustomizationDraft>;
  saveItemCustomization(itemId: string, draft: ItemCustomizationDraft): Promise<void>;
  uploadMenuItemImage(restaurantId: string, uri: string, contentType?: string): Promise<string>;
  deleteMenuCategory(categoryId: string): Promise<any>;
  createMenuCategory(restaurantId: string, name: string, description?: string, imageUrl?: string, sortOrder?: number): Promise<any>;
  updateMenuCategory(categoryId: string, data: Record<string, unknown>): Promise<any>;
  // ── Staff ──────────────────────────────────────────────────────────────────────
  getStaff(restaurantId?: string): Promise<any>;
  upsertStaffRole(restaurantId: string, userId: string, role: string): Promise<any>;
  getTasks(restaurantId: string): Promise<StaffTask[]>;
  sendStaffInvite(input: { restaurantId: string; email?: string; roles: string[]; primaryRole: string }): Promise<StaffInviteSent>;
  listStaffInvites(restaurantId: string): Promise<StaffInvite[]>;
  revokeStaffInvite(inviteId: string): Promise<any>;
  acceptStaffInvite(code: string): Promise<{ restaurantId: string; alreadyAccepted: boolean }>;
  claimMyStaffInvites(): Promise<number>;
  setReceptionist(restaurantId: string, userId: string, enabled: boolean): Promise<any>;
  setStaffRoles(restaurantId: string, userId: string, roles: string[], primaryRole: string): Promise<any>;
  deactivateStaff(roleId: string, reason?: string | null): Promise<any>;
  getMyDeactivation(): Promise<{ restaurantName: string; reason: string | null; at: string } | null>;
  reactivateStaff(roleId: string): Promise<any>;
  updateStaffRole(roleId: string, role: string): Promise<any>;
  removeStaffRole(roleId: string): Promise<any>;
  findUserByEmail(restaurantId: string, email: string): Promise<any>;
  createStaffUser(restaurantId: string, email: string, password: string, fullName: string, role: string): Promise<any>;
  // ── Notifications ──────────────────────────────────────────────────────────────
  getMyNotifications(unreadOnly?: boolean, limit?: number): Promise<any>;
  markNotificationRead(notificationId: string): Promise<any>;
  markAllNotificationsRead(): Promise<any>;
  getNotificationUnreadCount(): Promise<any>;
  // ── Stock ──────────────────────────────────────────────────────────────────────
  getStock(restaurantId?: string, includeInactive?: boolean): Promise<any>;
  getLowStockAlerts(restaurantId?: string): Promise<any>;
  updateStockLevel(itemId: string, quantityDelta: number, notes?: string): Promise<any>;
  createStockItem(restaurantId: string, data: Record<string, unknown>): Promise<any>;
  // ── Loyalty ────────────────────────────────────────────────────────────────────
  getLoyaltyConfig(restaurantId?: string): Promise<any>;
  saveLoyaltyConfig(restaurantId: string, config: Record<string, unknown>): Promise<any>;
  getLoyaltyStats(restaurantId?: string): Promise<any>;
  getServiceConfigs(restaurantId?: string): Promise<any>;
  upsertServiceConfigs(
    restaurantId: string,
    configs: {
      service_type: string;
      is_active: boolean;
      config_metadata?: Record<string, unknown>;
    }[],
    primaryServiceType: ServiceType,
  ): Promise<any>;
  getCasualDiningConfig(restaurantId: string): Promise<any>;
  updateCasualDiningConfig(
    restaurantId: string,
    amenities: string[],
    config: Record<string, unknown>,
  ): Promise<any>;
  getTableComanda(tableId: string): Promise<any>;
  getFineDiningAmenities(restaurantId: string): Promise<any>;
  updateFineDiningAmenities(restaurantId: string, amenities: string[]): Promise<any>;
  getQuickServiceConfig(restaurantId: string): Promise<any>;
  updateQuickServiceConfig(restaurantId: string, cuisineTags: string[], skipTheLineEnabled: boolean): Promise<any>;
  getActiveShiftCount(restaurantId?: string): Promise<any>;
  getTableQRCodes(restaurantId?: string): Promise<TableQRCode[]>;
  generateTableQR(tableId: string): Promise<any>;
  generateCounterQR(restaurantId: string, label?: string): Promise<{ id: string; restaurantId: string; label: string; qrData: string; createdAt: string }>;
  closePromotion(promotionId: string): Promise<any>;
  getReviews(restaurantId?: string, limit?: number): Promise<any>;
  respondReview(reviewId: string, response: string): Promise<any>;
  getMyLoyalty(restaurantId: string): Promise<any>;
  // ── Payment ────────────────────────────────────────────────────────────────────
  recordPayment(orderId: string, paymentMethod: string, amount: number, tipAmount?: number, notes?: string): Promise<any>;
  /** Saldo e valores prontos para cobrar uma comanda aberta. `baseCents` nulo é o saldo todo. */
  getSessionBill(tableSessionId: string, baseCents?: number | null, couponCode?: string | null): Promise<SessionBill>;
  /** Pagamento presencial: abate do mesmo saldo da comanda (ADR-032). */
  recordBillPayment(tableSessionId: string, input: { method: string; baseCents?: number | null; waiveFee?: boolean; tipCents?: number; reason?: string | null; idempotencyKey: string; voucherKind?: string | null; couponCode?: string | null; payerParticipantId?: string | null }): Promise<any>;
  getSessionPayerOptions(tableSessionId: string): Promise<{ participantId: string; name: string; hasAccount: boolean }[]>;
  /** Inicia a cobrança por aproximação. A resposta nunca significa pago: quem confirma é o fornecedor. */
  startTapCharge(tableSessionId: string, input: { baseCents?: number | null; waiveFee?: boolean; reason?: string | null; couponCode?: string | null; idempotencyKey: string }): Promise<{ paymentId: string; amountCents: number; sdkPayload: Record<string, unknown> }>;
  setAcceptedVouchers(restaurantId: string, kinds: string[]): Promise<any>;
  getPaymentOptions(restaurantId: string): Promise<{ tapActive: boolean; acceptedVouchers: string[] }>;
  getChargePolicies(restaurantId: string): Promise<ChargePolicyRow[]>;
  listCoupons(restaurantId: string): Promise<CouponRow[]>;
  saveCoupon(restaurantId: string, coupon: Record<string, unknown>): Promise<any>;
  setCouponActive(couponId: string, active: boolean): Promise<void>;
  endCoupon(couponId: string): Promise<void>;
  getMyAppShare(restaurantId: string): Promise<{ percent: number | null }>;
  sendCoupon(couponId: string): Promise<{ recipients: number }>;
  /** Módulos e plano (M4, M5, M6). Só o Dono; o Gerente vê índice e faixa. */
  getPlanSummary(restaurantId: string): Promise<PlanSummary>;
  listPlans(restaurantId: string): Promise<PlanOption[]>;
  choosePlan(restaurantId: string, planCode: string, cycle: BillingCycle): Promise<PlanSummary>;
  changePlan(restaurantId: string, planCode: string, cycle?: BillingCycle | null): Promise<PlanSummary>;
  cancelSubscription(restaurantId: string, reason: string): Promise<PlanSummary>;
  undoCancelSubscription(restaurantId: string): Promise<PlanSummary>;
  listInvoices(restaurantId: string): Promise<PlanInvoice[]>;
  getCredits(restaurantId: string): Promise<CreditsView>;
  getPlanLocks(restaurantId: string): Promise<string[]>;
  notePlanPrompt(restaurantId: string): Promise<void>;
  getCreditIndex(restaurantId: string): Promise<{ indexBps: number; tierName: string | null }>;
  applyPromoCode(restaurantId: string, code: string): Promise<PlanSummary>;
  setConvenienceAbsorbed(restaurantId: string, absorbed: boolean): Promise<any>;
  /** Extrato do Dono: valor pago, taxa e líquido. Tarifa e margem não saem do servidor. */
  getPaymentStatement(restaurantId: string): Promise<PaymentStatement>;
  /** Caixa, dia operacional, gorjeta e estorno (O8). Tudo em centavos. */
  getCashSettings(restaurantId: string): Promise<CashSettings>;
  updateCashSettings(restaurantId: string, input: { openingFloatCents: number; sangriaSuggestCents: number | null; dayTurnover: string; breakLimitCents?: number | null }): Promise<CashSettings>;
  getDayStatus(restaurantId: string): Promise<DayStatus>;
  closeOperationalDay(restaurantId: string, dayId?: string | null): Promise<any>;
  reviewCashBreak(sessionId: string, note: string): Promise<any>;
  getTipRules(restaurantId: string): Promise<TipRules>;
  updateTipRules(restaurantId: string, input: { mode: TipMode; retentionBps: number; rolePoints: Record<string, number> }): Promise<TipRules>;
  setTaxRegime(restaurantId: string, regime: 'simples_nacional' | 'outros'): Promise<any>;
  getMyTips(restaurantId: string): Promise<MyTip[]>;
  getManagerSummary(restaurantId: string): Promise<ManagerSummary>;
  getMyCashInHand(restaurantId: string): Promise<{ open: boolean; cents: number; since?: string }>;
  getTeamCashInHand(restaurantId: string): Promise<TeamCashInHand[]>;
  settleStaffCash(restaurantId: string, staffId: string, deliveredCents: number, reason?: string | null): Promise<{ settled: boolean; hasDifference: boolean }>;
  getCounterOrders(restaurantId: string): Promise<CounterOrder[]>;
  getRefundablePayments(restaurantId: string): Promise<RefundablePayment[]>;
  requestRefund(paymentId: string, reason: string, amountCents?: number | null): Promise<any>;
  requestBillReopen(tableSessionId: string, reason: string): Promise<any>;
  updateChargePolicy(restaurantId: string, serviceModel: string, input: { feeOrTipMode: 'service_fee' | 'tip'; serviceFeeBps?: number | null; tipPresetsBps?: number[] | null; tipDefaultBps?: number | null; splitModes?: string[] | null }): Promise<any>;
  exportUserData(): Promise<any>;
  requestAccountDeletion(): Promise<any>;
  getBills(restaurantId?: string, status?: string): Promise<any>;
  getGatewayConfig(restaurantId?: string): Promise<any>;
  calculateSplit(orderId: string, splitMode: string, parts?: number, percentages?: number[]): Promise<any>;
  // ── Profile ────────────────────────────────────────────────────────────────────
  getRestaurantProfile(restaurantId?: string): Promise<any>;
  updateRestaurantProfile(restaurantId: string, patch: Record<string, unknown>): Promise<any>;
  uploadRestaurantLogo(restaurantId: string, uri: string, contentType?: string): Promise<string>;
  uploadRestaurantBanner(restaurantId: string, uri: string, contentType?: string): Promise<string>;
  createMyRestaurant(input: {
    name: string;
    phone: string;
    email: string;
    city?: string;
    state?: string;
    address?: string;
    addressNumber?: string;
    addressComplement?: string;
    neighborhood?: string;
    zipCode?: string;
    serviceType: ServiceType;
    requestId?: string;
  }): Promise<any>;
  // ── Customer Discovery (public/authenticated read, RLS: restaurants_select_active / menu_items_select_public) ──
  getRestaurantsList(filters?: { search?: string; cuisine_type?: string }): Promise<any[]>;
  getRestaurantDetail(id: string): Promise<any>;
  getPublicMenu(restaurantId: string): Promise<{ categories: any[]; items: any[] }>;
  // ── Customer table session / waitlist / service calls (RPCs from client_production_backend) ──
  joinWaitlist(restaurantId: string, partySize: number, preference?: string, hasKids?: boolean): Promise<any>;
  updateWaitlist(entryId: string, action: 'cancel' | 'arrive'): Promise<any>;
  callWaiterForTable(restaurantId: string, tableId: string, message?: string): Promise<any>;
  createCustomerReservation(restaurantId: string, reservationTime: string, partySize: number, specialRequests?: string): Promise<any>;
  acceptReservationInviteByToken(token: string): Promise<string>;
}

async function resolveRestaurantId(restaurantId?: string): Promise<string> {
  if (restaurantId) return restaurantId;
  // Quem trabalha em mais de um restaurante escolhe qual está usando.
  const active = getActiveRestaurantId();
  if (active) return active;

  const supabase = getSupabaseClient();
  const { user } = await getOptionalSupabaseSessionUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('user_roles')
    .select('restaurant_id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (data?.restaurant_id) return data.restaurant_id as string;

  const { data: owned, error: ownedError } = await supabase
    .from('restaurants')
    .select('id')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (ownedError) throw ownedError;
  if (!owned?.id) throw new Error('No restaurant available for current user');
  return owned.id as string;
}

// A tela decide a mensagem pelo código que a Edge Function devolve em `error`.
/**
 * O erro real de uma Edge Function. O fetch do React Native pode criar a resposta em outro realm, onde
 * `context instanceof Response` é falso: por isso o teste por forma, para mostrar a mensagem da API
 * em vez do genérico "Edge Function returned a non-2xx status code".
 */
async function functionError(error: unknown): Promise<unknown> {
  const context = (error as { context?: unknown }).context;
  if (context && typeof context === 'object' && 'json' in context) {
    const json = (context as { json?: () => Promise<unknown> }).json;
    if (typeof json === 'function') {
      const body = await json.call(context).catch(() => null) as { error?: unknown; message?: unknown } | null;
      const message = body?.error ?? body?.message;
      if (message) return new Error(String(message));
    }
  }
  return error;
}

async function invokePaymentAccount(body: Record<string, unknown>) {
  const { data, error } = await getSupabaseClient().functions.invoke('payments-account', { body });
  if (!error) return data;
  const context = (error as { context?: unknown }).context;
  const json = context && typeof context === 'object' && 'json' in context
    ? (context as { json?: () => Promise<unknown> }).json
    : undefined;
  const failure = typeof json === 'function'
    ? await json.call(context).catch(() => null) as { error?: string; message?: string | null } | null
    : null;
  throw Object.assign(new Error(failure?.error ?? error.message), {
    code: failure?.error,
    providerMessage: failure?.message ?? null,
  });
}

async function rpcData<T = any>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (getSupabaseClient() as any).rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const supabaseApiAdapter: SupabaseApiAdapter = {
  async createOrder(data) {
    const supabase = getSupabaseClient();
    const { user } = await getOptionalSupabaseSessionUser();
    if (!user) throw new Error('Not authenticated');

    // Price is computed server-side in place_order from menu_items.price —
    // the client never sends (and can no longer write) unit_price/total_price.
    const { data: order, error } = await supabase.rpc('place_order', {
      p_restaurant_id: data.restaurant_id,
      p_order_type: data.order_type,
      p_items: data.items.map((item) => ({
        menu_item_id: item.menu_item_id,
        quantity: item.quantity,
        special_instructions: item.special_instructions,
      })),
      p_table_id: data.table_id || null,
      p_delivery_address: data.delivery_address || null,
    });
    if (error) throw error;

    return order;
  },

  async getMyOrders() {
    const supabase = getSupabaseClient();
    const { user } = await getOptionalSupabaseSessionUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*, menu_items(name, image_url)), restaurants(name, logo_url)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },

  async getOrder(id: string) {
    const { data, error } = await getSupabaseClient()
      .from('orders')
      .select('*, order_items(*, menu_items(name, image_url)), restaurants(name, logo_url)')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  },

  async getRestaurantOrders(params) {
    const resolvedRestaurantId = await resolveRestaurantId(params?.restaurant_id);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_orders', {
      p_restaurant_id: resolvedRestaurantId,
      p_statuses: params?.status ? params.status.split(',') : null,
      p_date: params?.date || null,
      p_table_id: params?.table_id || null,
    });
    if (error) throw error;
    return data;
  },

  async updateOrderStatus(orderId: string, status: string, estimated_time?: number, reason?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_order_status', {
      p_order_id: orderId,
      p_status: status,
      p_estimated_time: estimated_time || null,
      ...(reason ? { p_reason: reason } : {}),
    });
    if (error) throw error;
    return data;
  },

  async completeQuickQualityCheck(orderId: string, passed: boolean, checklist: Record<string, boolean>, reason?: string, itemIds?: string[]) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_complete_quality_check', {
      p_order_id: orderId,
      p_passed: passed,
      p_checklist: checklist,
      p_reason: reason ?? null,
      p_item_ids: itemIds ?? null,
    });
    if (error) throw error;
    return data;
  },

  async confirmQuickPickup(orderId: string, pickupCode: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_confirm_pickup', {
      p_order_id: orderId,
      p_pickup_code: pickupCode,
    });
    if (error) throw error;
    return data;
  },

  async redeemStampReward(cardId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_redeem_stamp_reward', { p_card_id: cardId });
    if (error) throw error;
    return data;
  },

  async confirmQuickPickupByCode(restaurantId: string, pickupCode: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_confirm_pickup_by_code', {
      p_restaurant_id: restaurantId,
      p_pickup_code: pickupCode,
    });
    if (error) throw error;
    return data;
  },

  async getQuickPanel(restaurantId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_get_quick_panel', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return data as QuickPanel;
  },

  async acceptQuickOrder(orderId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_accept_quick_order', { p_order_id: orderId });
    if (error) throw error;
    return data;
  },

  async cancelQuickOrder(orderId: string, reason: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_cancel_quick_order', {
      p_order_id: orderId, p_reason: reason,
    });
    if (error) throw error;
    return data;
  },

  async refundQuickItem(orderItemId: string, reason: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_refund_unavailable_item', {
      p_order_item_id: orderItemId, p_reason: reason,
    });
    if (error) throw error;
    return data;
  },

  async recallQuickPickup(orderId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_recall_pickup', { p_order_id: orderId });
    if (error) throw error;
    return data;
  },

  async setQuickOrdersPaused(restaurantId: string, paused: boolean) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_set_quick_orders_paused', {
      p_restaurant_id: restaurantId, p_paused: paused,
    });
    if (error) throw error;
    return data;
  },

  async getRoomPolicy(restaurantId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_get_room_policy', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return data as RoomPolicy;
  },

  async updateRoomPolicy(restaurantId: string, patch: Partial<Omit<RoomPolicy, 'reservationCheckInLeadMin'>>) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_update_room_policy', {
      p_restaurant_id: restaurantId,
      p_reservation_no_show_min: patch.reservationNoShowMin ?? null,
      p_queue_call_tolerance_min: patch.queueCallToleranceMin ?? null,
      p_session_idle_alert_min: patch.sessionIdleAlertMin ?? null,
    });
    if (error) throw error;
    return data as RoomPolicy;
  },

  async getFiscalConfig(restaurantId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_fiscal_get_config', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return data;
  },

  async saveFiscalConfig(restaurantId: string, config: Record<string, unknown>, focusToken: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_fiscal_save_config', {
      p_restaurant_id: restaurantId, p_config: config, p_focus_token: focusToken,
    });
    if (error) throw error;
    return data as FiscalConfigView;
  },

  async getFiscalIssues(restaurantId: string) {
    // RLS: só dono e gerente da unidade leem. O snapshot da nota não vem: a tela só precisa do motivo.
    // table_sessions tem duas FKs para tables; sem nomear a da mesa atual o PostgREST recusa (PGRST201).
    const { data, error } = await (getSupabaseClient() as any)
      .from('fiscal_documents')
      .select('id, status, error_code, error_message, cancel_status, cancel_error, total_cents, created_at, table_sessions(tables:tables!table_sessions_table_id_fkey(table_number)), orders(order_number)')
      .eq('restaurant_id', restaurantId)
      .or('status.in.(blocked,rejected,failed),cancel_status.eq.failed')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as FiscalIssue[];
  },

  async getFiscalRefundReviews(restaurantId: string) {
    const { data, error } = await (getSupabaseClient() as any)
      .from('fiscal_documents')
      .select('id, total_cents, refund_review_at, refund_review_cents, refund_review_reason, number, table_sessions(tables:tables!table_sessions_table_id_fkey(table_number)), orders(order_number)')
      .eq('restaurant_id', restaurantId)
      .not('refund_review_at', 'is', null)
      .order('refund_review_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []) as FiscalRefundReview[];
  },

  /** Gorjeta acima do limite do parâmetro pede confirmação (resposta 55). O servidor decide. */
  async tipNeedsConfirm(amountCents: number, tipCents: number) {
    const { data, error } = await (getSupabaseClient() as any).rpc('customer_tip_quote', { p_amount_cents: amountCents, p_tip_bps: 0, p_tip_cents: tipCents });
    if (error) throw error;
    return (data as { confirmTip?: boolean } | null)?.confirmTip === true;
  },

  async exportFiscalSales(restaurantId: string, day: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_export_fiscal_sales', { p_restaurant_id: restaurantId, p_day: day });
    if (error) throw error;
    return (data ?? []) as FiscalSaleLine[];
  },

  async retryFiscalDocument(documentId: string, reason: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_fiscal_retry', {
      p_document_id: documentId, p_reason: reason,
    });
    if (error) throw error;
    return data;
  },

  async updateQuickServicePolicy(restaurantId: string, patch: QuickPolicyPatch) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_update_quick_service_policy', {
      p_restaurant_id: restaurantId, p_patch: patch,
    });
    if (error) throw error;
    return data;
  },

  async cancelOrder(id: string, reason?: string) {
    // O status do pedido é derivado dos itens: quem cancela é a RPC, com auditoria.
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_order_status', {
      p_order_id: id,
      p_status: 'cancelled',
      p_reason: reason ?? null,
    });
    if (error) throw error;
    return data;
  },

  async getRestaurantTables(restaurantId?: string) {
    const resolvedRestaurantId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_tables', {
      p_restaurant_id: resolvedRestaurantId,
    });
    if (error) throw error;
    return data;
  },

  async getRestaurantTable(tableId: string) {
    const { data, error } = await getSupabaseClient()
      .from('tables')
      .select('*')
      .eq('id', tableId)
      .single();
    if (error) throw error;
    return data;
  },

  async createRestaurantTable(restaurantId: string, table: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_create_table', {
      p_restaurant_id: restaurantId,
      p_table_number: String(table.table_number ?? ''),
      p_seats: Number(table.seats ?? 1),
      p_section: typeof table.section === 'string' ? table.section : null,
      p_notes: typeof table.notes === 'string' ? table.notes : null,
      p_shape: typeof table.shape === 'string' ? table.shape : 'rectangle',
      p_width: Number(table.width ?? 1),
      p_height: Number(table.height ?? 1),
    });
    if (error) throw error;
    return data;
  },

  async updateRestaurantTable(tableId: string, table: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient()
      .from('tables')
      .update({ ...table, updated_at: new Date().toISOString() })
      .eq('id', tableId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteRestaurantTable(tableId: string) {
    const { error } = await getSupabaseClient()
      .from('tables')
      .delete()
      .eq('id', tableId);
    if (error) throw error;
    return { id: tableId, deleted: true };
  },

  async updateTableStatus(tableId: string, status: string, notes?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_table_status', {
      p_table_id: tableId,
      p_status: status,
      p_notes: notes || null,
    });
    if (error) throw error;
    return data;
  },

  async updateTableNotes(tableId: string, notes: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_table_status', {
      p_table_id: tableId,
      p_status: null,
      p_notes: notes,
    });
    if (error) throw error;
    return data;
  },

  async getKdsQueue(restaurantId?: string, stationId?: string, stationKind?: 'kitchen' | 'bar') {
    const resolvedRestaurantId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_kds_queue', {
      p_restaurant_id: resolvedRestaurantId,
      p_station_id: stationId || null,
      p_station_kind: stationKind ?? null,
    });
    if (error) throw error;
    return data;
  },

  async getDashboardSnapshot(restaurantId?: string) {
    const resolvedRestaurantId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_dashboard_snapshot', {
      p_restaurant_id: resolvedRestaurantId,
    });
    if (error) throw error;
    return data;
  },

  async createReservation(data) {
    const supabase = getSupabaseClient();
    const { user } = await getOptionalSupabaseSessionUser();
    if (!user) throw new Error('Not authenticated');

    const { data: reservation, error } = await supabase
      .from('reservations')
      .insert({
        ...data,
        customer_id: user.id,
        status: 'pending',
      })
      .select()
      .single();
    if (error) throw error;
    return reservation;
  },

  async getMyReservations() {
    const supabase = getSupabaseClient();
    const { user } = await getOptionalSupabaseSessionUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .eq('customer_id', user.id)
      .order('reservation_time', { ascending: true });
    if (error) throw error;
    return data;
  },

  async getReservations(params) {
    let query = getSupabaseClient()
      .from('reservations')
      .select(`
        *,
        customer:profiles!customer_id(id, full_name, email, phone, avatar_url)
      `)
      .order('reservation_time', { ascending: true });

    if (params?.status) query = query.eq('status', params.status);
    if (params?.date) {
      query = query.gte('reservation_time', `${params.date}T00:00:00`).lt('reservation_time', `${params.date}T23:59:59`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (Array.isArray(data) ? data : []).map((row: any) => ({
      ...row,
      customer_name: row.customer_name ?? row.customer?.full_name ?? null,
      table_number: row.table_number ?? row.table?.table_number ?? null,
    }));
  },

  async getReservation(id: string) {
    const { data, error } = await getSupabaseClient()
      .from('reservations')
      .select(`
        *,
        customer:profiles!customer_id(id, full_name, email, phone, avatar_url)
      `)
      .eq('id', id)
      .single();
    if (error) throw error;
    return {
      ...data,
      customer_name: data?.customer_name ?? data?.customer?.full_name ?? null,
      table_number: data?.table_number ?? data?.table?.table_number ?? null,
    };
  },

  async updateReservationStatus(id: string, status: string, extra?: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient()
      .from('reservations')
      .update({ status, ...extra })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateReservation(id: string, patch: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient()
      .from('reservations')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // ── Restaurant-side reservations ───────────────────────────────────────────
  async getRestaurantReservations(restaurantId: string, date?: string, status?: string[]) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_reservations', {
      p_restaurant_id: restaurantId,
      p_date: date || null,
      p_status: status || null,
    });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    return rows.map((row: any) => ({
      ...row,
      customer_name: row.customer_name ?? row.customer?.full_name ?? null,
      table_number: row.table_number ?? row.table?.table_number ?? null,
    }));
  },

  async updateRestaurantReservationStatus(reservationId: string, status: string, tableId?: string, notes?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_reservation_status', {
      p_reservation_id: reservationId,
      p_status: status,
      p_table_id: tableId || null,
      p_notes: notes || null,
    });
    if (error) throw error;
    return data;
  },

  async getWaitlist(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_waitlist', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async updateWaitlistEntry(entryId: string, action: 'call' | 'seat' | 'no_show') {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_waitlist_entry', {
      p_entry_id: entryId,
      p_action: action,
    });
    if (error) throw error;
    return data;
  },

  async getTableBills(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_table_bills', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async getMyRestaurants() {
    const { data, error } = await getSupabaseClient().rpc('get_my_restaurants');
    if (error) throw error;
    return data;
  },

  // ── Tables (extended) ──────────────────────────────────────────────────────
  async getMyTables(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_my_tables', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async openTableSession(tableId: string, guestName?: string, guestCount?: number) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_open_table_session', {
      p_table_id: tableId,
      p_guest_name: guestName || null,
      p_guest_count: guestCount || 1,
    });
    if (error) throw error;
    return data;
  },

  async checkInReservation(reservationId: string, tableId: string, guestName?: string, guestCount?: number) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_check_in_reservation', {
      p_reservation_id: reservationId,
      p_table_id: tableId,
      p_guest_name: guestName || null,
      p_guest_count: guestCount || null,
    });
    if (error) throw error;
    return data;
  },

  async closeTableSession(sessionId: string, reason: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_close_table_session', {
      p_session_id: sessionId,
      p_reason: reason,
    });
    if (error) throw error;
    return data;
  },

  // ── KDS (extended) ─────────────────────────────────────────────────────────
  async getBarQueue(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_bar_queue', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async updateOrderItemStatus(itemId: string, status: string, reason?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_order_item_status', {
      p_item_id: itemId,
      p_status: status,
      p_reason: reason ?? null,
    });
    if (error) throw error;
    return data;
  },

  async getExpedition(restaurantId: string) {
    const data = await rpcData<unknown>('restaurant_get_expedition', { p_restaurant_id: restaurantId });
    return Array.isArray(data) ? (data as ExpeditionOrder[]) : [];
  },

  async releaseOrder(orderId: string, allergyConfirmed = false) {
    return rpcData('restaurant_release_order', { p_order_id: orderId, p_allergy_confirmed: allergyConfirmed });
  },

  async placeTableOrder(tableId, items, idempotencyKey) {
    return rpcData('restaurant_place_table_order', { p_table_id: tableId, p_items: items, p_idempotency_key: idempotencyKey });
  },

  async listAuditLogs(restaurantId, days = 90) {
    const data = await rpcData<unknown>('restaurant_list_audit_logs', { p_restaurant_id: restaurantId, p_days: days, p_limit: 300 });
    return Array.isArray(data) ? (data as any[]) : [];
  },

  async fireCourse(orderId: string, course: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_fire_course', {
      p_order_id: orderId,
      p_course: course,
    });
    if (error) throw error;
    return data;
  },

  async getCookStations(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_cook_stations', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async createCookStation(restaurantId: string, data: Record<string, unknown>) {
    const { data: result, error } = await getSupabaseClient().rpc('restaurant_create_cook_station', {
      p_restaurant_id: restaurantId,
      p_payload: data,
    });
    if (error) throw error;
    return result;
  },

  async updateCookStation(stationId: string, data: Record<string, unknown>) {
    const { data: result, error } = await getSupabaseClient().rpc('restaurant_update_cook_station', {
      p_station_id: stationId,
      p_payload: data,
    });
    if (error) throw error;
    return result;
  },

  async deleteCookStation(stationId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_delete_cook_station', {
      p_station_id: stationId,
    });
    if (error) throw error;
    return data;
  },

  async getKdsConfig(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_kds_config', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async updateKdsConfig(restaurantId: string, config: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_kds_config', {
      p_restaurant_id: restaurantId,
      p_config: config,
    });
    if (error) throw error;
    return data;
  },

  // ── Service Calls ──────────────────────────────────────────────────────────
  async getServiceCalls(restaurantId?: string, status?: string[]) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_service_calls', {
      p_restaurant_id: resolvedId,
      p_status: status || null,
    });
    if (error) throw error;
    return data;
  },

  async acknowledgeServiceCall(callId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_acknowledge_service_call', {
      p_call_id: callId,
    });
    if (error) throw error;
    return data;
  },

  async resolveServiceCall(callId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_resolve_service_call', {
      p_call_id: callId,
    });
    if (error) throw error;
    return data;
  },

  async getCapacityRequests(restaurantId, status = 'pending') {
    const { data, error } = await getSupabaseClient().rpc('restaurant_list_capacity_requests', {
      p_restaurant_id: restaurantId,
      p_status: status,
    });
    if (error) throw error;
    return (Array.isArray(data) ? data : []) as CapacityRequest[];
  },

  async resolveCapacityRequest(requestId, decision) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_resolve_capacity_request', {
      p_request_id: requestId,
      p_decision: decision.approve ? 'approve' : 'reject',
      p_reason: decision.approve ? decision.reason : 'recusado',
      p_note: decision.note?.trim() || null,
      p_table_ids: !decision.approve ? null
        : decision.reason === 'troca_de_mesa' ? [decision.targetTableId]
        : decision.reason === 'juncao_mesas' ? decision.tableIds
        : null,
    });
    if (error) throw error;
    return data as CapacityRequest;
  },

  async moveTableSession(sessionId, targetTableId, note) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_move_table_session', {
      p_session_id: sessionId, p_target_table_id: targetTableId, p_note: note?.trim() || null,
    });
    if (error) throw error;
    return data as unknown as TableMoveResult;
  },

  async mergeTables(mainTableId, childTableIds, note) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_merge_tables', {
      p_main_table_id: mainTableId, p_child_table_ids: childTableIds, p_note: note?.trim() || null,
    });
    if (error) throw error;
    return data as unknown as TableMergeResult;
  },

  async unmergeTables(mainTableId, childTableIds, note) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_unmerge_tables', {
      p_main_table_id: mainTableId, p_child_table_ids: childTableIds ?? null, p_note: note?.trim() || null,
    });
    if (error) throw error;
    return data as unknown as TableUnmergeResult;
  },

  async assignReservationTable(reservationId, tableId, note) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_assign_reservation_table', {
      p_reservation_id: reservationId, p_table_id: tableId, p_note: note?.trim() || null,
    });
    if (error) throw error;
    return data as unknown as ReservationTableResult;
  },

  async createServiceCall(restaurantId: string, tableId?: string, callType?: string, message?: string) {
    const { data, error } = await getSupabaseClient().rpc('create_service_call', {
      p_restaurant_id: restaurantId,
      p_table_id: tableId || null,
      p_call_type: callType || 'waiter',
      p_message: message || null,
    });
    if (error) throw error;
    return data;
  },

  async getCallStats(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_call_stats', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  // ── Cash Register ──────────────────────────────────────────────────────────
  // Customer Assistance
  async getCustomerAssistanceHub(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_customer_assistance_hub', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data as CustomerAssistanceHub;
  },

  async collectCustomerFeedback(
    tableSessionId: string,
    sentiment: AssistanceSentiment,
    rating?: number,
    note?: string,
    serviceStage?: AssistanceServiceStage,
  ) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_collect_customer_feedback', {
      p_table_session_id: tableSessionId,
      p_sentiment: sentiment,
      p_rating: rating ?? null,
      p_note: note?.trim() || null,
      p_service_stage: serviceStage || 'finishing',
    });
    if (error) throw error;
    return data;
  },

  async createAssistanceSpecialRequest(input: CreateAssistanceSpecialRequestInput) {
    const { data, error } = await getSupabaseClient().rpc('create_restaurant_special_request', {
      p_restaurant_id: input.restaurantId,
      p_request_type: input.requestType,
      p_title: input.title.trim(),
      p_description: input.description.trim(),
      p_table_id: input.tableId || null,
      p_table_session_id: input.tableSessionId || null,
      p_reservation_id: input.reservationId || null,
      p_customer_id: input.customerId || null,
      p_action_label: input.actionLabel?.trim() || null,
      p_priority: input.priority ?? 3,
      p_due_at: input.dueAt || null,
      p_metadata: input.metadata || {},
    });
    if (error) throw error;
    return data;
  },

  async getMyAssistanceSpecialRequests(restaurantId?: string) {
    const { data, error } = await getSupabaseClient().rpc('get_my_restaurant_special_requests', {
      p_restaurant_id: restaurantId || null,
    });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async updateAssistanceSpecialRequestStatus(
    requestId: string,
    status: Exclude<AssistanceSpecialRequestStatus, 'pending'>,
    handledNote?: string,
    assignedTo?: string,
  ) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_special_request_status', {
      p_request_id: requestId,
      p_status: status,
      p_handled_note: handledNote?.trim() || null,
      p_assigned_to: assignedTo || null,
    });
    if (error) throw error;
    return data;
  },

  async getApprovals(restaurantId?: string, status: RestaurantApprovalStatus | null = 'pending') {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_approvals', {
      p_restaurant_id: resolvedId,
      p_status: status,
    });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async resolveApproval(
    approvalId: string,
    status: Exclude<RestaurantApprovalStatus, 'pending'>,
    resolutionNote?: string,
  ) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_resolve_approval', {
      p_approval_id: approvalId,
      p_status: status,
      p_resolution_note: resolutionNote?.trim() || null,
    });
    if (error) throw error;
    return data;
  },

  async requestApproval(input: {
    restaurantId: string;
    type: string;
    itemName: string;
    reason: string;
    amount?: number;
    tableId?: string;
    orderId?: string;
    orderItemId?: string;
  }) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_request_approval', {
      p_restaurant_id: input.restaurantId,
      p_type: input.type,
      p_item_name: input.itemName,
      p_reason: input.reason,
      p_amount: input.amount ?? 0,
      p_table_id: input.tableId ?? null,
      p_order_id: input.orderId ?? null,
      p_order_item_id: input.orderItemId ?? null,
    });
    if (error) throw error;
    return data;
  },

  async getCashRegister(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_cash_register', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async getCashRegisterHistory(restaurantId?: string, limit = 20) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_cash_register_history', {
      p_restaurant_id: resolvedId,
      p_limit: limit,
    });
    if (error) throw error;
    return data;
  },

  async openCashRegister(restaurantId: string, openingBalance: number) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_open_cash_register', {
      p_restaurant_id: restaurantId,
      p_opening_balance: openingBalance,
    });
    if (error) throw error;
    return data;
  },

  async addCashMovement(sessionId: string, type: string, amount: number, description?: string, isCash = true, orderId?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_add_cash_movement', {
      p_session_id: sessionId,
      p_type: type,
      p_amount: amount,
      p_description: description || null,
      p_is_cash: isCash,
      p_order_id: orderId || null,
    });
    if (error) throw error;
    return data;
  },

  async closeCashRegister(sessionId: string, actualBalance: number, closingNotes?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_close_cash_register', {
      p_session_id: sessionId,
      p_actual_balance: actualBalance,
      p_closing_notes: closingNotes || null,
    });
    if (error) throw error;
    return data;
  },

  // ── Financial ──────────────────────────────────────────────────────────────
  async getFinancialSummary(restaurantId?: string, from?: string, to?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_financial_summary', {
      p_restaurant_id: resolvedId,
      p_from: from || null,
      p_to: to || null,
    });
    if (error) throw error;
    return data;
  },

  async getTransactions(restaurantId?: string, from?: string, to?: string, limit = 50) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_transactions', {
      p_restaurant_id: resolvedId,
      p_from: from || null,
      p_to: to || null,
      p_limit: limit,
    });
    if (error) throw error;
    return data;
  },

  async getTipsSummary(restaurantId?: string, from?: string, to?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_tips_summary', {
      p_restaurant_id: resolvedId,
      p_from: from || null,
      p_to: to || null,
    });
    if (error) throw error;
    return data;
  },

  async getReports(restaurantId?: string, from?: string, to?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_reports', {
      p_restaurant_id: resolvedId,
      p_from: from || null,
      p_to: to || null,
    });
    if (error) throw error;
    return data;
  },

  async getFinancialDashboard(restaurantId?: string, from?: string, to?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_financial_dashboard', {
      p_restaurant_id: resolvedId,
      p_from: from || null,
      p_to: to || null,
    });
    if (error) throw error;
    return data;
  },

  async getSatisfactionRecurrence(restaurantId?: string, from?: string, to?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_satisfaction_recurrence', {
      p_restaurant_id: resolvedId,
      p_from: from || null,
      p_to: to || null,
    });
    if (error) throw error;
    return data;
  },

  async getAttendantRatings(restaurantId: string) {
    return rpcData('restaurant_get_attendant_ratings', { p_restaurant_id: restaurantId });
  },

  async getCustomers(restaurantId?: string, limit = 50) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_customers', {
      p_restaurant_id: resolvedId,
      p_limit: limit,
    });
    if (error) throw error;
    return data;
  },

  async getMyShifts(restaurantId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_get_my_shifts', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return (data ?? []) as StaffShift[];
  },

  async getDayTeamShifts(restaurantId: string, area: 'floor' | 'kitchen') {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_get_day_team_shifts', { p_restaurant_id: restaurantId, p_area: area });
    if (error) throw error;
    return (data ?? []) as StaffShift[];
  },

  async getShifts(restaurantId?: string, from?: string, to?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_shifts', {
      p_restaurant_id: resolvedId,
      p_from: from || null,
      p_to: to || null,
    });
    if (error) throw error;
    return data;
  },

  async getShiftOptions(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_shift_options', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return data;
  },

  async createShift(restaurantId: string, staffId: string, date: string, startTime: string, endTime: string, role?: string, notes?: string, area?: string, stationId?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_create_shift', {
      p_restaurant_id: restaurantId,
      p_staff_id: staffId,
      p_date: date,
      p_start_time: startTime,
      p_end_time: endTime,
      p_role: role || null,
      p_notes: notes || null,
      p_area: area || null,
      p_station_id: stationId || null,
    });
    if (error) throw error;
    return data;
  },

  async updateShift(shiftId: string, patch: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_shift', {
      p_shift_id: shiftId,
      p_date: patch.date || null,
      p_start_time: patch.start_time || null,
      p_end_time: patch.end_time || null,
      // Vazio limpa função e área; ausente mantém.
      p_role: patch.role ?? null,
      p_status: patch.status || null,
      p_notes: patch.notes || null,
      p_area: patch.area ?? null,
      p_station_id: patch.station_id || null,
      p_clear_station: patch.station_id === '',
    });
    if (error) throw error;
    return data;
  },

  async deleteShift(shiftId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_delete_shift', {
      p_shift_id: shiftId,
    });
    if (error) throw error;
    return data;
  },

  async getIntegrations(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_integrations', {
      p_restaurant_id: restaurantId,
    });
    if (error) throw error;
    return data;
  },

  async setIntegrationConnection(restaurantId: string, provider: string, isConnected: boolean, externalStoreId?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_set_integration_connection', {
      p_restaurant_id: restaurantId,
      p_provider: provider,
      p_is_connected: isConnected,
      p_external_store_id: externalStoreId || null,
    });
    if (error) throw error;
    return data;
  },

  async createBill(restaurantId: string, supplierName: string, amount: number, dueDate: string, category?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_create_bill', {
      p_restaurant_id: restaurantId,
      p_supplier_name: supplierName,
      p_amount: amount,
      p_due_date: dueDate,
      p_category: category || null,
    });
    if (error) throw error;
    return data;
  },

  async updateBillStatus(billId: string, status: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_bill_status', {
      p_bill_id: billId,
      p_status: status,
    });
    if (error) throw error;
    return data;
  },

  async deleteBill(billId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_delete_bill', {
      p_bill_id: billId,
    });
    if (error) throw error;
    return data;
  },

  // ── Menu ───────────────────────────────────────────────────────────────────
  async getMenu(restaurantId?: string, includeUnavailable = false) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_menu', {
      p_restaurant_id: resolvedId,
      p_include_unavailable: includeUnavailable,
    });
    if (error) throw error;
    return data;
  },

  async createMenuItem(restaurantId: string, item: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_create_menu_item', {
      p_restaurant_id: restaurantId,
      p_category_id: item.category_id,
      p_name: item.name,
      p_description: item.description || null,
      p_price: item.price || 0,
      p_original_price: item.original_price || null,
      p_image_url: item.image_url || null,
      p_is_available: item.is_available !== false,
      p_is_featured: item.is_featured || false,
      p_allergens: item.allergens || null,
      p_dietary_info: item.dietary_info || null,
      p_preparation_time: item.preparation_time || null,
      p_course: item.course || null,
      p_station_id: item.station_id || null,
      p_sort_order: item.sort_order || 0,
      p_calories: item.calories || null,
      // The RPC inserts p_metadata explicitly into a NOT NULL jsonb column.
      // Passing null bypasses the column default and makes every item creation fail.
      p_metadata: item.metadata || {},
    });
    if (error) throw error;
    return data;
  },

  async updateMenuItem(itemId: string, item: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_menu_item', {
      p_item_id: itemId,
      p_name: item.name || null,
      p_description: item.description || null,
      p_price: item.price || null,
      p_original_price: item.original_price || null,
      p_image_url: item.image_url || null,
      p_is_available: item.is_available !== undefined ? item.is_available : null,
      p_is_featured: item.is_featured !== undefined ? item.is_featured : null,
      p_allergens: item.allergens || null,
      p_dietary_info: item.dietary_info || null,
      p_preparation_time: item.preparation_time || null,
      p_course: item.course || null,
      p_station_id: item.station_id || null,
      p_sort_order: item.sort_order !== undefined ? item.sort_order : null,
      p_calories: item.calories || null,
      p_category_id: item.category_id || null,
      p_metadata: item.metadata || null,
    });
    if (error) throw error;
    return data;
  },

  async toggleMenuItem(itemId: string, isAvailable: boolean) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_toggle_menu_item', {
      p_item_id: itemId,
      p_is_available: isAvailable,
    });
    if (error) throw error;
    return data;
  },

  async getItemCustomization(itemId: string) {
    const supabase = getSupabaseClient() as any;
    const [groups, item] = await Promise.all([
      supabase.from('menu_item_option_groups')
        .select('id, name, min_select, max_select, sort_order, menu_item_options(id, name, price_delta_cents, is_available, sort_order)')
        .eq('menu_item_id', itemId)
        .order('sort_order'),
      supabase.from('menu_items').select('removable_ingredients, upsell_item_ids').eq('id', itemId).single(),
    ]);
    if (groups.error) throw groups.error;
    if (item.error) throw item.error;
    return {
      groups: ((groups.data ?? []) as any[]).map((g) => ({
        id: String(g.id),
        name: String(g.name ?? ''),
        minSelect: Number(g.min_select ?? 0),
        maxSelect: Number(g.max_select ?? 1),
        options: ((g.menu_item_options ?? []) as any[])
          .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
          .map((o) => ({
            id: String(o.id),
            name: String(o.name ?? ''),
            priceDeltaCents: Number(o.price_delta_cents ?? 0),
            isAvailable: o.is_available !== false,
          })),
      })),
      removable: Array.isArray(item.data?.removable_ingredients) ? item.data.removable_ingredients : [],
      upsellItemIds: Array.isArray(item.data?.upsell_item_ids) ? item.data.upsell_item_ids : [],
    };
  },

  async saveItemCustomization(itemId: string, draft: ItemCustomizationDraft) {
    const { error } = await (getSupabaseClient() as any).rpc('restaurant_save_item_customization', {
      p_menu_item_id: itemId,
      p_groups: draft.groups.map((g) => ({
        ...(g.id ? { id: g.id } : {}),
        name: g.name,
        minSelect: g.minSelect,
        maxSelect: g.maxSelect,
        options: g.options.map((o) => ({
          ...(o.id ? { id: o.id } : {}),
          name: o.name,
          priceDeltaCents: o.priceDeltaCents,
          isAvailable: o.isAvailable,
        })),
      })),
      p_removable: draft.removable,
      p_upsell: draft.upsellItemIds,
    });
    if (error) throw error;
  },

  async deleteMenuItem(itemId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_delete_menu_item', {
      p_item_id: itemId,
    });
    if (error) throw error;
    return data;
  },

  async uploadMenuItemImage(restaurantId: string, uri: string, contentType = 'image/jpeg') {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Não foi possível preparar a imagem selecionada.');
    const file = await response.arrayBuffer();
    const supabase = getSupabaseClient();
    const path = `${restaurantId}/${Date.now()}`;
    const { error: uploadError } = await supabase.storage
      .from('menu-item-images')
      .upload(path, file, { contentType, upsert: true, cacheControl: '3600' });
    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage.from('menu-item-images').getPublicUrl(path);
    return publicData.publicUrl;
  },

  async createMenuCategory(restaurantId: string, name: string, description?: string, imageUrl?: string, sortOrder = 0) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_create_menu_category', {
      p_restaurant_id: restaurantId,
      p_name: name,
      p_description: description || null,
      p_image_url: imageUrl || null,
      p_sort_order: sortOrder,
    });
    if (error) throw error;
    return data;
  },

  async updateMenuCategory(categoryId: string, patch: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_menu_category', {
      p_category_id: categoryId,
      p_name: patch.name || null,
      p_description: patch.description || null,
      p_image_url: patch.image_url || null,
      p_sort_order: patch.sort_order !== undefined ? patch.sort_order : null,
      p_is_active: patch.is_active !== undefined ? patch.is_active : null,
    });
    if (error) throw error;
    return data;
  },

  async deleteMenuCategory(categoryId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_delete_menu_category', {
      p_category_id: categoryId,
    });
    if (error) throw error;
    return data;
  },

  // ── Staff ──────────────────────────────────────────────────────────────────
  async getStaff(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_staff', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async upsertStaffRole(restaurantId: string, userId: string, role: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_upsert_staff_role', {
      p_restaurant_id: restaurantId,
      p_user_id: userId,
      p_role: role,
    });
    if (error) throw error;
    return data;
  },

  async setReceptionist(restaurantId: string, userId: string, enabled: boolean) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_set_receptionist', {
      p_restaurant_id: restaurantId,
      p_user_id: userId,
      p_enabled: enabled,
    });
    if (error) throw error;
    return data;
  },

  async sendStaffInvite(input: { restaurantId: string; email?: string; roles: string[]; primaryRole: string }) {
    const { data, error } = await getSupabaseClient().functions.invoke('send-staff-invite', { body: input });
    if (error) throw await functionError(error);
    if (data?.error) throw new Error(data.error);
    return data as StaffInviteSent;
  },

  async listStaffInvites(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_list_staff_invites', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return (Array.isArray(data) ? data : []) as StaffInvite[];
  },

  async revokeStaffInvite(inviteId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_revoke_staff_invite', { p_invite_id: inviteId });
    if (error) throw error;
    return data;
  },

  async acceptStaffInvite(code: string) {
    const { data, error } = await getSupabaseClient().rpc('staff_accept_invite', { p_code: code });
    if (error) throw error;
    return data;
  },

  async claimMyStaffInvites() {
    const { data, error } = await getSupabaseClient().rpc('staff_claim_my_invites');
    if (error) throw error;
    return Number(data ?? 0);
  },

  async getTasks(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_list_tasks', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return (Array.isArray(data) ? data : []) as StaffTask[];
  },

  async setStaffRoles(restaurantId: string, userId: string, roles: string[], primaryRole: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_set_staff_roles', {
      p_restaurant_id: restaurantId,
      p_user_id: userId,
      p_roles: roles,
      p_primary: primaryRole,
    });
    if (error) throw error;
    return data;
  },

  async deactivateStaff(roleId: string, reason?: string | null) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_deactivate_staff', {
      p_role_id: roleId, p_reason: reason ?? null,
    });
    if (error) throw error;
    return data;
  },

  async getMyDeactivation() {
    const { data, error } = await (getSupabaseClient() as any).rpc('staff_my_deactivation');
    if (error) throw error;
    return data ? (data as { restaurantName: string; reason: string | null; at: string }) : null;
  },

  async reactivateStaff(roleId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_reactivate_staff', {
      p_role_id: roleId,
    });
    if (error) throw error;
    return data;
  },

  async updateStaffRole(roleId: string, role: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_staff_role', {
      p_role_id: roleId,
      p_role: role,
    });
    if (error) throw error;
    return data;
  },

  async removeStaffRole(roleId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_remove_staff_role', {
      p_role_id: roleId,
    });
    if (error) throw error;
    return data;
  },

  async findUserByEmail(restaurantId: string, email: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_find_user_by_email', {
      p_restaurant_id: restaurantId,
      p_email: email,
    });
    if (error) throw error;
    return data;
  },

  async createStaffUser(restaurantId: string, email: string, password: string, fullName: string, role: string) {
    const { data, error } = await getSupabaseClient().functions.invoke('create-staff-user', {
      body: { restaurantId, email, password, fullName, role },
    });
    if (error) throw await functionError(error);
    if (data?.error) throw new Error(data.error);
    return data;
  },

  // ── Conta de recebimento (Asaas) ───────────────────────────────────────────
  getPaymentAccount(restaurantId: string) {
    return invokePaymentAccount({ action: 'status', restaurantId });
  },

  startPaymentAccount(restaurantId: string, account: Record<string, unknown>) {
    return invokePaymentAccount({ action: 'start', restaurantId, account });
  },

  // ── Notifications ──────────────────────────────────────────────────────────
  async getMyNotifications(unreadOnly = false, limit = 50) {
    const { data, error } = await getSupabaseClient().rpc('get_my_notifications', {
      p_unread_only: unreadOnly,
      p_limit: limit,
    });
    if (error) throw error;
    return data;
  },

  async markNotificationRead(notificationId: string) {
    const { data, error } = await getSupabaseClient().rpc('mark_notification_read', {
      p_notification_id: notificationId,
    });
    if (error) throw error;
    return data;
  },

  async markAllNotificationsRead() {
    const { data, error } = await getSupabaseClient().rpc('mark_all_notifications_read');
    if (error) throw error;
    return data;
  },

  async getNotificationUnreadCount() {
    const { data, error } = await getSupabaseClient().rpc('get_notification_unread_count');
    if (error) throw error;
    return data;
  },

  // ── Stock / Inventory ──────────────────────────────────────────────────────
  async getStock(restaurantId?: string, includeInactive = false) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_stock', {
      p_restaurant_id: resolvedId,
      p_include_inactive: includeInactive,
    });
    if (error) throw error;
    return data;
  },

  async getLowStockAlerts(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_low_stock_alerts', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async updateStockLevel(itemId: string, quantityDelta: number, notes?: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_stock_level', {
      p_item_id: itemId,
      p_quantity_delta: quantityDelta,
      p_notes: notes || null,
    });
    if (error) throw error;
    return data;
  },

  async createStockItem(restaurantId: string, item: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_create_stock_item', {
      p_restaurant_id: restaurantId,
      p_name: item.name,
      p_category: item.category,
      p_unit: item.unit,
      p_current_level: item.current_level || 0,
      p_min_level: item.min_level || 0,
      p_max_level: item.max_level || null,
      p_unit_cost: item.unit_cost || null,
      p_supplier: item.supplier || null,
      p_notes: item.notes || null,
    });
    if (error) throw error;
    return data;
  },

  // ── Loyalty ────────────────────────────────────────────────────────────────
  async getLoyaltyConfig(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_loyalty_config', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async saveLoyaltyConfig(restaurantId: string, config: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_upsert_loyalty_config', {
      p_restaurant_id: restaurantId,
      p_config: config,
    });
    if (error) throw error;
    return data;
  },

  async getMyLoyalty(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('get_my_loyalty', {
      p_restaurant_id: restaurantId,
    });
    if (error) throw error;
    return data;
  },

  async getLoyaltyStats(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_loyalty_stats', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async getServiceConfigs(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_service_configs', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async upsertServiceConfigs(
    restaurantId: string,
    configs: {
      service_type: string;
      is_active: boolean;
      config_metadata?: Record<string, unknown>;
    }[],
    primaryServiceType: ServiceType,
  ) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_upsert_service_configs', {
      p_restaurant_id: restaurantId,
      p_configs: configs as unknown as Json,
      p_primary_service_type: primaryServiceType,
    });
    if (error) throw error;
    return data;
  },

  async getCasualDiningConfig(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_casual_dining_config', {
      p_restaurant_id: restaurantId,
    });
    if (error) throw error;
    return data;
  },

  async updateCasualDiningConfig(restaurantId: string, amenities: string[], config: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_casual_dining_config', {
      p_restaurant_id: restaurantId,
      p_amenities: amenities,
      p_config: config as unknown as Json,
    });
    if (error) throw error;
    return data;
  },

  async getTableComanda(tableId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_table_bill', {
      p_table_id: tableId,
    });
    if (error) throw error;
    return data;
  },

  async getFineDiningAmenities(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_fine_dining_amenities', {
      p_restaurant_id: restaurantId,
    });
    if (error) throw error;
    return data;
  },

  async updateFineDiningAmenities(restaurantId: string, amenities: string[]) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_fine_dining_amenities', {
      p_restaurant_id: restaurantId,
      p_amenities: amenities,
    });
    if (error) throw error;
    return data;
  },

  async getQuickServiceConfig(restaurantId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_quick_service_config', {
      p_restaurant_id: restaurantId,
    });
    if (error) throw error;
    return data;
  },

  async updateQuickServiceConfig(restaurantId: string, cuisineTags: string[], skipTheLineEnabled: boolean) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_quick_service_config', {
      p_restaurant_id: restaurantId,
      p_cuisine_tags: cuisineTags,
      p_skip_the_line_enabled: skipTheLineEnabled,
    });
    if (error) throw error;
    return data;
  },

  async getActiveShiftCount(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_active_shift_count', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async getTableQRCodes(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_table_qr_codes', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return (Array.isArray(data) ? data : []) as unknown as TableQRCode[];
  },

  async generateTableQR(tableId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_generate_table_qr', {
      p_table_id: tableId,
    });
    if (error) throw error;
    return data;
  },

  async generateCounterQR(restaurantId: string, label = 'Balcão') {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_generate_counter_qr', {
      p_restaurant_id: restaurantId,
      p_label: label,
    });
    if (error) throw error;
    return data;
  },


  async closePromotion(promotionId: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_close_promotion', {
      p_promotion_id: promotionId,
    });
    if (error) throw error;
    return data;
  },

  async getReviews(restaurantId?: string, limit?: number) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_reviews', {
      p_restaurant_id: resolvedId,
      p_limit: limit ?? 50,
    });
    if (error) throw error;
    return data;
  },

  async respondReview(reviewId: string, response: string) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_respond_review', {
      p_review_id: reviewId,
      p_response: response,
    });
    if (error) throw error;
    return data;
  },

  // ── Payment ────────────────────────────────────────────────────────────────
  async getSessionBill(tableSessionId: string, baseCents?: number | null, couponCode?: string | null) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_get_session_bill', {
      p_table_session_id: tableSessionId, p_base_cents: baseCents ?? null, p_coupon_code: couponCode ?? null,
    });
    if (error) throw error;
    const raw = (data ?? {}) as Record<string, unknown>;
    return {
      balanceCents: Number(raw.balanceCents ?? 0), chargeBaseCents: Number(raw.chargeBaseCents ?? 0), feeCents: Number(raw.feeCents ?? 0),
      totalWithFeeCents: Number(raw.totalWithFeeCents ?? 0), totalWithoutFeeCents: Number(raw.totalWithoutFeeCents ?? 0), feeBps: Number(raw.feeBps ?? 0),
      couponDiscountCents: Number(raw.couponDiscountCents ?? 0), couponRefusal: typeof raw.couponRefusal === 'string' ? raw.couponRefusal : null,
      feeOrTipMode: raw.feeOrTipMode === 'tip' ? 'tip' : 'service_fee', adjusted: raw.adjusted === true,
      payers: Array.isArray(raw.payers) ? (raw.payers as SessionBill['payers']) : [],
      acceptedVouchers: Array.isArray(raw.acceptedVouchers) ? (raw.acceptedVouchers as string[]) : [],
      tapActive: raw.tapActive === true,
    } as SessionBill;
  },

  async recordBillPayment(tableSessionId, input) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_record_bill_payment', {
      p_table_session_id: tableSessionId, p_payment_method: input.method, p_idempotency_key: input.idempotencyKey,
      p_base_cents: input.baseCents ?? null, p_waive_fee: input.waiveFee === true, p_tip_cents: input.tipCents ?? 0, p_reason: input.reason ?? null,
      p_voucher_kind: input.voucherKind ?? null, p_coupon_code: input.couponCode ?? null,
      p_payer_participant_id: input.payerParticipantId ?? null,
    });
    if (error) throw error;
    return data;
  },

  async getSessionPayerOptions(tableSessionId) {
    const data = await rpcData<unknown>('restaurant_session_payer_options', { p_table_session_id: tableSessionId });
    return Array.isArray(data) ? (data as { participantId: string; name: string; hasAccount: boolean }[]) : [];
  },

  async startTapCharge(tableSessionId, input) {
    const { data, error } = await getSupabaseClient().functions.invoke('tap-charge', {
      body: { tableSessionId, baseCents: input.baseCents ?? null, waiveFee: input.waiveFee === true, reason: input.reason ?? null, couponCode: input.couponCode ?? null, idempotencyKey: input.idempotencyKey },
    });
    if (error) {
      // O corpo traz o motivo: quem chamou decide se pode tentar com nova chave.
      const body = await (error as any).context?.json?.().catch(() => null);
      throw Object.assign(new Error(body?.error ?? error.message), { code: body?.error });
    }
    return data;
  },

  async setAcceptedVouchers(restaurantId: string, kinds: string[]) {
    return rpcData('restaurant_set_accepted_vouchers', { p_restaurant_id: restaurantId, p_kinds: kinds });
  },

  async getPaymentOptions(restaurantId: string) {
    return rpcData('restaurant_get_payment_options', { p_restaurant_id: restaurantId });
  },

  async setConvenienceAbsorbed(restaurantId: string, absorbed: boolean) {
    return rpcData('restaurant_set_convenience_absorbed', { p_restaurant_id: restaurantId, p_absorbed: absorbed });
  },

  async listCoupons(restaurantId: string) {
    return rpcData<CouponRow[]>('restaurant_list_coupons', { p_restaurant_id: restaurantId });
  },
  async saveCoupon(restaurantId: string, coupon: Record<string, unknown>) {
    return rpcData('restaurant_upsert_coupon', { p_restaurant_id: restaurantId, p_coupon: coupon });
  },
  async setCouponActive(couponId: string, active: boolean) {
    await rpcData('restaurant_set_coupon_active', { p_coupon_id: couponId, p_active: active });
  },
  async getMyAppShare(restaurantId: string) {
    return rpcData<{ percent: number | null }>('restaurant_my_app_share', { p_restaurant_id: restaurantId });
  },
  async endCoupon(couponId: string) {
    await rpcData('restaurant_end_coupon', { p_coupon_id: couponId });
  },
  async sendCoupon(couponId: string) {
    return rpcData('restaurant_send_coupon', { p_coupon_id: couponId });
  },

  async getPlanSummary(restaurantId: string) {
    return rpcData<PlanSummary>('restaurant_get_plan_summary', { p_restaurant_id: restaurantId });
  },
  async listPlans(restaurantId: string) {
    return rpcData<PlanOption[]>('restaurant_list_plans', { p_restaurant_id: restaurantId });
  },
  async choosePlan(restaurantId: string, planCode: string, cycle: BillingCycle) {
    return rpcData<PlanSummary>('restaurant_choose_plan', { p_restaurant_id: restaurantId, p_plan_code: planCode, p_cycle: cycle });
  },
  async changePlan(restaurantId: string, planCode: string, cycle?: BillingCycle | null) {
    return rpcData<PlanSummary>('restaurant_change_plan', { p_restaurant_id: restaurantId, p_plan_code: planCode, p_cycle: cycle ?? null });
  },
  async cancelSubscription(restaurantId: string, reason: string) {
    return rpcData<PlanSummary>('restaurant_cancel_subscription', { p_restaurant_id: restaurantId, p_reason: reason });
  },

  async undoCancelSubscription(restaurantId: string) {
    return rpcData<PlanSummary>('restaurant_undo_cancel_subscription', { p_restaurant_id: restaurantId });
  },
  async listInvoices(restaurantId: string) {
    return rpcData<PlanInvoice[]>('restaurant_list_invoices', { p_restaurant_id: restaurantId });
  },
  async getCredits(restaurantId: string) {
    return rpcData<CreditsView>('restaurant_get_credits', { p_restaurant_id: restaurantId });
  },
  async getPlanLocks(restaurantId: string) {
    const data = await rpcData<unknown>('restaurant_get_plan_locks', { p_restaurant_id: restaurantId });
    return Array.isArray(data) ? (data as string[]) : [];
  },
  async notePlanPrompt(restaurantId: string) {
    await rpcData('restaurant_note_plan_prompt', { p_restaurant_id: restaurantId });
  },
  async getCreditIndex(restaurantId: string) {
    return rpcData('restaurant_get_credit_index', { p_restaurant_id: restaurantId });
  },
  async applyPromoCode(restaurantId: string, code: string) {
    return rpcData<PlanSummary>('restaurant_apply_promo_code', { p_restaurant_id: restaurantId, p_code: code });
  },

  async getPaymentStatement(restaurantId: string) {
    return rpcData<PaymentStatement>('restaurant_get_payment_statement', { p_restaurant_id: restaurantId });
  },

  async getCashSettings(restaurantId: string) {
    return rpcData<CashSettings>('restaurant_get_cash_settings', { p_restaurant_id: restaurantId });
  },

  async updateCashSettings(restaurantId, input) {
    return rpcData<CashSettings>('restaurant_update_cash_settings', {
      p_restaurant_id: restaurantId, p_opening_float_cents: input.openingFloatCents, p_sangria_suggest_cents: input.sangriaSuggestCents,
      p_day_turnover: input.dayTurnover, p_break_limit_cents: input.breakLimitCents ?? null,
    });
  },

  async getDayStatus(restaurantId: string) {
    return rpcData<DayStatus>('restaurant_get_day_status', { p_restaurant_id: restaurantId });
  },

  async closeOperationalDay(restaurantId: string, dayId?: string | null) {
    return rpcData('restaurant_close_operational_day', { p_restaurant_id: restaurantId, p_day_id: dayId ?? null });
  },

  async reviewCashBreak(sessionId: string, note: string) {
    return rpcData('restaurant_review_cash_break', { p_session_id: sessionId, p_note: note });
  },

  async getTipRules(restaurantId: string) {
    return rpcData<TipRules>('restaurant_get_tip_rules', { p_restaurant_id: restaurantId });
  },

  async updateTipRules(restaurantId, input) {
    return rpcData<TipRules>('restaurant_update_tip_rules', {
      p_restaurant_id: restaurantId, p_mode: input.mode, p_retention_bps: input.retentionBps, p_role_points: input.rolePoints,
    });
  },

  async setTaxRegime(restaurantId, regime) {
    return rpcData('restaurant_set_tax_regime', { p_restaurant_id: restaurantId, p_regime: regime });
  },

  async getMyCashInHand(restaurantId: string) {
    return rpcData<{ open: boolean; cents: number; since?: string }>('restaurant_my_cash_in_hand', { p_restaurant_id: restaurantId });
  },
  async getTeamCashInHand(restaurantId: string) {
    return rpcData<TeamCashInHand[]>('restaurant_cash_team_in_hand', { p_restaurant_id: restaurantId });
  },
  async settleStaffCash(restaurantId: string, staffId: string, deliveredCents: number, reason?: string | null) {
    return rpcData<{ settled: boolean; hasDifference: boolean }>('restaurant_settle_staff_cash', {
      p_restaurant_id: restaurantId, p_staff_id: staffId, p_delivered_cents: deliveredCents, p_reason: reason ?? null,
    });
  },
  async getCounterOrders(restaurantId: string) {
    return rpcData<CounterOrder[]>('restaurant_list_counter_orders', { p_restaurant_id: restaurantId });
  },
  async getManagerSummary(restaurantId: string) {
    return rpcData<ManagerSummary>('restaurant_manager_summary', { p_restaurant_id: restaurantId });
  },
  async getMyTips(restaurantId: string) {
    return rpcData<MyTip[]>('restaurant_my_tips', { p_restaurant_id: restaurantId });
  },

  async getRefundablePayments(restaurantId: string) {
    return rpcData<RefundablePayment[]>('restaurant_list_refundable_payments', { p_restaurant_id: restaurantId });
  },

  async requestRefund(paymentId: string, reason: string, amountCents?: number | null) {
    return rpcData('restaurant_request_refund', { p_transaction_id: paymentId, p_reason: reason, p_amount_cents: amountCents ?? null });
  },

  async requestBillReopen(tableSessionId: string, reason: string) {
    return rpcData('restaurant_request_bill_reopen', { p_table_session_id: tableSessionId, p_reason: reason });
  },

  async getChargePolicies(restaurantId: string) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_get_charge_policies', { p_restaurant_id: restaurantId });
    if (error) throw error;
    return (Array.isArray(data) ? data : []) as ChargePolicyRow[];
  },

  async updateChargePolicy(restaurantId, serviceModel, input) {
    const { data, error } = await (getSupabaseClient() as any).rpc('restaurant_update_charge_policy', {
      p_restaurant_id: restaurantId, p_service_model: serviceModel, p_fee_or_tip_mode: input.feeOrTipMode,
      p_service_fee_bps: input.serviceFeeBps ?? null, p_tip_presets_bps: input.tipPresetsBps ?? null,
      p_tip_default_bps: input.tipDefaultBps ?? null, p_split_modes: input.splitModes ?? null,
    });
    if (error) throw error;
    return data;
  },

  async recordPayment(orderId: string, paymentMethod: string, amount: number, tipAmount = 0, notes?: string) {
    // The server now dedupes on (order_id, idempotency_key) instead of
    // always minting a fresh key itself — but that protection only kicks in
    // if a caller retries with the SAME key. This adapter generates a new
    // key per call, so it protects a caller that already owns retry logic
    // (pass the same key on each attempt); it does not by itself make a
    // second, independent tap of "Pay" idempotent — that still needs a
    // disabled-while-submitting guard in the UI, same as the cash register
    // actions in OwnerHubScreen.
    const { data, error } = await getSupabaseClient().rpc('restaurant_record_payment', {
      p_order_id: orderId,
      p_payment_method: paymentMethod,
      p_amount: amount,
      p_tip_amount: tipAmount,
      p_notes: notes || null,
      p_idempotency_key: Crypto.randomUUID(),
    });
    if (error) throw error;
    return data;
  },

  async exportUserData() {
    const { data, error } = await getSupabaseClient().rpc('export_user_data');
    if (error) throw error;
    return data;
  },

  async requestAccountDeletion() {
    const { data, error } = await getSupabaseClient().rpc('request_account_deletion');
    if (error) throw error;
    return data;
  },

  async getBills(restaurantId?: string, status?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_bills', {
      p_restaurant_id: resolvedId,
      p_status: status || null,
    });
    if (error) throw error;
    return data;
  },

  async getGatewayConfig(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_gateway_config', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async calculateSplit(orderId: string, splitMode: string, parts = 2, percentages?: number[]) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_calculate_split', {
      p_order_id: orderId,
      p_split_mode: splitMode,
      p_parts: parts,
      p_percentages: percentages || null,
    });
    if (error) throw error;
    return data;
  },

  // ── Restaurant Profile ─────────────────────────────────────────────────────
  async getRestaurantProfile(restaurantId?: string) {
    const resolvedId = await resolveRestaurantId(restaurantId);
    const { data, error } = await getSupabaseClient().rpc('restaurant_get_profile', {
      p_restaurant_id: resolvedId,
    });
    if (error) throw error;
    return data;
  },

  async updateRestaurantProfile(restaurantId: string, patch: Record<string, unknown>) {
    const { data, error } = await getSupabaseClient().rpc('restaurant_update_profile', {
      p_restaurant_id: restaurantId,
      p_patch: patch,
    });
    if (error) throw error;
    return data;
  },

  async uploadRestaurantLogo(restaurantId: string, uri: string, contentType = 'image/jpeg') {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Não foi possível preparar a imagem selecionada.');
    const file = await response.arrayBuffer();
    const supabase = getSupabaseClient();
    const path = `${restaurantId}/logo`;
    const { error: uploadError } = await supabase.storage
      .from('restaurant-logos')
      .upload(path, file, { contentType, upsert: true, cacheControl: '3600' });
    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage.from('restaurant-logos').getPublicUrl(path);
    const logoUrl = `${publicData.publicUrl}?v=${Date.now()}`;
    await supabaseApiAdapter.updateRestaurantProfile(restaurantId, { logo_url: logoUrl });
    return logoUrl;
  },

  async uploadRestaurantBanner(restaurantId: string, uri: string, contentType = 'image/jpeg') {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Não foi possível preparar a imagem selecionada.');
    const file = await response.arrayBuffer();
    const supabase = getSupabaseClient();
    const path = `${restaurantId}/banner`;
    const { error: uploadError } = await supabase.storage
      .from('restaurant-logos')
      .upload(path, file, { contentType, upsert: true, cacheControl: '3600' });
    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage.from('restaurant-logos').getPublicUrl(path);
    const bannerUrl = `${publicData.publicUrl}?v=${Date.now()}`;
    await supabaseApiAdapter.updateRestaurantProfile(restaurantId, {
      banner_url: bannerUrl,
      cover_image_url: bannerUrl,
    });
    return bannerUrl;
  },

  async createMyRestaurant(input: {
    name: string;
    phone: string;
    email: string;
    city?: string;
    state?: string;
    address?: string;
    addressNumber?: string;
    addressComplement?: string;
    neighborhood?: string;
    zipCode?: string;
    serviceType: ServiceType;
    /** Gerada uma vez por tela de cadastro: reenviar (duplo toque, retry) não cria um segundo restaurante. */
    requestId?: string;
  }) {
    const { data, error } = await getSupabaseClient().rpc('create_my_restaurant', {
      p_name: input.name,
      p_phone: input.phone,
      p_email: input.email,
      p_city: input.city ?? 'São Paulo',
      p_state: input.state ?? 'SP',
      p_address: input.address ?? 'Endereço a definir',
      p_zip_code: input.zipCode ?? '00000-000',
      p_service_type: input.serviceType,
      p_request_id: input.requestId ?? Crypto.randomUUID(),
    });
    if (error) throw error;

    const restaurantId = data && typeof data === 'object' && 'id' in data ? String(data.id) : '';
    if (restaurantId) {
      const { data: updated, error: updateError } = await getSupabaseClient().rpc('restaurant_update_profile', {
        p_restaurant_id: restaurantId,
        p_patch: {
          address: input.address ?? 'Endereço a definir',
          address_number: input.addressNumber ?? '',
          address_complement: input.addressComplement ?? '',
          neighborhood: input.neighborhood ?? '',
          zip_code: input.zipCode ?? '00000-000',
          city: input.city ?? 'São Paulo',
          state: input.state ?? 'SP',
        },
      });
      if (updateError) throw updateError;
      return updated;
    }

    return data;
  },

  // ── Customer Discovery ──────────────────────────────────────────────────────
  async getRestaurantsList(filters) {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('restaurants')
      .select(
        'id, name, description, cuisine_types, logo_url, banner_url, rating, total_reviews, average_ticket, address, city, state, lat, lng, opening_hours, service_type',
      )
      .eq('is_active', true)
      .order('rating', { ascending: false });

    if (filters?.search) {
      query = query.ilike('name', `%${filters.search}%`);
    }
    if (filters?.cuisine_type) {
      query = query.contains('cuisine_types', [filters.cuisine_type]);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  },

  async getRestaurantDetail(id: string) {
    const { data, error } = await getSupabaseClient()
      .from('restaurants')
      .select('*')
      .eq('id', id)
      .eq('is_active', true)
      .single();
    if (error) throw error;
    return data;
  },

  async getPublicMenu(restaurantId: string) {
    const supabase = getSupabaseClient();
    const [categoriesRes, itemsRes] = await Promise.all([
      supabase
        .from('menu_categories')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .order('display_order', { ascending: true }),
      supabase
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('is_available', true)
        .order('display_order', { ascending: true }),
    ]);
    if (categoriesRes.error) throw categoriesRes.error;
    if (itemsRes.error) throw itemsRes.error;
    // F2-1: o preço vem dos centavos; os reais da tabela saem na fase B.
    const items = (itemsRes.data ?? []).map((row: any) => ({
      ...row,
      price: row.price_cents == null ? row.price : row.price_cents / 100,
      original_price: row.original_price_cents == null ? row.original_price : row.original_price_cents / 100,
    }));
    return { categories: categoriesRes.data ?? [], items };
  },

  // ── Customer table session / waitlist / service calls ─────────────────────────
  async joinWaitlist(restaurantId: string, partySize: number, preference = 'qualquer', hasKids = false) {
    const { data, error } = await getSupabaseClient().rpc('customer_join_waitlist', {
      p_restaurant_id: restaurantId,
      p_party_size: partySize,
      p_preference: preference,
      p_has_kids: hasKids,
    });
    if (error) throw error;
    return data;
  },

  async updateWaitlist(entryId: string, action: 'cancel' | 'arrive') {
    const { data, error } = await getSupabaseClient().rpc('customer_update_waitlist', {
      p_entry_id: entryId,
      p_action: action,
    });
    if (error) throw error;
    return data;
  },

  async callWaiterForTable(restaurantId: string, tableId: string, message?: string) {
    const { data, error } = await getSupabaseClient().rpc('customer_call_waiter', {
      p_restaurant_id: restaurantId,
      p_table_id: tableId,
      p_message: message ?? null,
    });
    if (error) throw error;
    return data;
  },

  async createCustomerReservation(
    restaurantId: string,
    reservationTime: string,
    partySize: number,
    specialRequests?: string,
  ) {
    const { data, error } = await getSupabaseClient().rpc('customer_create_reservation', {
      p_restaurant_id: restaurantId,
      p_reservation_time: reservationTime,
      p_party_size: partySize,
      p_special_requests: specialRequests ?? null,
    });
    if (error) throw error;
    return data;
  },

  async acceptReservationInviteByToken(token: string) {
    const { data, error } = await getSupabaseClient().rpc('customer_accept_reservation_invite', {
      p_token: token,
    });
    if (error) throw error;
    return data as string;
  },
};

// QA PAG-02: carteira de cartões. Número e CVV vão à Edge Function payments-cards, que só repassa ao Asaas.
// Erros saem com `code` (card_invalid, holder_invalid, card_not_found, payments_unavailable…) e `providerMessage`.
export interface SavedCardInput { holderName: string; number: string; expiryMonth: string; expiryYear: string; ccv: string }
export interface SavedCardHolder { cpf: string; postalCode: string; addressNumber: string; phone: string }
export interface SavedCard { id: string; brand: string | null; last4: string; expMonth: number | null; expYear: number | null; isDefault: boolean }

export async function addSavedCard(restaurantId: string, card: SavedCardInput, holder: SavedCardHolder): Promise<SavedCard> {
  const data = await invokeCardsFunction('payments-cards', { action: 'add', restaurantId, card, holder });
  return data.card as SavedCard;
}
export async function removeSavedCard(cardId: string): Promise<void> {
  await invokeCardsFunction('payments-cards', { action: 'remove', cardId });
}
export async function setDefaultSavedCard(cardId: string): Promise<void> {
  await invokeCardsFunction('payments-cards', { action: 'set_default', cardId });
}
async function invokeCardsFunction(fn: string, body: Record<string, unknown>) {
  const { data, error } = await getSupabaseClient().functions.invoke(fn, { body });
  if (!error) return data;
  const context = (error as { context?: unknown }).context;
  const json = context && typeof context === 'object' && 'json' in context ? (context as { json?: () => Promise<unknown> }).json : undefined;
  const failure = typeof json === 'function' ? await json.call(context).catch(() => null) as { error?: string; message?: string | null } | null : null;
  throw Object.assign(new Error(failure?.message ?? failure?.error ?? error.message), { code: failure?.error, providerMessage: failure?.message ?? null });
}
