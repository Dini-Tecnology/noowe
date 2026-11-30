import React, { useMemo, useState } from 'react';
import { Alert, View, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Text } from 'react-native-paper';
import { Clock, Check, Truck, X, Info, Play } from 'lucide-react-native';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import ApiService from '@okinawa/shared/services/api';
import { userErrorMessage } from '@okinawa/shared/utils/user-error-message';
import { orderStatusLabel } from '@okinawa/shared/utils/status-label';
import { V2Shell } from './shared/V2Shell';
import { V2ConfirmDialog } from './shared/V2ConfirmDialog';
import { V2DetailDialog } from './shared/V2DetailDialog';
import { customerDisplayName, useRestaurantOrders } from './shared/useRestaurantOperations';
import type { TabOrder } from './shared/v2Types';

type OrdersTab = 'all' | 'new' | 'preparing' | 'ready' | 'delivered';

type PendingAction = {
  orderId: string;
  action: 'cancel' | 'deliver';
};

const FILTER_TABS: { key: OrdersTab; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'new', label: orderStatusLabel('pending') },
  { key: 'preparing', label: orderStatusLabel('preparing') },
  { key: 'ready', label: 'Prontos' },
  { key: 'delivered', label: 'Entregues' },
];

const ACTION_MESSAGES: Record<PendingAction['action'], { title: string; message: string; destructive?: boolean; confirmLabel: string }> = {
  cancel: { title: 'Cancelar pedido', message: 'Deseja cancelar este pedido?', destructive: true, confirmLabel: 'Cancelar pedido' },
  deliver: { title: 'Confirmar entrega', message: 'Confirmar que o pedido foi entregue ao cliente?', confirmLabel: 'Confirmar entrega' },
};

