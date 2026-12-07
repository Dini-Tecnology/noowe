import React from 'react';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { isCounterJourney } from '@okinawa/shared/config/service-types';
import customerBackend from '../services/customer-backend';

/** F36: pedido do balcão criado e ainda sem pagamento fica à vista, com atalho para retomar na tela do pedido. */
export function PendingQuickOrderBanner() {
  const colors = useColors();
  const navigation = useNavigation<any>();
  const orders = useQuery({ queryKey: ['orders', 'pending-quick'], queryFn: () => customerBackend.listOrders(10), refetchInterval: 30_000 });
  const pending = (orders.data?.data ?? []).find((o) => isCounterJourney(o.serviceModel) && o.paymentStatus === 'pending'
    && o.fulfillmentStatus !== 'cancelled' && (!o.paymentExpiresAt || new Date(o.paymentExpiresAt).getTime() > Date.now()));
  if (!pending) return null;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Retomar pedido aguardando pagamento"
      onPress={() => navigation.navigate('OrderDetail', { orderId: pending.id })}
      style={[styles.box, { backgroundColor: colors.primary }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Pedido aguardando pagamento</Text>
        <Text style={styles.sub}>{pending.restaurantName}</Text>
      </View>
      <Text style={styles.cta}>Retomar</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, marginHorizontal: 20, marginBottom: 12 },
  title: { color: '#fff', fontWeight: '700' },
  sub: { color: '#fff', opacity: 0.85, fontSize: 12 },
  cta: { color: '#fff', fontWeight: '700' },
});
