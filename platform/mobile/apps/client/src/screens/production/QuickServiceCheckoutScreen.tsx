/* Hallmark · pre-emit critique: P5 H4 E4 S5 R4 V5 */
/* Hallmark · macrostructure: Long Document · tone: warm utilitarian · anchor hue: orange */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Crypto from 'expo-crypto';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { ScreenContainer } from '@okinawa/shared/components/ScreenContainer';
import { useCart } from '@/shared/contexts/CartContext';
import { cartOrderItems } from '../../utils/cart-order-items';
import customerBackend, { type ConsumptionMode, type CustomerOrder, type PlaceOrderItem } from '../../services/customer-backend';
import { useServiceTypeFor } from '../../hooks/useServiceTypeFeatures';
import { useDistanceToRestaurant } from '../../hooks/useDistanceToRestaurant';
import { PixPendingPanel } from '../../components/quick/PixPendingPanel';
import { QUICK_ORDER_ERROR_COPY, duplicateOrderId, quickOrderErrorKind } from '../../services/quick-service-errors';
import { billShares } from '../../services/bill-shares';
import { savedCards as savedCardsApi } from '../../services/saved-cards';
import { PaymentHeader } from '../../components/payment/PaymentHeader';
import { PaymentPending, PaymentSheet, type PaymentSelection } from '../../components/payment/PaymentSheet';
import { centsFromDigits, money, moneyCents, percentFromBps, translateOrderError } from './shared';
import { formatDistance, isFarFromRestaurant, pickupPolicyText } from './quick-service-ui';
import { usePaymentSync } from '../../hooks/usePaymentSync';
import { INVALID_RECEIPT_DOCUMENT, RECEIPT_DOCUMENT_OFF, receiptDocumentForPayment, taxDocumentConsentForPayment } from '../../components/payment/ReceiptDocumentField';


// Só o que o provedor cobra de verdade (ADR-020): Pix e cartão salvo. Carteiras ficam fora até existir cobrança real.
const slotOf = (selection: PaymentSelection | null) => (selection?.kind === 'card' ? `card:${selection.cardId}` : 'pix');

/** Dados que o carrinho coleta e o checkout envia ao servidor (ADR-013). */
export type QuickCheckoutParams = {
  callName?: string;
  consumptionMode?: ConsumptionMode;
  pickupSlotStart?: string | null;
};

/** Cobrança criada e ainda não confirmada: Pix com `code`; cartão salvo sem código, esperando o webhook. */
type PendingCharge = { amountCents?: number | null; orderId: string; paymentId?: string | null; code: string | null; expiresAt: string | null; simulated: boolean; approved?: boolean; counterNumber?: string | null };

/**
 * Checkout do Skip the Line: cria o pedido e a cobrança no provedor que o servidor indicar.
 * Só a confirmação do servidor (webhook) libera o pedido para o KDS; esta tela nunca confirma nada.
 */
