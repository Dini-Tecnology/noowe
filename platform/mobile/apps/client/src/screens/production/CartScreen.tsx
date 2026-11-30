import React, { useCallback, useMemo, useState } from 'react';
import { ItemImage } from '../../components/menu/ItemImage';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { ScreenContainer } from '@okinawa/shared/components/ScreenContainer';
import { type CartItem, useCart } from '@/shared/contexts/CartContext';
import { cartOrderItems } from '../../utils/cart-order-items';
import { useVisitSession } from '../../contexts/VisitSessionContext';
import { useServiceTypeFor } from '../../hooks/useServiceTypeFeatures';
import { useOrderIdempotencyKey } from '../../hooks/useOrderIdempotencyKey';
import customerBackend, { type ConsumptionMode } from '../../services/customer-backend';
import { QuickOrderOptions } from '../../components/quick/QuickOrderOptions';
import { cartComboDiscount, pickupSlotOptions } from './quick-service-ui';
import InviteToTableSheet from '../../components/table/InviteToTableSheet';
import SessionOrdersSection from '../../components/table/SessionOrdersSection';
import { openInComanda } from '../../navigation/comanda';
import { useTableInvitesRealtime } from '../../hooks/useTableUserInvites';
import TableComandaScreen from './TableComandaScreen';
import { money, tableLabel, translateOrderError } from './shared';

/**
 * Soma o tempo de preparo dos itens no carrinho — a soma total que o cliente
 * pediu como ETA na spec. Itens sem `preparation_time` (carrinhos persistidos
 * antes desse campo existir) contribuem 0, então a soma segue estável mesmo
 * durante o rollout. Retorna null quando *nenhum* item tem tempo de preparo,
 * para o UI poder ocultar o card em vez de mostrar "0 min".
 */
function estimatedTimeFromCartItems(items: CartItem[]): number | null {
  let total = 0;
  let hasAny = false;
  for (const item of items) {
    const prep = item.preparation_time;
    if (prep != null && prep > 0) {
      total += prep * Math.max(1, item.quantity);
      hasAny = true;
    }
  }
  return hasAny ? total : null;
}

