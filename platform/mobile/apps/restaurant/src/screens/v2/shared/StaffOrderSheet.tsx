import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from 'react-native-paper';
import * as Crypto from 'expo-crypto';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';
import { userErrorMessage } from '@okinawa/shared/utils/user-error-message';
import { menuChoices, type MenuChoice } from './coupons';

/**
 * S1-4: o garçom lança o pedido da mesa pelo painel. Só escolhe itens e quantidades; o preço é calculado no servidor e o
 * pedido entra na comanda aberta, em nome do titular. Reenviar com a mesma chave não duplica (invariante 10).
 */
export function StaffOrderSheet({ visible, restaurantId, tableId, tableLabel, onClose, onSent }: {
  visible: boolean; restaurantId: string | null; tableId: string | null; tableLabel: string;
  onClose: () => void; onSent: () => void;
}) {
  const colors = useColors();
  const [menu, setMenu] = useState<MenuChoice[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [sending, setSending] = useState(false);
  const key = useRef<string | null>(null);

  useEffect(() => {
    if (!visible || !restaurantId) return;
    let alive = true;
    supabaseApiAdapter.getMenu(restaurantId, false).then((data) => { if (alive) setMenu(menuChoices(data)); }).catch(() => undefined);
    return () => { alive = false; };
  }, [visible, restaurantId]);

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const bump = (id: string, delta: number) => {
    key.current = null; // outro pedido, outra chave
    setCounts((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] ?? 0) + delta) }));
  };
  const send = async () => {
    if (!tableId || total === 0 || sending) return;
    key.current = key.current ?? Crypto.randomUUID();
    setSending(true);
    try {
      await supabaseApiAdapter.placeTableOrder(tableId,
        Object.entries(counts).filter(([, n]) => n > 0).map(([menu_item_id, quantity]) => ({ menu_item_id, quantity })), key.current);
      setCounts({});
      key.current = null;
      onSent();
      onClose();
    } catch (err) {
      Alert.alert('Pedido não lançado', userErrorMessage(err, 'Tente novamente.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.foreground }]}>Lançar pedido · {tableLabel}</Text>
          <ScrollView style={{ maxHeight: 420 }}>
            {menu.map((category) => (
              <View key={category.id} style={{ marginBottom: 10 }}>
                <Text style={{ fontWeight: '800', color: colors.foregroundSecondary, marginBottom: 4 }}>{category.name}</Text>
                {category.items.map((item) => (
                  <View key={item.id} style={styles.row}>
                    <Text style={{ flex: 1, color: colors.foreground }} numberOfLines={1}>{item.name}</Text>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Menos ${item.name}`} onPress={() => bump(item.id, -1)} style={styles.qty}>
                      <Text style={{ color: colors.foreground }}>−</Text>
                    </TouchableOpacity>
                    <Text style={{ width: 24, textAlign: 'center', color: colors.foreground }}>{counts[item.id] ?? 0}</Text>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Mais ${item.name}`} onPress={() => bump(item.id, 1)} style={styles.qty}>
                      <Text style={{ color: colors.foreground }}>+</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>
          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.backgroundTertiary }]}>
              <Text style={{ color: colors.foreground, fontWeight: '700' }}>Voltar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => void send()} disabled={total === 0 || sending} accessibilityRole="button" testID="staff-order-send"
              style={[styles.btn, { backgroundColor: total === 0 ? colors.border : colors.primary }]}>
              <Text style={{ color: '#FFF', fontWeight: '800' }}>{sending ? 'Enviando…' : `Enviar ${total || ''} ite${total === 1 ? 'm' : 'ns'}`}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: 18, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 10 },
  title: { fontSize: 17, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  qty: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DDD' },
  actions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end' },
  btn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
});