export default function QuickServiceCheckoutScreen({ navigation, route }: any) {
  const params: QuickCheckoutParams = route?.params ?? {};
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const liveCart = useCart();
  // F05: com a cobrança criada o pedido já existe; o carrinho salvo esvazia na hora (mesmo que o app seja fechado)
  // e a tela segue com a cópia, que volta ao carrinho se o Pix vencer.
  const [heldCart, setHeldCart] = useState<typeof liveCart | null>(null);
  const cart = heldCart ?? liveCart;
  const queryClient = useQueryClient();
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [pix, setPix] = useState<PendingCharge | null>(null);
  const [declined, setDeclined] = useState<{ reason: string | null } | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const [needsDocument, setNeedsDocument] = useState(false);
  const [document, setDocument] = useState('');
  const [receiptDoc, setReceiptDoc] = useState(RECEIPT_DOCUMENT_OFF);
  // Gorjeta opcional, sem nada marcado: é a pessoa que escolhe (ADR-032).
  const [couponInput, setCouponInput] = useState('');
  // O que vale é o código confirmado no "Aplicar": digitar não consulta nem cobra.
  const [couponCode, setCouponCode] = useState('');
  const lastAppliedCoupon = useRef('');
  // Cupom digitado e não aplicado não pode sumir em silêncio: pagar espera o "Aplicar".
  const couponPending = couponInput.trim() !== couponCode;
  // Gorjeta: o padrão vem do servidor (tipDefaultBps), como na mesa; null = a pessoa ainda não escolheu.
  const [tipChoiceBps, setTipBps] = useState<number | null>(null);
  const [tipDigits, setTipDigits] = useState('');
  const tipCents = tipDigits ? parseInt(tipDigits, 10) : 0;
  // Uma cobrança por forma de pagamento (Pix ou cada cartão): repetir a mesma retoma, trocar não reaproveita a errada.
  const chargeKeys = useRef(new Map<string, string>());
  const { policies } = useServiceTypeFor(cart.restaurantId, 'quick_service');
  const tipOptions = policies?.feeOrTipMode === 'tip' ? policies.tipPresetsBps : [];
  const tipOffered = tipOptions.length > 0;
  const tipBps = tipChoiceBps ?? (tipOffered ? policies?.tipDefaultBps ?? 0 : 0);
  const restaurant = useQuery({
    queryKey: ['restaurant', cart.restaurantId],
    queryFn: () => customerBackend.getRestaurant(cart.restaurantId!),
    enabled: !!cart.restaurantId,
    staleTime: 5 * 60 * 1000,
  });
  const distance = useDistanceToRestaurant(restaurant.data);
  const farAway = isFarFromRestaurant(distance, policies?.distanceWarningKm ?? null);
  const policyText = pickupPolicyText({
    pickupExpiryMin: policies?.pickupExpiryMin ?? null,
    noPickupPolicy: policies?.noPickupPolicy ?? null,
  });

  const paymentMode = useQuery({
    queryKey: ['order-payment-mode', cart.restaurantId],
    queryFn: () => customerBackend.getOrderPaymentMode(cart.restaurantId!),
    enabled: !!cart.restaurantId,
  });
  const paymentUnavailable = paymentMode.data === 'unavailable';
  const cards = useQuery({ queryKey: ['saved-cards', cart.restaurantId], queryFn: () => savedCardsApi.list(cart.restaurantId!), enabled: !!cart.restaurantId, staleTime: 30 * 1000 });

  // O total cobrado é o que o servidor calcular no pedido; o carrinho é só a prévia.
  const total = cart.total;
  const hasTip = tipBps > 0 || tipCents > 0;
  const previewItems = useMemo(() => cartOrderItems(cart.items).map((item) => ({ menuItemId: item.menuItemId, quantity: item.quantity })), [cart.items]);
  // O desconto antes de pagar, inclusive o automático. Quem calcula é o servidor.
  const coupon = useQuery({
    queryKey: ['quick-coupon-preview', cart.restaurantId, couponCode, total, previewItems],
    queryFn: () => billShares.couponPreview(cart.restaurantId!, couponCode || null, Math.round(total * 100), previewItems, 'quick_service'),
    enabled: !!cart.restaurantId,
    placeholderData: (previous) => previous,
  });
  const couponDiscountCents = coupon.data?.discountCents ?? 0;
  // Prévia do total: quem calcula é o servidor. Gorjeta sobre o pedido; conveniência, quando o parâmetro estiver ligado.
  const quote = useQuery({
    queryKey: ['quick-checkout-quote', cart.restaurantId, total, coupon.data?.amountCents, tipBps, tipCents, !!params.pickupSlotStart],
    queryFn: () => billShares.checkoutQuote(cart.restaurantId!, coupon.data?.amountCents ?? Math.round(total * 100), { scheduled: !!params.pickupSlotStart, tipBps, tipCents }),
    enabled: !!cart.restaurantId,
    retry: 2, // F12: a primeira cotação que falha não deixa o total em "—"
    placeholderData: (previous) => previous,
  });

  const holdCharge = (charge: PendingCharge) => {
    if (!heldCart) { setHeldCart({ ...liveCart }); liveCart.clearCart(); }
    setPix(charge);
  };

  const place = useMutation({
    retry: false, // cobrança: o servidor já repete o que é seguro; aqui o cliente veria o dobro da espera
    mutationFn: async (selection: PaymentSelection | null) => {
      const orderItems: PlaceOrderItem[] = cartOrderItems(cart.items);
      if (!orderItems.length) throw new Error('A comanda está vazia.');
      // Antes de criar o pedido: CPF da nota inválido não vira pedido sem pagamento.
      const receiptDocument = receiptDocumentForPayment(receiptDoc);
      if (receiptDocument === undefined) throw Object.assign(new Error(INVALID_RECEIPT_DOCUMENT), { code: 'invalid_receipt_document' });
      const order = await customerBackend.placeOrder({
        restaurantId: cart.restaurantId!,
        serviceModel: 'quick_service',
        idempotencyKey: cart.checkoutKey,
        pickupSlotStart: params.pickupSlotStart ?? null,
        callName: params.callName ?? null,
        consumptionMode: params.consumptionMode ?? 'takeaway',
        pickupPolicyAccepted: policyAccepted,
        items: orderItems,
      });
      // Mudar a gorjeta muda o valor: a cobrança antiga não serve mais.
      // O servidor valida e diz por que não vale. O total cobrado já sai com o desconto.
      let paidWithCoupon = false;
      if (couponCode && !coupon.data?.refusal) {
        paidWithCoupon = (await billShares.applyCouponToOrder(order.id, couponCode))?.paidWithCoupon === true;
        lastAppliedCoupon.current = couponCode;
      } else if (lastAppliedCoupon.current) {
        await billShares.removeCouponFromOrder(order.id);
        lastAppliedCoupon.current = '';
      }
      // Cupom que zera o pedido (inclusive o automático): já está pago, sem cobrança.
      if (paidWithCoupon || quote.data?.totalCents === 0) {
        const fresh = paidWithCoupon ? null : await customerBackend.getOrder(order.id);
        if (paidWithCoupon || fresh?.paymentStatus === 'confirmed') return { order, payment: { paymentStatus: 'confirmed' } as any, slot: '' };
      }
      // RV-05: abaixo do mínimo online não há cobrança no app. O pedido espera o caixa confirmar no balcão.
      if (payAtCounter) {
        const counter = await customerBackend.payAtCounter(order.id);
        return { order, payment: { paymentStatus: 'pending', counter: true, orderNumber: counter.orderNumber } as any, slot: '' };
      }
      const slot = slotOf(selection);
      if (!chargeKeys.current.has(slot)) chargeKeys.current.set(slot, Crypto.randomUUID());
      const payment = await customerBackend.startPayment({
        orderId: order.id,
        restaurantId: cart.restaurantId!,
        paymentMethod: selection?.kind === 'card' ? 'credit_card' : 'pix',
        idempotencyKey: chargeKeys.current.get(slot)!,
        ...(selection?.kind === 'card' ? { paymentMethodId: selection.cardId } : {}),
        tipBps,
        tipCents,
        payerCpfCnpj: document.replace(/\D/g, '') || undefined,
        receiptDocument,
        ...taxDocumentConsentForPayment(receiptDoc),
      });
      return { order, payment, slot };
    },
    onSuccess: ({ order, payment, slot }) => {
      setNeedsDocument(false);
      if (payment.cardResult === 'declined') {
        // A cobrança recusada não volta: a próxima tentativa com este cartão precisa de outra chave.
        chargeKeys.current.delete(slot);
        setDeclined({ reason: payment.declineReason ?? null });
        return undefined;
      }
      setDeclined(null);
      if (payment.paymentStatus === 'confirmed') return finish(order.id);
      if (payment.counter) {
        holdCharge({ orderId: order.id, code: null, expiresAt: null, simulated: false, counterNumber: payment.orderNumber ?? null });
        return undefined;
      }
      if (payment.paymentStatus === 'pending' && (payment.pixCode || payment.cardResult)) {
        holdCharge({ orderId: order.id, paymentId: payment.transactionId || null, code: payment.pixCode, expiresAt: payment.paymentExpiresAt, amountCents: payment.amountCents, simulated: payment.simulated, approved: payment.cardResult === 'approved' });
        return undefined;
      }
      Alert.alert('Pagamento não confirmado', 'O pagamento ainda não foi confirmado. Tente novamente.');
      return undefined;
    },
    onError: (error: unknown) => {
      if ((error as { code?: string }).code === 'payer_document_required') { setNeedsDocument(true); return; }
      if ((error as { code?: string }).code === 'card_required_saved') { navigation.navigate('AddCard', { restaurantId: cart.restaurantId }); return; }
      if ((error as { code?: string }).code === 'card_not_found') { void queryClient.invalidateQueries({ queryKey: ['saved-cards'] }); }
      if ((error as { code?: string }).code === 'invalid_receipt_document') { Alert.alert('CPF na nota', INVALID_RECEIPT_DOCUMENT); return; }
      // O Pix sem QR foi cancelado no servidor: a próxima tentativa é outra cobrança.
      if ((error as { code?: string }).code === 'pix_qr_failed') {
        chargeKeys.current.clear();
        Alert.alert('Pix não gerado', (error as Error).message);
        return;
      }
      const kind = quickOrderErrorKind(error);
      const existingOrderId = duplicateOrderId(error);
      if (kind === 'duplicate' && existingOrderId) {
        Alert.alert(QUICK_ORDER_ERROR_COPY.duplicate.title, QUICK_ORDER_ERROR_COPY.duplicate.message, [
          { text: 'Ver pedido', onPress: () => navigation.replace('OrderDetail', { orderId: existingOrderId }) },
          { text: 'Agora não', style: 'cancel' },
        ]);
        return;
      }
      if (kind) {
        Alert.alert(QUICK_ORDER_ERROR_COPY[kind].title, QUICK_ORDER_ERROR_COPY[kind].message);
        return;
      }
      // Cupom recusado vem com o motivo: o pedido segue sem ele, se a pessoa quiser.
      if ((error as { code?: string }).code === 'P0017') {
        Alert.alert('Cupom não aplicado', (error as Error).message);
        return;
      }
      Alert.alert('Pagamento não confirmado', translateOrderError(error));
    },
  });

  // Gorjeta alta pede confirmação, contra erro de digitação (resposta 55).
  const confirmAndPlace = useCallback((selection: PaymentSelection | null) => {
    if (!quote.data?.confirmTip) { place.mutate(selection); return; }
    Alert.alert('Confirma a gorjeta?', `Confirma gorjeta de ${moneyCents(quote.data.tipCents)}?`, [
      { text: 'Corrigir', style: 'cancel' },
      { text: 'Confirmar', onPress: () => place.mutate(selection) },
    ]);
  }, [place, quote.data]);

  const finish = useCallback((orderId: string) => {
    cart.clearCart();
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    navigation.replace('OrderDetail', { orderId });
  }, [cart, navigation, queryClient]);

  // Pix pendente: o servidor é quem confirma. Consulta o pedido até o pagamento entrar
  // (ou o pedido ser cancelado por expiração).
  const pixOrder = useQuery<CustomerOrder>({
    queryKey: ['quick-pix-order', pix?.orderId],
    queryFn: async () => {
      await customerBackend.refreshQuickService(cart.restaurantId!);
      return customerBackend.getOrder(pix!.orderId);
    },
    enabled: !!pix,
    refetchInterval: 4000,
  });
  // Webhook atrasado: o servidor reconsulta o provedor enquanto a cobrança espera.
  usePaymentSync(pix?.paymentId, () => { void pixOrder.refetch(); });
  const resetPix = useCallback(() => {
    // O Pix venceu e o pedido foi cancelado: os itens voltam ao carrinho, com chave nova (addItem renova).
    if (heldCart?.restaurantId) {
      liveCart.setRestaurant(heldCart.restaurantId, heldCart.restaurantName ?? '');
      if (heldCart.serviceModel) liveCart.setServiceModel(heldCart.serviceModel);
      heldCart.items.forEach(({ id: _id, ...item }) => liveCart.addItem(item));
      setHeldCart(null);
    } else {
      liveCart.renewCheckoutKey();
    }
    chargeKeys.current.clear();
    setPix(null);
  }, [heldCart, liveCart]);
  const pixExpired = !!pix && pixOrder.data?.fulfillmentStatus === 'cancelled';
  React.useEffect(() => {
    if (pix && pixOrder.data?.paymentStatus === 'confirmed') finish(pixOrder.data.id);
  }, [pixOrder.data, pix, finish]);


  const simulatePixPaid = useMutation({
    mutationFn: () => customerBackend.confirmSimulatedPix(pix!.orderId),
    onSuccess: () => { void pixOrder.refetch(); },
    onError: (error: unknown) => Alert.alert('Pix simulado', translateOrderError(error)),
  });

  // Abaixo do mínimo de um meio, ele some (resposta 79). Pedido zerado pelo cupom não precisa de meio.
  const zeroTotal = quote.data?.totalCents === 0;
  const noMethod = !!quote.data && !zeroTotal && quote.data.pixAvailable === false && quote.data.cardAvailable === false;
  // RV-05 (decisão de 29/11): sem pagamento online, qualquer valor é pago no balcão. A regra é do servidor
  // (private.quick_counter_allowed); a tela só oferece o caminho.
  const payAtCounter = noMethod || (paymentUnavailable && !zeroTotal);
  // Outro cupom é outro valor: a cobrança antiga não serve mais.
  const applyCoupon = useCallback(() => {
    setCouponCode(couponInput.trim());
    chargeKeys.current.clear();
  }, [couponInput]);
  const chooseTip = useCallback((bps: number, digits: string) => {
    setTipBps(bps);
    setTipDigits(digits);
    chargeKeys.current.clear();
  }, []);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, backgroundColor: colors.background },
        scroll: { flex: 1 },
        scrollContent: { paddingBottom: 32, gap: 16 },
        sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
        warnCard: {
          flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14,
          backgroundColor: colors.backgroundTertiary, borderWidth: 1, borderColor: colors.border,
        },
        warnText: { flex: 1, fontSize: 13, color: colors.foreground },
        policyCard: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 10 },
        policyText: { fontSize: 13, color: colors.foregroundSecondary, lineHeight: 19 },
        policyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
        policyAccept: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.foreground },
        pixWrap: { paddingHorizontal: 16 },
      }),
    [colors],
  );

  const summary = [
    { label: 'Seu pedido', value: money(cart.total) },
    // No balcão a gorjeta não vai no pedido: não aparece nem soma.
    ...(hasTip && quote.data && !payAtCounter ? [{ label: 'Gorjeta', value: moneyCents(quote.data.tipCents) }] : []),
    ...(couponDiscountCents > 0 ? [{ label: 'Cupom', value: `− ${moneyCents(couponDiscountCents)}` }] : []),
    ...(quote.data?.convenienceCents ? [{ label: 'Taxa de conveniência NOOWE', value: moneyCents(quote.data.convenienceCents), hint: 'Cobre o pedido pelo app, sem fila. Vai para a NOOWE, não para o restaurante.' }] : []),
  ];

  return (
    <ScreenContainer edges={[]}>
      <View style={styles.root}>
        {/* Fora da rolagem: o conteúdo não passa por baixo da barra de status. */}
        <PaymentHeader subtitle={cart.restaurantName ?? 'Quick Service'} onBack={() => navigation.goBack()} topInset={insets.top} />
        <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.scrollContent}>

          {pix?.code ? (
            <View style={styles.pixWrap}>
              <PixPendingPanel
                code={pix.code}
                expiresAt={pix.expiresAt}
                amountLabel={pix.amountCents ? `Valor do Pix: ${moneyCents(pix.amountCents)}` : undefined}
                checking={pixOrder.isFetching}
                onCheck={() => {
                  void pixOrder.refetch().then((result) => {
                    if (result.data && result.data.paymentStatus !== 'confirmed' && result.data.fulfillmentStatus !== 'cancelled') {
                      Alert.alert('Pagamento pendente', 'Ainda não recebemos a confirmação do Pix. Assim que o banco confirmar, o pedido segue sozinho.');
                    }
                  });
                }}
                onSimulatePaid={__DEV__ && pix.simulated ? () => simulatePixPaid.mutate() : undefined}
                onExpired={() => { void pixOrder.refetch(); }}
                expired={pixExpired}
                expiredHint="O tempo para pagar acabou e o pedido foi cancelado. Gere um novo Pix para pedir de novo."
                onRegenerate={resetPix}
              />
            </View>
          ) : pix?.counterNumber !== undefined ? (
            <PaymentPending
              title={`Pague no balcão${pix.counterNumber ? ` · Pedido nº ${pix.counterNumber}` : ''}`}
              hint="Mostre o número do pedido no caixa. Ele vai para a cozinha assim que o pagamento for confirmado. Esta tela atualiza sozinha."
            />
          ) : pix ? (
            <PaymentPending hint={`${pix.approved ? 'Cartão aprovado. ' : ''}O pedido vai para a cozinha assim que o pagamento for confirmado. Esta tela atualiza sozinha.`} />
          ) : (
            <>
            {quote.isError && !quote.data ? (
              <TouchableOpacity onPress={() => void quote.refetch()} accessibilityRole="button" accessibilityLabel="Calcular o total de novo">
                <Text style={{ textAlign: 'center', paddingVertical: 8 }}>Não foi possível calcular o total. Toque para tentar de novo.</Text>
              </TouchableOpacity>
            ) : null}
            <PaymentSheet
              pixAvailable={quote.data?.pixAvailable}
              cardAvailable={quote.data?.cardAvailable}
              offlineNotice={paymentUnavailable ? 'Este restaurante não recebe pelo app. Faça o pedido e pague no balcão.'
                : noMethod ? 'O valor está abaixo do mínimo para pagar pelo app. Faça o pedido e pague no balcão.' : null}
              payAtCounter={payAtCounter}
              savedCards={cards.data ?? []}
              onAddCard={() => navigation.navigate('AddCard', { restaurantId: cart.restaurantId })}
              tip={tipOffered && !payAtCounter ? {
                options: [0, ...tipOptions].map((bps) => ({
                  key: String(bps), label: bps ? `${percentFromBps(bps)}%` : 'Sem',
                  // Invariante 2: o R$ de cada percentual é o que o servidor calculou.
                  detail: bps === 0 ? moneyCents(0)
                    : (() => { const cents = quote.data?.tipOptions?.find((o) => o.bps === bps)?.cents; return cents == null ? undefined : moneyCents(cents); })(),
                  // eslint-disable-next-line react-hooks/refs -- chooseTip só mexe no ref quando o botão é tocado, não no render
                  selected: tipBps === bps && tipCents === 0, onPress: () => chooseTip(bps, ''),
                })),
                customCents: tipCents,
                onCustomChange: (text) => chooseTip(0, centsFromDigits(text)),
              } : undefined}
              coupon={{ value: couponInput, onChangeText: setCouponInput, action: couponInput.trim() ? 'apply' : couponCode ? 'remove' : null, onAction: applyCoupon, refusal: coupon.data?.refusal }}
              // Só quando há cobrança online: sem ela, o pagamento é no balcão e o CPF é pedido lá.
              receiptDocument={!zeroTotal && !payAtCounter ? { value: receiptDoc, onChange: setReceiptDoc } : undefined}
              payerDocument={{ required: needsDocument, value: document, onChange: setDocument }}
              scrollRef={scrollRef}
              summary={summary}
              totalCents={quote.data ? quote.data.totalCents - (payAtCounter ? quote.data.tipCents : 0) : null}
              onRetryTotal={quote.isError ? () => void quote.refetch() : undefined}
              paying={place.isPending}
              disabled={!cart.items.length || !policyAccepted || couponPending}
              onPay={confirmAndPlace}
              declined={declined}
              onDismissDecline={() => setDeclined(null)}
            >
              {farAway && distance != null && (
                <View style={styles.warnCard} accessibilityRole="alert">
                  <Ionicons name="location-outline" size={18} color={colors.warning ?? colors.primary} />
                  <Text style={styles.warnText}>
                    {`Você está a ${formatDistance(distance)} do restaurante. Confira se dá tempo de retirar antes do prazo.`}
                  </Text>
                </View>
              )}
              <View style={styles.policyCard}>
                <Text style={styles.sectionTitle}>Política de retirada</Text>
                <Text style={styles.policyText}>{policyText}</Text>
                <TouchableOpacity
                  style={styles.policyRow}
                  onPress={() => setPolicyAccepted((value) => !value)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: policyAccepted }}
                  accessibilityLabel="Li e aceito a política de retirada"
                >
                  <Ionicons
                    name={policyAccepted ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={policyAccepted ? colors.primary : colors.foregroundSecondary}
                  />
                  <Text style={styles.policyAccept}>Li e aceito a política de retirada</Text>
                </TouchableOpacity>
              </View>
            </PaymentSheet>
            </>
          )}
        </ScrollView>
      </View>
    </ScreenContainer>
  );
}
