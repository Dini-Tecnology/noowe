import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';

type Rating = { userId: string; name: string; reviews: number; avgRating: number };

/** P2-2: a avaliação do cliente chega ao relatório com o nome de quem atendeu (90 dias). */
export function AttendantRatingsCard({ restaurantId }: { restaurantId: string }) {
  const colors = useColors();
  const [ratings, setRatings] = useState<Rating[]>([]);

  useEffect(() => {
    let active = true;
    supabaseApiAdapter.getAttendantRatings(restaurantId)
      .then((data) => { if (active) setRatings(Array.isArray(data) ? (data as Rating[]) : []); })
      // O resto do relatório continua: este bloco só não aparece.
      .catch(() => { if (active) setRatings([]); });
    return () => { active = false; };
  }, [restaurantId]);

  if (ratings.length === 0) return null;
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.foreground }]}>Avaliação por atendente · 90 dias</Text>
      {ratings.map((r) => (
        <View key={r.userId} style={styles.row}>
          <Text style={{ color: colors.foreground }}>{r.name}</Text>
          <Text style={{ color: colors.foregroundSecondary }}>
            Nota {Number(r.avgRating).toFixed(1)} · {r.reviews} {r.reviews === 1 ? 'avaliação' : 'avaliações'}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginVertical: 10, gap: 8 },
  title: { fontSize: 15, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
