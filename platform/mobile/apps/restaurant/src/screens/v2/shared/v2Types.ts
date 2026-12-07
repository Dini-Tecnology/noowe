import { itemStatusLabel, orderStatusLabel as sharedOrderStatusLabel } from '@okinawa/shared/utils/status-label';
import type { KdsItemState } from './kdsItems';
import { V2Tone } from './v2Theme';

export type OrderStatus = 'new' | 'preparing' | 'ready';
export type KdsStatus = 'queue' | 'preparing' | 'ready';
export type OrderFilter = 'all' | OrderStatus;
export type KdsFilter = KdsStatus;

export interface TabOrder {
  id: string;
  table: string;
  items: string[];
  total: number;
  time: string;
  status: OrderStatus;
  /** Real backend status (pending/confirmed/preparing/ready/…), before collapsing to OrderStatus. */
  rawStatus: string;
  /** `pickup` = pedido de retirada (Quick Service): vai pelo painel Quick, não pelas ações de salão. */
  orderType?: string | null;
  customerName?: string;
  notes?: string;
  createdAt?: string;
}

/** F16: o card da Central de Aprovações mostra a mesa e os itens do pedido a cancelar, não só "Conta Mesa 2". */
export function cancellationItemName(order: Pick<TabOrder, 'table' | 'items'>): string {
  return order.items.length ? `${order.table} · ${order.items.join(', ')}` : `Conta ${order.table}`;
}

export interface HubOrder {
  table: string;
  name: string;
  avatar: string;
  items: string;
  value: string;
  time: string;
  status: string;
  action: string;
}

export interface KdsOrder {
  id: string;
  itemIds: string[];
  /** Estado de cada item do card: "marcar pronto" anda só os passos que faltam em cada um. */
  itemStates: KdsItemState[];
  table: string;
  meta: string;
  status: KdsStatus;
  items: [string, string][];
  total?: number;
  time?: string;
  customerName?: string;
}

export interface RestaurantProfile {
  name: string;
  cnpj: string;
  address: string;
  phone: string;
  email: string;
}

export interface BusinessHour {
  day: string;
  open: boolean;
  start: string;
  end: string;
}

export interface NotificationPrefs {
  newOrders: boolean;
  kitchen: boolean;
  reservations: boolean;
  payments: boolean;
  sound: boolean;
}

export interface PaymentMethods {
  pix: boolean;
  creditCard: boolean;
  debitCard: boolean;
  cash: boolean;
  applePay: boolean;
  googlePay: boolean;
  tapToPay: boolean;
  pixKey: string;
  feePercent: number;
  serviceFeeEnabled: boolean;
  tipsEnabled: boolean;
  tipOptions: number[];
  tipAllowCustom: boolean;
  splitIndividual: boolean;
  splitEqual: boolean;
  splitByItem: boolean;
  splitFixed: boolean;
}

export interface KitchenBarKdsPrefs {
  kdsScreens: number;
  defaultPrepMinutes: number;
  autoRouting: boolean;
  priorityAlerts: boolean;
  fireOrderEnabled: boolean;
  batchCooking: boolean;
}

export interface MarketplaceFeatures {
  loyalty: boolean;
  events: boolean;
  happyHour: boolean;
  aiRecommendations: boolean;
  vip: boolean;
  experiencePackages: boolean;
  smartReviews: boolean;
  advancedAnalytics: boolean;
}

export interface CustomerExperiencePrefs {
  onlineReservations: boolean;
  waitlist: boolean;
  eventReservations: boolean;
  tableService: boolean;
  qrOrdering: boolean;
  counterService: boolean;
  selfService: boolean;
  smartAllocation: boolean;
  postVisitFeedback: boolean;
  maxAdvanceDays: number;
  toleranceMinutes: number;
  requireDeposit: boolean;
  journeyDiscovery: boolean;
  journeyReservation: boolean;
  journeyArrival: boolean;
  journeyMenu: boolean;
  journeyOrder: boolean;
  journeyTracking: boolean;
  journeyConsumption: boolean;
  journeyBill: boolean;
  journeyPayment: boolean;
  journeyPostVisit: boolean;
}

export function hubStatusTone(status: string): V2Tone {
  if (status === 'Confirmado') return 'info';
  if (status === 'Pendente') return 'warning';
  return 'info';
}

export function orderStatusLabel(status: OrderStatus): string {
  return sharedOrderStatusLabel(status === 'new' ? 'pending' : status);
}

export function orderStatusTone(status: OrderStatus): V2Tone {
  const map: Record<OrderStatus, V2Tone> = {
    new: 'warning',
    preparing: 'info',
    ready: 'success',
  };
  return map[status];
}

export function rawOrderStatusLabel(status: string): string {
  return sharedOrderStatusLabel(status);
}

export function rawOrderStatusTone(status: string): V2Tone {
  if (status === 'ready' || status === 'delivered' || status === 'completed') return 'success';
  if (status === 'cancelled') return 'danger';
  if (status === 'pending' || status === 'preparing' || status === 'open_for_additions') return 'warning';
  return 'info';
}

export function kdsStatusLabel(status: KdsStatus): string {
  return itemStatusLabel(status === 'queue' ? 'pending' : status);
}

export function kdsStatusTone(status: KdsStatus): V2Tone {
  const map: Record<KdsStatus, V2Tone> = {
    queue: 'warning',
    preparing: 'info',
    ready: 'success',
  };
  return map[status];
}
