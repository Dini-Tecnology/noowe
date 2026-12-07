import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { supabaseApiAdapter, type ExpeditionOrder } from '@okinawa/shared/services/supabase-api';
import { userErrorMessage } from '@okinawa/shared/utils/user-error-message';
import { itemStatusLabel } from '@okinawa/shared/utils/status-label';
import { useRestaurantRole } from '../../contexts/RestaurantRoleContext';
import { V2Shell } from './shared/V2Shell';

const COURSE_LABEL: Record<string, string> = { starter: 'entrada', main: 'principal', dessert: 'sobremesa', drink: 'bebida' };

/**
 * Expedição (N3-5 / O7-3): o Chef libera só o pedido inteiro pronto, confere alergia antes (C1-2) e dispara o próximo curso
 * que ficou segurado (O7-2). A cozinha e o bar continuam nos KDS; aqui é o passe.
 */
export default function ExpeditionScreen() {
  const colors = useColors();
  const { restaurantId, serverRoles } = useRestaurantRole();
  // O7-3: quem libera é o Chef (ou Gerente e Dono); o salão acompanha. O servidor confere de novo.
  const canRelease = serverRoles.some((role) => role === 'chef' || role === 'owner' || role === 'manager');
  const [orders, setOrders] = useState<ExpeditionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    try {
      setOrders(await supabaseApiAdapter.getExpedition(restaurantId));
    } catch (err) {
      Alert.alert('Não foi possível carregar a expedição', userErrorMessage(err, 'Tente novamente.'));
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount: o loader só muda o estado depois da resposta
  useEffect(() => { void load(); }, [load]);

  const act = async (orderId: string, work: () => Promise<unknown>) => {
    setBusy(orderId);
    try { await work(); await load(); } catch (err) {
      Alert.alert('Não foi possível concluir', userErrorMessage(err, 'Tente novamente.'));
    } finally { setBusy(null); }
  };

  const release = (order: ExpeditionOrder) => {
    if (!order.allergy) { void act(order.orderId, () => supabaseApiAdapter.releaseOrder(order.orderId)); return; }
    Alert.alert('Confirme a alergia', `${order.label}: ${order.allergy}. Conferiu os pratos?`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Conferi, liberar', onPress: () => void act(order.orderId, () => supabaseApiAdapter.releaseOrder(order.orderId, true)) },
    ]);
  };

  // F24: item que saiu errado na conferência volta para a estação sem reiniciar o pedido. O servidor grava no audit_log.
  const returnToStation = (orderId: string, item: ExpeditionOrder['items'][number]) => {
    Alert.alert('Devolver à estação?', `${item.quantity}x ${item.name} volta a ser preparado.`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Devolver', style: 'destructive', onPress: () => void act(orderId, () => supabaseApiAdapter.updateOrderItemStatus(item.id, 'preparing', 'Devolvido na conferência da expedição')) },
    ]);
  };

  return (
    <V2Shell title="Expedição" subtitle="Libere pedidos completos e dispare os cursos" showBack>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} />}>
        {!loading && orders.length === 0 ? (
          <Text style={{ textAlign: 'center', color: colors.foregroundSecondary, marginTop: 24 }}>Nada no passe agora.</Text>
        ) : null}
        {orders.map((order) => (
          <View key={order.orderId} style={[styles.card, { backgroundColor: colors.card, borderColor: order.ready ? '#22C55E' : colors.border }]}
            testID={`expedition-${order.orderId}`}>
            <Text style={{ fontWeight: '800', color: colors.foreground }}>{order.label}</Text>
            {order.allergy ? <Text style={{ color: '#DC2626', fontWeight: '800' }}>ALERGIA: {order.allergy.toUpperCase()}</Text> : null}
            {order.items.map((item, index) => (
              <View key={`${item.name}-${index}`} style={styles.itemRow}>
                <Text style={{ flex: 1, color: colors.foregroundSecondary, fontSize: 13 }}>
                  {item.quantity}x {item.name} · {item.status === 'on_hold' ? 'aguardando disparo' : itemStatusLabel(item.status)}
                </Text>
                {canRelease && item.status === 'ready' && item.id ? (
                  <TouchableOpacity disabled={busy === order.orderId} accessibilityRole="button" testID={`expedition-return-${item.id}`}
                    onPress={() => returnToStation(order.orderId, item)}>
                    <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '700' }}>Devolver à estação</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
            <View style={styles.actions}>
              {order.heldCourses.map((course) => (
                <TouchableOpacity key={course} disabled={busy === order.orderId} accessibilityRole="button"
                  style={[styles.btn, { backgroundColor: colors.backgroundTertiary }]}
                  onPress={() => void act(order.orderId, () => supabaseApiAdapter.fireCourse(order.orderId, course))}>
                  <Text style={{ color: colors.foreground, fontWeight: '700' }}>Disparar {COURSE_LABEL[course] ?? course}</Text>
                </TouchableOpacity>
              ))}
              {order.ready && canRelease ? (
                <TouchableOpacity disabled={busy === order.orderId} accessibilityRole="button" testID={`expedition-release-${order.orderId}`}
                  style={[styles.btn, { backgroundColor: '#22C55E' }]} onPress={() => release(order)}>
                  <Text style={{ color: '#FFF', fontWeight: '800' }}>Liberar</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ))}
      </ScrollView>
    </V2Shell>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: 14, padding: 14, marginBottom: 10, gap: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  btn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
});
