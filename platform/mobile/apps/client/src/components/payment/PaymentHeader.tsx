import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';

/** PADRONIZAÇÃO: o mesmo cabeçalho de pagamento na mesa e no Quick. */
export function PaymentHeader({ subtitle, onBack, topInset = 0 }: { subtitle: string; onBack: () => void; topInset?: number }) {
  const colors = useColors();
  return (
    <LinearGradient colors={[colors.primary, colors.primaryDark ?? colors.primary]} style={[styles.header, { paddingTop: topInset + 8 }]}>
      <View style={styles.row}>
        <TouchableOpacity style={styles.back} onPress={onBack} accessibilityRole="button" accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>Pagamento</Text>
      <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  subtitle: { fontSize: 13, color: 'rgba(255,255,255,0.9)' },
});
