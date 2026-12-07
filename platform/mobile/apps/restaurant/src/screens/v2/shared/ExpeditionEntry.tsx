import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChefHat } from 'lucide-react-native';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { useRestaurantRole } from '../../../contexts/RestaurantRoleContext';

/** F24: Chef e Gerente liberam e devolvem pratos na Expedição; o Dono já tem o atalho no painel. */
const EXPEDITION_ROLES = ['chef', 'manager'];

export function ExpeditionEntry({ onOpen }: { onOpen: (screen: string) => void }) {
  const colors = useColors();
  const { role, capabilities } = useRestaurantRole();
  if (capabilities?.capabilities.expedition !== true || !EXPEDITION_ROLES.includes(role)) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen('Expedition')} style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <ChefHat size={18} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>Expedição</Text>
        <Text style={{ fontSize: 12, color: colors.foregroundSecondary }}>Conferir, liberar ou devolver pratos prontos</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 16 },
  title: { fontSize: 15, fontWeight: '800' },
});
