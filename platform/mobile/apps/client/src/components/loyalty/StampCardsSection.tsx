import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import customerBackend from '../../services/customer-backend';

/** P1-6: onde o restaurante premia com selos, o cliente vê o cartão (o selo entra na retirada, pelo servidor). */
export function StampCardsSection() {
  const colors = useColors();
  const cards = useQuery({ queryKey: ['stamp-cards'], queryFn: () => customerBackend.listStampCards() });
  if (!cards.data?.length) return null;
  return (
    <View style={styles.section}>
      <Text style={[styles.title, { color: colors.foreground }]}>Cartões de selos</Text>
      {cards.data.map((card) => (
        <View key={card.id} style={[styles.card, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Text style={{ color: colors.foreground, fontWeight: '700' }}>{card.restaurantName}</Text>
          {/* Cartão antigo pode ter passado do exigido: nunca mostrar "11 de 10". */}
          <Text style={{ color: colors.foreground }}>{Math.min(card.currentStamps, card.requiredStamps)} de {card.requiredStamps} selos</Text>
          {card.rewardReady && <Text style={{ color: colors.foreground, fontWeight: '800' }}>Prêmio disponível: peça no balcão</Text>}
          <Text style={{ color: colors.foregroundSecondary, fontSize: 12 }}>{card.reward}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 8, marginBottom: 16, gap: 8 },
  title: { fontSize: 15, fontWeight: '800' },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 4 },
});
