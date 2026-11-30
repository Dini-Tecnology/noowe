import React, { useMemo, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { Info } from 'lucide-react-native';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { itemStatusLabel } from '@okinawa/shared/utils/status-label';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';
import { V2Shell } from './shared/V2Shell';
import { V2_TONE } from './shared/v2Theme';
import { V2StatusBadge } from './shared/V2StatusBadge';
import { V2ConfirmDialog } from './shared/V2ConfirmDialog';
import { V2DetailDialog } from './shared/V2DetailDialog';
import { useKdsOrders } from './shared/useRestaurantOperations';
import { advanceItems } from './shared/kdsItems';
import { CancelItemLink, useCancelKdsItem } from './shared/cancelKdsItem';
import { kdsStatusLabel, kdsStatusTone } from './shared/v2Types';
import type { KdsFilter, KdsOrder } from './shared/v2Types';

const FILTER_TABS: { key: KdsFilter; label: string }[] = [
  { key: 'queue', label: itemStatusLabel('pending') },
  { key: 'preparing', label: itemStatusLabel('preparing') },
  { key: 'ready', label: 'Prontos' },
];

export default function KitchenDisplayScreen() {
  const colors = useColors();
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<KdsFilter>('preparing');
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [detailOrder, setDetailOrder] = useState<KdsOrder | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: orders, loading, error, refresh } = useKdsOrders('kitchen');
  const cancelItem = useCancelKdsItem(refresh);

  const counts = useMemo(() => ({
    queue: orders.filter((o) => o.status === 'queue').length,
    preparing: orders.filter((o) => o.status === 'preparing').length,
    ready: orders.filter((o) => o.status === 'ready').length,
  }), [orders]);

  const filteredOrders = useMemo(
    () => orders.filter((o) => o.status === activeTab),
    [orders, activeTab],
  );

  const handleConfirm = async () => {
    if (!pendingAction) return;
    setIsSubmitting(true);
    try {
      const order = orders.find((item) => item.id === pendingAction);
      if (!order) return;
      await advanceItems(supabaseApiAdapter, order.itemStates, 'ready');
      await refresh();
      setPendingAction(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingOrder = pendingAction ? orders.find((o) => o.id === pendingAction) : null;

  return (
    <V2Shell title="KDS Cozinha" subtitle="Kitchen Display System" showBack onRefresh={refresh}
      headerRight={(
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Abrir expedição" onPress={() => navigation.navigate('Expedition' as never)}>
          <Text style={{ fontWeight: '700', color: colors.primary }}>Expedição</Text>
        </TouchableOpacity>
      )}>
      <View style={styles.stats}>
        {FILTER_TABS.map((tab) => {
          const tone = tab.key === 'queue' ? 'warning' : tab.key === 'preparing' ? 'info' : 'success';
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.7}
              onPress={() => setActiveTab(tab.key)}
              style={[
                styles.stat,
                {
                  backgroundColor: isActive ? `${colors.primary}10` : colors.card,
                  borderColor: isActive ? colors.primary : colors.border,
                  borderWidth: isActive ? 2 : 1,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: V2_TONE[tone].text, backgroundColor: V2_TONE[tone].bg }]}>
                {counts[tab.key]}
              </Text>
              <Text style={{ fontSize: 12, color: colors.foregroundSecondary }}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <StateCard message="Carregando KDS..." />
      ) : error ? (
        <StateCard message={error} actionLabel="Tentar novamente" onAction={refresh} />
      ) : filteredOrders.length === 0 ? (
        <StateCard message="Nenhum item nesta etapa." />
      ) : null}

      {filteredOrders.map((order) => (
        <View key={order.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: colors.foreground }}>{order.table}</Text>
              <Text style={{ fontSize: 12, color: colors.foregroundSecondary }}>{order.meta}</Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={() => setDetailOrder(order)}
                style={[styles.detailBtn, { backgroundColor: colors.backgroundSecondary }]}
              >
                <Info size={16} color={colors.foregroundSecondary} />
              </TouchableOpacity>
              <V2StatusBadge label={kdsStatusLabel(order.status)} tone={kdsStatusTone(order.status)} />
            </View>
          </View>
          {order.items.map(([name, time], i) => (
            <View key={order.itemIds[i] ?? name} style={styles.itemRow}>
              <Text style={{ color: colors.foreground, fontSize: 13, flex: 1 }}>{name}</Text>
              <View style={styles.itemSide}>
                <Text style={{ color: colors.foregroundSecondary, fontSize: 12 }}>{time}</Text>
                {order.status !== 'ready' && order.itemStates[i]?.status === 'ready' && (
                  <Text style={{ color: V2_TONE.success.text, fontSize: 12, fontWeight: '700' }}>Pronto</Text>
                )}
                <CancelItemLink name={name} status={order.itemStates[i]?.status ?? ''} onPress={() => cancelItem.request(order.itemIds[i], name)} />
              </View>
            </View>
          ))}
          {order.status !== 'ready' && (
            <TouchableOpacity
              style={[styles.action, { backgroundColor: '#22C55E' }]}
              onPress={() => setPendingAction(order.id)}
            >
              <Text style={{ color: '#FFF', fontWeight: '700' }}>Marcar pronto</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}

      <V2ConfirmDialog
        visible={!!pendingAction}
        title="Marcar como pronto"
        message={pendingOrder ? `Marcar pedido da ${pendingOrder.table} como pronto?` : ''}
        confirmLabel={isSubmitting ? 'Salvando...' : 'Marcar pronto'}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setPendingAction(null)}
      />

      {cancelItem.dialog}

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
          <Text style={{ color: '#FFF', fontWeight: '700' }}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  stat: { flex: 1, borderRadius: 14, padding: 12 },
  statValue: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, fontWeight: '700', fontSize: 14, overflow: 'hidden' },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  headerActions: { alignItems: 'flex-end', gap: 8 },
  detailBtn: { padding: 6, borderRadius: 8 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, gap: 8 },
  itemSide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  action: { marginTop: 12, backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  stateCard: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 12, alignItems: 'center', gap: 10 },
  retryBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
});
