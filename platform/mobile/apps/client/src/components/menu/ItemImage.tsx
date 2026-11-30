import React from 'react';
import { Image, View, type ImageStyle, type StyleProp } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';

/** Item sem foto mostra um marcador neutro, nunca a foto de outro prato. */
export function ItemImage({ uri, style }: { uri?: string | null; style: StyleProp<ImageStyle> }) {
  const colors = useColors();
  if (uri) return <Image source={{ uri }} style={style} resizeMode="cover" />;
  return (
    <View style={[style as object, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundTertiary }]}>
      <Ionicons name="restaurant-outline" size={22} color={colors.foregroundMuted} />
    </View>
  );
}
