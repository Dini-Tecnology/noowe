import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';
import { userErrorMessage } from '@okinawa/shared/utils/user-error-message';
import { useRestaurantRole } from '../../../contexts/RestaurantRoleContext';
import { V2Shell } from '../shared/V2Shell';

type AuditRow = Awaited<ReturnType<typeof supabaseApiAdapter.listAuditLogs>>[number];

/** Nome legível das ações sensíveis (invariante 8). O que não estiver aqui aparece como veio. */
const ACTION_LABEL: Record<string, string> = {
  'order_item.cancelled': 'Item cancelado',
  'order_item.cancel_requested': 'Pedido de cancelamento',
  'approval.approved': 'Aprovação',
  'bill.fee_waived': 'Taxa de serviço retirada',
  'quick_order.partial_refund': 'Estorno parcial',
  'order.allergy_confirmed': 'Alergia conferida',
  'order.placed_by_staff': 'Pedido lançado pela equipe',
  'staff.deactivated': 'Funcionário desativado',
  'plan.cancel_requested': 'Assinatura cancelada',
  'plan.cancel_undone': 'Cancelamento desfeito',
  'capacity_request.created': 'Exceção de lotação',
};

/** P2-4: o Dono vê quem fez o quê, quando e por quê, nos últimos 90 dias. */
export default function AuditScreen() {
  const colors = useColors();
  const { restaurantId } = useRestaurantRole();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    try { setRows(await supabaseApiAdapter.listAuditLogs(restaurantId, 90)); setError(null); } catch (err) {
      setError(userErrorMessage(err, 'Não foi possível carregar a auditoria.'));
    }
  }, [restaurantId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: o estado muda depois da resposta
  useEffect(() => { void load(); }, [load]);

  return (
    <V2Shell title="Auditoria" subtitle="Últimos 90 dias" showBack>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} />}>
        {error ? <Text style={{ color: '#EF4444', textAlign: 'center', marginTop: 16 }}>{error}</Text> : null}
        {!error && rows.length === 0 ? <Text style={{ color: colors.foregroundSecondary, textAlign: 'center', marginTop: 16 }}>Nada registrado no período.</Text> : null}
        {rows.map((row) => (
          <View key={row.id} style={{ paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
            <Text style={{ fontWeight: '700', color: colors.foreground }}>{ACTION_LABEL[row.action] ?? row.action}</Text>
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
