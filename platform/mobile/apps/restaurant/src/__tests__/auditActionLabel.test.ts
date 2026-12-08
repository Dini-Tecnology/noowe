/** P2-4: a Auditoria do Dono mostra o nome da ação, não o código gravado no banco. */
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => ({}) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: {} }));
jest.mock('../contexts/RestaurantRoleContext', () => ({ useRestaurantRole: () => ({}) }));
jest.mock('../screens/v2/shared/V2Shell', () => ({ V2Shell: () => null }));

import { auditActionLabel } from '../screens/v2/config/AuditScreen';

test('ações gravadas pelo banco viram texto legível', () => {
  expect(auditActionLabel('fiscal.emission_blocked')).toBe('Nota fiscal bloqueada');
  expect(auditActionLabel('cash.outside_register')).toBe('Dinheiro sem caixa aberto');
  expect(auditActionLabel('table_session.closed_manual')).toBe('Mesa encerrada pela equipe');
  expect(auditActionLabel('quick_order.stale_refund')).toBe('Pedido estornado por falta de baixa');
});

test('ação ainda sem nome não aparece com ponto nem sublinhado', () => {
  expect(auditActionLabel('novo.tipo_de_acao')).toBe('novo tipo de acao');
});

test('F11: ações que apareceram crus no reteste têm nome', () => {
  expect(auditActionLabel('quick_order.not_picked_up')).toBe('Pedido não retirado');
  expect(auditActionLabel('bill.left_unpaid')).toBe('Saiu da mesa sem pagar');
  expect(auditActionLabel('order_item.returned_to_station')).toBe('Item devolvido à estação');
  expect(auditActionLabel('refund_requeued')).toBe('Estorno reenviado');
});