export default function OrdersScreen() {
  const colors = useColors();
  const navigation = useNavigation<any>();
  const [activeTab, setActiveTab] = useState<OrdersTab>('all');
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [detailOrder, setDetailOrder] = useState<TabOrder | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reason, setReason] = useState('');
  const { data: orders, loading, error, refresh } = useRestaurantOrders({ includeDelivered: true });

  const filteredOrders = useMemo(() => {
    if (activeTab === 'all') return orders;
    if (activeTab === 'new') return orders.filter((order) => order.rawStatus === 'pending' || order.rawStatus === 'confirmed');
    if (activeTab === 'preparing') return orders.filter((order) => order.rawStatus === 'preparing' || order.rawStatus === 'open_for_additions');
    return orders.filter((order) => order.rawStatus === activeTab);
  }, [orders, activeTab]);

  const handleConfirm = async () => {
    if (!pendingAction) return;
    const { orderId, action } = pendingAction;

    setIsSubmitting(true);
    try {
      if (action === 'cancel') {
        if (!reason.trim()) return;
        const result = (await ApiService.updateOrderStatus(orderId, 'cancelled', undefined, reason.trim())) as
          { pendingApproval?: boolean } | null;
        // MX-24: quem está na comanda como cliente não cancela sozinho.
        if (result?.pendingApproval) {
          Alert.alert('Enviado para aprovação', 'Você está nesta comanda. O Gerente ou o Dono precisa aprovar o cancelamento.');
        }
      } else {
        await ApiService.updateOrderStatus(orderId, 'delivered');
      }
      await refresh();
      setPendingAction(null);
    } catch (err) {
      Alert.alert('Não foi possível concluir', userErrorMessage(err, 'Tente novamente.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingOrder = pendingAction ? orders.find((o) => o.id === pendingAction.orderId) : null;
  const dialogConfig = pendingAction ? ACTION_MESSAGES[pendingAction.action] : null;

  return (
    <V2Shell title="Pedidos" subtitle="Gestão em tempo real" showBack onRefresh={refresh}>
      <View style={styles.filters}>
        {FILTER_TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            activeOpacity={0.7}
            onPress={() => setActiveTab(tab.key)}
            style={[
              styles.chip,
              { backgroundColor: activeTab === tab.key ? colors.primary : colors.backgroundSecondary },
            ]}
          >
            <Text
              style={{
                color: activeTab === tab.key ? '#FFF' : colors.foregroundSecondary,
                fontSize: 12,
                fontWeight: '600',
              }}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <StateCard message="Carregando pedidos..." />
      ) : error ? (
        <StateCard message={error} actionLabel="Tentar novamente" onAction={refresh} />
      ) : filteredOrders.length === 0 ? (
        <StateCard message="Nenhum pedido nesta fila." />
      ) : null}

      {filteredOrders.map((order) => (
        <View
          key={order.id}
          style={[
            styles.card,
            {
              borderColor: order.status === 'new' ? colors.primary : order.status === 'ready' ? '#22C55E' : colors.border,
              backgroundColor: colors.card,
            },
          ]}
        >
          <View style={styles.row}>
            <View style={styles.tableAvatar}>
              <Text numberOfLines={2} adjustsFontSizeToFit style={styles.tableAvatarText}>{order.table.replace('Mesa ', '')}</Text>
            </View>
            <View style={styles.customerBlock}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: colors.foreground }}>
                {customerDisplayName(order.customerName)}
              </Text>
              <Text style={{ color: colors.foregroundSecondary, fontSize: 12 }}>{order.table}</Text>
            </View>
            <View style={styles.timeRow}>
              <Clock size={14} color={colors.foregroundSecondary} />
              <Text style={{ color: colors.foregroundSecondary, fontSize: 12 }}>{order.time}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setDetailOrder(order)}
              style={[styles.infoBtn, { backgroundColor: colors.backgroundSecondary }]}
            >
              <Info size={16} color={colors.foregroundSecondary} />
            </TouchableOpacity>
          </View>
          {order.items.map((item) => (
            <Text key={item} style={{ color: colors.foregroundSecondary, fontSize: 13 }}>{item}</Text>
          ))}
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Text style={{ fontWeight: '700', color: colors.primary }}>R$ {order.total.toFixed(2).replace('.', ',')}</Text>
            {order.orderType === 'pickup' && (
              // Pedido de retirada: aceite, conferência, retirada por código e estorno vivem no painel Quick.
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('QuickOrders')}
                accessibilityRole="button"
                accessibilityLabel="Abrir painel de pedidos Quick"
              >
                <Play size={16} color="#FFF" />
                <Text style={styles.btnText}>Abrir painel Quick</Text>
              </TouchableOpacity>
            )}
            {order.orderType !== 'pickup' && (order.rawStatus === 'pending' || order.rawStatus === 'confirmed') && (
              <TouchableOpacity
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel={`Cancelar pedido ${order.table}`}
                onPress={() => { setReason(''); setPendingAction({ orderId: order.id, action: 'cancel' }); }}
              >
                <X size={18} color="#EF4444" />
              </TouchableOpacity>
            )}
            {order.orderType !== 'pickup' && order.rawStatus === 'ready' && (
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: '#8B5CF6' }]}
                onPress={() => setPendingAction({ orderId: order.id, action: 'deliver' })}
              >
                <Truck size={16} color="#FFF" />
                <Text style={styles.btnText}>Entregar</Text>
              </TouchableOpacity>
            )}
            {order.rawStatus === 'delivered' && (
              <View style={styles.deliveredBadge}>
                <Check size={14} color="#15803D" />
                <Text style={styles.deliveredBadgeText}>{orderStatusLabel('delivered')}</Text>
              </View>
            )}
          </View>
        </View>
      ))}

      <V2ConfirmDialog
        visible={!!pendingAction}
        title={dialogConfig?.title ?? ''}
        message={dialogConfig?.message ?? ''}
        confirmLabel={isSubmitting ? 'Salvando...' : dialogConfig?.confirmLabel}
        destructive={dialogConfig?.destructive}
        reasonLabel={pendingAction?.action === 'cancel' ? 'Motivo do cancelamento' : undefined}
        reason={reason}
        onReasonChange={setReason}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setPendingAction(null)}
      />

      <V2DetailDialog
        visible={!!detailOrder}
        order={detailOrder}
        onClose={() => setDetailOrder(null)}
      />
    </V2Shell>
  );
}

function StateCard({ message, actionLabel, onAction }: { message: string; actionLabel?: string; onAction?: () => void }) {
  const colors = useColors();
  return (
    <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={{ color: colors.foregroundSecondary, textAlign: 'center' }}>{message}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} style={[styles.retryBtn, { backgroundColor: colors.primary }]}>
          <Text style={styles.btnText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  card: { borderWidth: 2, borderRadius: 16, padding: 16, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
  tableAvatar: { width: 42, height: 42, paddingHorizontal: 3, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FEF2F2' },
  tableAvatarText: { textAlign: 'center', color: '#FF5A3D', fontWeight: '800', fontSize: 15 },
  customerBlock: { flex: 1, minWidth: 120 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' },
  infoBtn: { padding: 6, borderRadius: 8 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { padding: 8, borderRadius: 12, backgroundColor: '#FEE2E2' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  btnText: { color: '#FFF', fontWeight: '600', fontSize: 13 },
  deliveredBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#DCFCE7' },
  deliveredBadgeText: { color: '#15803D', fontWeight: '700', fontSize: 12 },
  stateCard: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 12, alignItems: 'center', gap: 10 },
  retryBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
});
