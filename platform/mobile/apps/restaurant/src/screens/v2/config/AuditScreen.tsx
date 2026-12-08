import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';
import { userErrorMessage } from '@okinawa/shared/utils/user-error-message';
import { useRestaurantRole } from '../../../contexts/RestaurantRoleContext';
import { V2Shell } from '../shared/V2Shell';

type AuditRow = Awaited<ReturnType<typeof supabaseApiAdapter.listAuditLogs>>[number];

/** Nome legível das ações sensíveis (invariante 8): todas as que o banco grava em `audit_logs`. */
export const ACTION_LABEL: Record<string, string> = {
  'order_item.cancelled': 'Item cancelado',
  'order_item.cancel_requested': 'Pedido de cancelamento',
  'order.cancelled': 'Pedido cancelado',
  'order.allergy_confirmed': 'Alergia conferida',
  'order.placed_by_staff': 'Pedido lançado pela equipe',
  'approval.approved': 'Aprovação concedida',
  'approval.rejected': 'Aprovação recusada',
  'bill.fee_waived': 'Taxa de serviço retirada',
  'bill.reopened': 'Conta reaberta',
  'bill.reopened_paid': 'Conta paga reaberta',
  'bill.share_abandoned': 'Parte da conta abandonada',
  'table_session.closed_manual': 'Mesa encerrada pela equipe',
  'session.manual_close': 'Mesa encerrada pela equipe',
  'table_session.participant_joined': 'Pessoa entrou na mesa',
  'table_session.moved': 'Mesa trocada',
  'table.merged': 'Mesas juntadas',
  'table.unmerged': 'Mesas separadas',
  'capacity_request.created': 'Exceção de lotação',
  'capacity_request.approved': 'Lotação aprovada',
  'capacity_request.rejected': 'Lotação recusada',
  'quick_order.partial_refund': 'Estorno parcial',
  'quick_order.customer_cancel': 'Pedido cancelado pelo cliente',
  'quick_order.restaurant_cancel': 'Pedido cancelado pelo restaurante',
  'quick_order.closed_refund': 'Pedido encerrado com estorno',
  'quick_order.accept_timeout': 'Pedido não aceito a tempo',
  'quick_order.pix_expired': 'Pix expirado',
  'quick_order.unpaid_expired': 'Pedido sem pagamento no prazo',
  'quick_order.stale_refund': 'Pedido estornado por falta de baixa',
  'quick_service.policy_update': 'Regras do balcão alteradas',
  'payment.refund_enqueued': 'Estorno solicitado',
  'payment.refund_failed': 'Estorno falhou',
  'payment.refund_retried': 'Estorno reenviado pela gerência',
  'payment_account_started': 'Conta de recebimento iniciada',
  'payment_account_created': 'Conta de recebimento criada',
  'payment_account_status_changed': 'Conta de recebimento mudou de situação',
  'cash.opened': 'Caixa aberto',
  'cash.closed': 'Caixa fechado',
  'cash.sangria': 'Sangria',
  'cash.reforco': 'Reforço de caixa',
  'cash.outside_register': 'Dinheiro sem caixa aberto',
  'cash.before_opening_attached': 'Dinheiro anexado à abertura',
  'cash.staff_settled': 'Acerto com funcionário',
  'cash.settings_changed': 'Regras do caixa alteradas',
  'day.closed': 'Dia fechado',
  'fiscal.emission_blocked': 'Nota fiscal bloqueada',
  'fiscal.emission_rejected': 'Nota fiscal rejeitada',
  'fiscal.emission_retry': 'Nota fiscal reenviada',
  'fiscal.refund_review': 'Nota de estorno para revisar',
  'staff.deactivated': 'Funcionário desativado',
  'staff_role_granted': 'Papel concedido',
  'staff_role_revoked': 'Papel retirado',
  'staff_primary_changed': 'Papel principal trocado',
  'staff_receptionist_changed': 'Recepção alterada',
  'staff_invite_created': 'Convite de equipe criado',
  'staff_invite_accepted': 'Convite de equipe aceito',
  'owner_granted': 'Dono adicionado',
  'plan.chosen': 'Plano escolhido',
  'plan.changed': 'Plano trocado',
  'plan.cancel_requested': 'Assinatura cancelada',
  'plan.cancel_undone': 'Cancelamento desfeito',
  'coupon.saved': 'Cupom criado',
  'coupon.changed': 'Cupom alterado',
  'restaurant.vouchers_changed': 'Vales aceitos alterados',
  'config.charge_policy_changed': 'Regra de cobrança alterada',
  'room_policy.updated': 'Regras do salão alteradas',
  'service_call.resolved': 'Chamado resolvido',
  'reservation.completed': 'Reserva concluída',
  'engine.stale_cleanup': 'Limpeza automática',
  'dev_skip_prep': 'Atalho de teste',
  'quick_order.not_picked_up': 'Pedido não retirado',
  'order.cancel_requested': 'Pedido de cancelamento do pedido',
  'bill.left_unpaid': 'Saiu da mesa sem pagar',
  'bill.part_moved_to_host': 'Parte de quem saiu passou ao titular',
  'payment.refund_awaiting_balance': 'Estorno aguardando saldo',
  'fiscal.discarded_after_refund': 'Nota descartada após estorno',
  'order_item.returned_to_station': 'Item devolvido à estação',
  refund_requeued: 'Estorno reenviado',
};

/** Ação nova que ainda não tem nome aqui aparece legível, sem pontos nem sublinhados. */
export function auditActionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action.replace(/[._]+/g, ' ');
}

/** P2-4: o Dono vê quem fez o quê, quando e por quê, nos últimos 90 dias. */
export default function AuditScreen() {
  const colors = useColors();
  const { restaurantId } = useRestaurantRole();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    try { setRows(await supabaseApiAdapter.listAuditLogs(restaurantId, 90)); setError(null); } catch (err) {
      setError(userErrorMessage(err, 'Não foi possível carregar a auditoria.'));
    } finally { setLoaded(true); }
  }, [restaurantId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: o estado muda depois da resposta
  useEffect(() => { void load(); }, [load]);

  return (
    <V2Shell title="Auditoria" subtitle="Últimos 90 dias" showBack>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} />}>
        {error ? <Text style={{ color: '#EF4444', textAlign: 'center', marginTop: 16 }}>{error}</Text> : null}
        {!error && !loaded ? <Text style={{ color: colors.foregroundSecondary, textAlign: 'center', marginTop: 16 }}>Carregando…</Text> : null}
        {!error && loaded && rows.length === 0 ? <Text style={{ color: colors.foregroundSecondary, textAlign: 'center', marginTop: 16 }}>Nada registrado no período.</Text> : null}
        {rows.map((row) => (
          <View key={row.id} style={{ paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
            <Text style={{ fontWeight: '700', color: colors.foreground }}>{auditActionLabel(row.action)}</Text>
            <Text style={{ fontSize: 12, color: colors.foregroundSecondary }}>
              {new Date(row.at).toLocaleString('pt-BR')} · {row.who}
            </Text>
            {row.reason ? <Text style={{ fontSize: 13, color: colors.foreground }}>{row.reason}</Text> : null}
          </View>
        ))}
      </ScrollView>
    </V2Shell>
  );
}