export default function CartScreen({ navigation, route }: any) {
  const colors = useColors();
  const cart = useCart();
  const { session, offline } = useVisitSession();
  const queryClient = useQueryClient();
  // The comanda belongs to whichever restaurant the customer is seated at —
  // that's the session, not the (possibly empty) draft cart.
  // Sentado neste restaurante (carrinho vazio ou do mesmo lugar): vale a sessão. Enviar o pedido zera o
  // restaurantId do carrinho, e era isso que derrubava o Fine no "carrinho vazio" (QA PADRONIZAÇÃO).
  const seatedHere = !!session?.tableSessionId && (!cart.restaurantId || cart.restaurantId === session.restaurantId);
  const { capabilities, policies, type: serviceModel } = useServiceTypeFor(
    seatedHere ? session?.restaurantId : cart.restaurantId ?? session?.restaurantId,
    // Nunca a experiência de outro restaurante: fora deste, vale a que o carrinho guardou.
    seatedHere ? session?.serviceModel
      : !cart.restaurantId || cart.restaurantId === session?.restaurantId
        ? session?.serviceModel ?? cart.serviceModel
        : cart.serviceModel,
  );
  // Every journey decision below reads the restaurant's server capabilities,
  // never the service model name (CLAUDE.md, regra estrutural).
  const tableWithGuests = capabilities?.consumptionUnit === 'table_with_guests';
  const individualCart = capabilities?.consumptionUnit === 'individual_cart';
  const prepaidCheckout = capabilities?.prepaidRequired === true;
  // Until capabilities arrive, keep requiring a table: ordering without one is
  // only allowed once the server says this journey has no table session.
  const needsTableSession = capabilities ? capabilities.tableSession : true;
  // The active table session can belong to a different restaurant than the
  // cart (e.g. items were added, then a QR was scanned elsewhere) — the
  // session alone isn't enough, it has to be *this* cart's restaurant.
  const tableMismatch = !!session?.tableSessionId && session.restaurantId !== cart.restaurantId;
  const hasUsableSession = !!session?.tableSessionId && !tableMismatch;
  const hasWaitlistOrigin = !!session?.waitlistEntryId && session.restaurantId === cart.restaurantId;
  const canOrderWhileWaiting = capabilities?.orderWhileWaiting === true && hasWaitlistOrigin;
  const canSubmit = !!cart.items.length && (!needsTableSession || hasUsableSession || canOrderWhileWaiting);
  const ctaDisabled = prepaidCheckout ? !cart.items.length : !canSubmit;
  const estimatedMinutes = useMemo(() => estimatedTimeFromCartItems(cart.items), [cart.items]);

  // Quick Service (ADR-013): pedido antecipado — nome para chamada, comer aqui/levar e retirada.
  const orderAhead = capabilities?.orderAhead === true;
  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: () => customerBackend.getProfile(),
    enabled: orderAhead,
  });
  const [callNameDraft, setCallNameDraft] = useState<string | null>(null);
  const defaultCallName = profile.data?.callName?.trim() || profile.data?.fullName?.trim().split(/\s+/)[0] || '';
  const callName = callNameDraft ?? defaultCallName;
  const [consumptionMode, setConsumptionMode] = useState<ConsumptionMode>('takeaway');
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const pickupSlots = useMemo(() => pickupSlotOptions(new Date(), {
    stepMin: policies?.pickupSlotStepMin, leadMin: policies?.pickupSlotLeadMin, count: policies?.pickupSlotCount,
  }), [policies?.pickupSlotStepMin, policies?.pickupSlotLeadMin, policies?.pickupSlotCount]);
  const scheduled = orderAhead && capabilities?.pickupSlots === true && cart.pickupIntent === 'scheduled';
  const comboDiscount = useMemo(() => cartComboDiscount(cart.items), [cart.items]);
  const quickIncomplete = orderAhead && (!callName.trim() || (scheduled && !selectedSlot));

  const restaurant = useQuery({
    queryKey: ['restaurant', cart.restaurantId],
    queryFn: () => customerBackend.getRestaurant(cart.restaurantId!),
    enabled: tableWithGuests && !!cart.restaurantId,
  });
  const bill = useQuery({
    queryKey: ['table-bill', session?.tableSessionId],
    queryFn: () => customerBackend.getTableBill(session!.tableSessionId),
    enabled: tableWithGuests && hasUsableSession,
  });
  const participants = bill.data?.participants ?? [];

  const [inviteOpen, setInviteOpen] = useState(false);
  const canInvite = !!capabilities && (capabilities.guestLink || capabilities.userInvite);
  // Someone accepting an invite shows up in "Na mesa" without a manual refresh.
  useTableInvitesRealtime(session?.tableSessionId, tableWithGuests && hasUsableSession && canInvite);

  const orderKey = useOrderIdempotencyKey();
  const menuRestaurantId = cart.restaurantId ?? session?.restaurantId;
  const place = useMutation({
    mutationFn: () =>
      customerBackend.placeOrder({
        restaurantId: cart.restaurantId!,
        tableSessionId: needsTableSession && hasUsableSession ? session!.tableSessionId : undefined,
        waitlistEntryId: canOrderWhileWaiting ? session?.waitlistEntryId : undefined,
        serviceModel: serviceModel ?? undefined,
        items: cartOrderItems(cart.items),
        idempotencyKey: orderKey.current(),
      }),
    onSuccess: (order) => {
      orderKey.rotate();
      cart.clearCart();
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['table-bill'] });
      queryClient.invalidateQueries({ queryKey: ['session-orders'] });
      // Com mesa, o "voltar" do status cai na comanda; sem mesa (Quick Service) a tela é trocada.
      if (needsTableSession && hasUsableSession) openInComanda(navigation, 'OrderDetail', { orderId: order.id });
      else navigation.replace('OrderDetail', { orderId: order.id });
    },
    onError: (error: Error) => Alert.alert('Pedido não enviado', translateOrderError(error)),
  });

  const decrement = useCallback((id: string, quantity: number) => cart.updateQuantity(id, quantity - 1), [cart]);
  const increment = useCallback((id: string, quantity: number) => cart.updateQuantity(id, quantity + 1), [cart]);
  const clearCart = useCallback(() => {
    Alert.alert(
      'Limpar comanda',
      'Remover todos os itens ainda não enviados?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Limpar', style: 'destructive', onPress: () => cart.clearCart() },
      ],
    );
  }, [cart]);
  const openFecharConta = useCallback(
    () => navigation.navigate('FecharConta', { tableSessionId: session?.tableSessionId }),
    [navigation, session],
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
        headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.backgroundTertiary, alignItems: 'center', justifyContent: 'center' },
        headerTitle: { fontSize: 18, fontWeight: '700', color: colors.foreground },
        content: { paddingHorizontal: 16, paddingBottom: 32, gap: 10 },
        emptyWrap: { alignItems: 'center', paddingVertical: 48, gap: 12 },
        emptyText: { fontSize: 14, color: colors.foregroundSecondary },
        restaurantBanner: {
          flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16,
          backgroundColor: colors.backgroundTertiary, marginBottom: 4,
        },
        restaurantIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
        restaurantPhoto: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.card },
        restaurantName: { fontSize: 15, fontWeight: '700', color: colors.foreground },
        restaurantSub: { fontSize: 13, color: colors.foregroundSecondary },
        hintBanner: {
          flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14,
          backgroundColor: colors.backgroundSecondary, borderWidth: 1, borderColor: colors.primaryLight,
        },
        hintText: { flex: 1, fontSize: 12, lineHeight: 16, color: colors.primary },
        item: {
          flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16,
          backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
        },
        itemImage: { width: 56, height: 56, borderRadius: 12, backgroundColor: colors.backgroundTertiary },
        itemInfo: { flex: 1 },
        itemName: { fontSize: 15, fontWeight: '600', color: colors.foreground, marginBottom: 4 },
        itemPrice: { fontSize: 13, color: colors.foregroundSecondary },
        itemNote: { fontSize: 12, lineHeight: 16, color: colors.foregroundSecondary, marginBottom: 2 },
        qtyControl: { flexDirection: 'row', alignItems: 'center', gap: 10 },
        qtyBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundTertiary },
        qtyValue: { fontSize: 15, fontWeight: '700', color: colors.foreground, minWidth: 20, textAlign: 'center' },
        tableSection: { marginTop: 4 },
        tableSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
        tableSectionTitle: { fontSize: 13, fontWeight: '700', color: colors.foreground },
        inviteLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
        inviteLinkText: { fontSize: 13, fontWeight: '700', color: colors.primary },
        participantsRow: { flexDirection: 'row', gap: 12 },
        participant: { alignItems: 'center', gap: 4, width: 56 },
        participantAvatar: {
          width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
          backgroundColor: colors.primaryLight, borderWidth: 2, borderColor: colors.primary,
        },
        participantAvatarText: { fontSize: 16, fontWeight: '700', color: colors.primary },
        participantName: { fontSize: 11, color: colors.foregroundSecondary, textAlign: 'center' },
        totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
        totalLabel: { fontSize: 13, color: colors.foregroundSecondary },
        totalValue: { fontSize: 13, fontWeight: '600', color: colors.foreground },
        grandTotalRow: {
          flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12,
          borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, marginTop: 4,
        },
        grandTotalLabel: { fontSize: 15, color: colors.foregroundSecondary },
        grandTotalValue: { fontSize: 20, fontWeight: '800', color: colors.foreground },
        sessionBanner: {
          flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14,
          backgroundColor: colors.backgroundSecondary, marginBottom: 16,
        },
        sessionBannerText: { flex: 1, fontSize: 13, fontWeight: '500', color: colors.primary, lineHeight: 18 },
        scanBtn: { paddingVertical: 14, borderRadius: 16, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', marginBottom: 10 },
        scanBtnText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
        cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 16, backgroundColor: colors.primary },
        ctaDisabled: { opacity: 0.5 },
        ctaText: { color: colors.primaryForeground, fontSize: 16, fontWeight: '700' },
        fecharContaBtn: { paddingVertical: 14, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', marginTop: 10 },
        fecharContaText: { fontSize: 15, fontWeight: '700', color: colors.foreground },
        quickServiceBanner: {
          flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14,
          backgroundColor: colors.successBackground,
        },
        quickServiceBannerText: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.success },
        addMoreRow: {
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12,
          borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border,
        },
        addMoreText: { fontSize: 13, fontWeight: '600', color: colors.primary },
        estimatedTimeCard: {
          flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16,
          backgroundColor: colors.backgroundSecondary, borderWidth: 1, borderColor: colors.primaryLight,
        },
        estimatedTimeTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
        estimatedTimeSub: { fontSize: 12, color: colors.foregroundSecondary, marginTop: 2 },
      }),
    [colors],
  );

  // Fine e Casual: a mesma comanda. O que muda (divisão, convite, chamar garçom) vem das capabilities.
  if (seatedHere && capabilities?.tableSession) {
    return <TableComandaScreen navigation={navigation} route={route} />;
  }
  // Sentado à mesa e capabilities ainda carregando: não piscar o carrinho vazio.
  if (seatedHere && !capabilities) {
    return (
      <ScreenContainer edges={['top', 'bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} testID="comanda-loading">
          <ActivityIndicator color={colors.primary} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Voltar">
            <Ionicons name="arrow-back" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{tableWithGuests ? 'Minha Comanda' : individualCart ? 'Meu Pedido' : 'Seu Pedido'}</Text>
          {cart.items.length > 0 ? (
            <TouchableOpacity style={styles.headerBtn} onPress={clearCart} accessibilityRole="button" accessibilityLabel="Limpar comanda">
              <Ionicons name="trash-outline" size={20} color={colors.foregroundSecondary} />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {needsTableSession && hasUsableSession ? (
            <SessionOrdersSection tableSessionId={session?.tableSessionId} navigation={navigation} />
          ) : null}
          {cart.items.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="cart-outline" size={40} color={colors.foregroundMuted} />
              <Text style={styles.emptyText}>O carrinho está vazio.</Text>
              {menuRestaurantId ? (
                <TouchableOpacity
                  style={[styles.scanBtn, { paddingHorizontal: 24 }]}
                  onPress={() => navigation.navigate('Menu', { restaurantId: menuRestaurantId })}
                  accessibilityRole="button"
                  accessibilityLabel="Ver cardápio"
                >
                  <Text style={styles.scanBtnText}>Ver cardápio</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <>
              {tableWithGuests && (
                <View style={styles.restaurantBanner}>
                  {restaurant.data?.bannerUrl || restaurant.data?.logoUrl ? (
                    <Image source={{ uri: restaurant.data.bannerUrl || restaurant.data.logoUrl || undefined }} style={styles.restaurantPhoto} resizeMode="cover" />
                  ) : (
                    <View style={styles.restaurantIconBox}>
                      <Ionicons name="restaurant-outline" size={20} color={colors.primary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.restaurantName} numberOfLines={1}>{restaurant.data?.name ?? cart.restaurantName}</Text>
                    <Text style={styles.restaurantSub}>
                      {hasUsableSession && session?.tableNumber
                        ? `${tableLabel(session.tableNumber)} · ${participants.length || 1} pessoa${(participants.length || 1) > 1 ? 's' : ''}`
                        : 'Nenhuma mesa vinculada'}
                    </Text>
                  </View>
                </View>
              )}

              {tableWithGuests && (
                <View style={styles.hintBanner}>
                  <Ionicons name="flash-outline" size={16} color={colors.primary} />
                  <Text style={styles.hintText}>Revise seus itens e feche a conta quando quiser</Text>
                </View>
              )}

              {individualCart && (
                <View style={styles.quickServiceBanner}>
                  <Ionicons name="flash" size={16} color={colors.success} />
                  <Text style={styles.quickServiceBannerText}>Skip the Line — Retire no balcão express</Text>
                </View>
              )}

              {cart.items.map((item) => (
                <View key={item.id} style={styles.item}>
                  <ItemImage uri={item.image_url} style={styles.itemImage} />
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                    {item.customization_summary ? (
                      <Text style={styles.itemNote} numberOfLines={2}>{item.customization_summary}</Text>
                    ) : null}
                    <Text style={styles.itemPrice}>
                      {money(item.price)}
                      {item.combo?.listPrice != null && item.combo.listPrice > item.price ? `  de ${money(item.combo.listPrice)}` : ''}
                    </Text>
                  </View>
                  <View style={styles.qtyControl}>
                    <TouchableOpacity style={styles.qtyBtn} onPress={() => decrement(item.id, item.quantity)} accessibilityRole="button" accessibilityLabel="Diminuir quantidade">
                      <Ionicons name="remove" size={16} color={colors.foreground} />
                    </TouchableOpacity>
                    <Text style={styles.qtyValue}>{item.quantity}</Text>
                    <TouchableOpacity style={styles.qtyBtn} onPress={() => increment(item.id, item.quantity)} accessibilityRole="button" accessibilityLabel="Aumentar quantidade">
                      <Ionicons name="add" size={16} color={colors.foreground} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {orderAhead && (
                <QuickOrderOptions
                  callName={callName}
                  onCallName={setCallNameDraft}
                  mode={consumptionMode}
                  onMode={setConsumptionMode}
                  showSchedule={capabilities?.pickupSlots === true}
                  pickupIntent={cart.pickupIntent ?? 'now'}
                  onPickupIntent={(intent) => cart.setPickupIntent?.(intent)}
                  slots={pickupSlots}
                  selectedSlot={selectedSlot}
                  onSlot={setSelectedSlot}
                />
              )}

              {individualCart && (
                <TouchableOpacity style={styles.addMoreRow} onPress={() => navigation.navigate('Menu', { restaurantId: cart.restaurantId })} accessibilityRole="button">
                  <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
                  <Text style={styles.addMoreText}>Adicionar mais itens</Text>
                </TouchableOpacity>
              )}

              {estimatedMinutes != null && (
                <View style={styles.estimatedTimeCard}>
                  <Ionicons name="timer-outline" size={22} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.estimatedTimeTitle}>Tempo estimado: ~{estimatedMinutes} min</Text>
                    <Text style={styles.estimatedTimeSub}>Baseado no preparo dos itens do pedido</Text>
                  </View>
                </View>
              )}

              {tableWithGuests && hasUsableSession && (
                <View style={styles.tableSection}>
                  <View style={styles.tableSectionHeader}>
                    <Text style={styles.tableSectionTitle}>Na mesa ({participants.length || 1})</Text>
                    {canInvite && (
                      <TouchableOpacity style={styles.inviteLink} onPress={() => setInviteOpen(true)} accessibilityRole="button" testID="cart-invite-button">
                        <Ionicons name="person-add-outline" size={14} color={colors.primary} />
                        <Text style={styles.inviteLinkText}>Convidar</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.participantsRow}>
                    {(participants.length > 0
                      ? participants
                      : [{ dinerId: 'me', userId: null, displayName: 'Você', isHost: true, isKid: false, isMe: true, isCompanion: false }]
                    ).map((p) => (
                      <View key={p.dinerId} style={styles.participant}>
                        <View style={styles.participantAvatar}>
                          <Text style={styles.participantAvatarText}>{(p.isMe ? 'V' : (p.displayName ?? 'C')[0]).toUpperCase()}</Text>
                        </View>
                        <Text style={styles.participantName} numberOfLines={1}>{p.isMe ? 'Você' : (p.displayName ?? 'Convidado')}</Text>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Subtotal ({cart.itemCount} {cart.itemCount === 1 ? 'item' : 'itens'})</Text>
                <Text style={styles.totalValue}>{money(cart.total)}</Text>
              </View>
              {comboDiscount > 0 && (
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Desconto do combo (já aplicado)</Text>
                  <Text style={[styles.totalValue, { color: colors.success }]}>{`- ${money(comboDiscount)}`}</Text>
                </View>
              )}
              <View style={styles.grandTotalRow}>
                <Text style={styles.grandTotalLabel}>Total</Text>
                <Text style={styles.grandTotalValue}>{money(cart.total)}</Text>
              </View>

              {needsTableSession && !hasUsableSession && (
                <View style={styles.sessionBanner}>
                  <Ionicons name="qr-code-outline" size={20} color={colors.primary} />
                  <Text style={styles.sessionBannerText}>
                    {tableMismatch
                      ? 'Sua mesa aberta é de outro restaurante. Leia o QR da mesa deste restaurante para enviar o pedido.'
                      : 'Leia o QR da mesa para enviar o pedido à cozinha.'}
                  </Text>
                </View>
              )}

              {needsTableSession && !hasUsableSession && (
                <TouchableOpacity style={styles.scanBtn} onPress={() => navigation.navigate('QrScanner')} accessibilityRole="button">
                  <Text style={styles.scanBtnText}>Escanear QR da mesa</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.cta, (ctaDisabled || quickIncomplete) && styles.ctaDisabled]}
                onPress={() =>
                  prepaidCheckout
                    ? navigation.navigate('QuickServiceCheckout', {
                        restaurantId: cart.restaurantId,
                        callName: callName.trim(),
                        consumptionMode,
                        pickupSlotStart: scheduled ? selectedSlot : null,
                      })
                    : place.mutate()
                }
                disabled={ctaDisabled || quickIncomplete || place.isPending || offline}
                accessibilityState={{ disabled: ctaDisabled || quickIncomplete }}
                accessibilityRole="button"
              >
                {tableWithGuests && !place.isPending && <Ionicons name="time-outline" size={18} color={colors.primaryForeground} />}
                <Text style={styles.ctaText}>
                  {prepaidCheckout
                    ? `Ir para Pagamento · ${money(cart.total)}`
                    : place.isPending
                      ? 'Enviando...'
                      : needsTableSession
                        ? 'Enviar Pedido'
                        : 'Pedir no Balcão'}
                </Text>
              </TouchableOpacity>

              {tableWithGuests && hasUsableSession && (
                <TouchableOpacity style={styles.fecharContaBtn} onPress={openFecharConta} accessibilityRole="button">
                  <Text style={styles.fecharContaText}>Fechar Conta</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </ScrollView>
      </View>
      {canInvite && hasUsableSession && session ? (
        <InviteToTableSheet
          visible={inviteOpen}
          onClose={() => setInviteOpen(false)}
          tableSessionId={session.tableSessionId}
          restaurantName={restaurant.data?.name}
          userInviteEnabled={capabilities?.userInvite ?? false}
          guestLinkEnabled={capabilities?.guestLink ?? false}
          searchMinChars={policies?.userSearchMinChars ?? null}
        />
      ) : null}
    </ScreenContainer>
  );
}
