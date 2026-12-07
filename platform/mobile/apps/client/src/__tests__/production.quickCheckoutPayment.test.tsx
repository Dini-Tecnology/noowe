import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import QuickServiceCheckoutScreen from '../screens/production/QuickServiceCheckoutScreen';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('react-native-qrcode-svg', () => 'QRCode');
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn().mockResolvedValue({ type: 'dismiss' }) }));
jest.mock('expo-crypto', () => { let n = 0; return { randomUUID: () => `key-${++n}` }; });
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
const mockPolicies = jest.fn().mockReturnValue(null);
jest.mock('../hooks/useServiceTypeFeatures', () => ({ useServiceTypeFor: () => ({ policies: mockPolicies() }) }));
const mockTipQuote = jest.fn();
const mockOrderCoupon = jest.fn();
const mockOrderCouponRemove = jest.fn();
const mockCouponPreview = jest.fn();
jest.mock('../services/bill-shares', () => ({ billShares: { checkoutQuote: (...a: unknown[]) => mockTipQuote(...a), applyCouponToOrder: (...a: unknown[]) => mockOrderCoupon(...a), removeCouponFromOrder: (...a: unknown[]) => mockOrderCouponRemove(...a), couponPreview: (...a: unknown[]) => mockCouponPreview(...a) } }));
const mockCards = jest.fn();
jest.mock('../services/saved-cards', () => ({ savedCards: { list: (...a: unknown[]) => mockCards(...a) } }));
jest.mock('react-native-svg', () => ({ SvgXml: 'SvgXml' }));
jest.mock('../hooks/useDistanceToRestaurant', () => ({ useDistanceToRestaurant: () => null }));
const mockClearCart = jest.fn();
const mockSetRestaurant = jest.fn();
const mockAddItem = jest.fn();
jest.mock('@/shared/contexts/CartContext', () => ({ useCart: () => ({
  restaurantId: 'r1', restaurantName: 'Burger', serviceModel: null, total: 30, itemCount: 1, clearCart: mockClearCart,
  setRestaurant: mockSetRestaurant, addItem: mockAddItem, setServiceModel: jest.fn(),
  checkoutKey: 'k-carrinho-salvo', renewCheckoutKey: jest.fn(),
  items: [{ id: 'c1', menuItemId: 'm1', quantity: 1, price: 30, name: 'Lanche' }],
}) }));
const mockMode = jest.fn();
const mockPlace = jest.fn();
const mockStart = jest.fn();
const mockGetOrder = jest.fn();
const mockPayAtCounter = jest.fn();
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: {
  getRestaurant: async () => ({ name: 'Burger' }),
  getOrderPaymentMode: (...a: unknown[]) => mockMode(...a),
  placeOrder: (...a: unknown[]) => mockPlace(...a),
  startPayment: (...a: unknown[]) => mockStart(...a),
  refreshQuickService: async () => undefined,
  getOrder: (...a: unknown[]) => mockGetOrder(...a),
  confirmSimulatedPix: jest.fn(),
  payAtCounter: (...a: unknown[]) => mockPayAtCounter(...a),
} }));
jest.spyOn(require('react-native').Alert, 'alert').mockImplementation(() => undefined);

const charge = { transactionId: 'tx1', orderId: 'o1', paymentStatus: 'pending', idempotentReplay: false, simulated: false, fulfillmentStatus: null, pixCode: null, paymentExpiresAt: null, checkoutUrl: null };

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  const nav = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() };
  const view = render(<QueryClientProvider client={client}><QuickServiceCheckoutScreen navigation={nav} route={{ params: { callName: 'Ana' } }} /></QueryClientProvider>);
  return { view, nav, client };
}
async function acceptAndPay(view: ReturnType<typeof render>) {
  await waitFor(() => expect(mockMode).toHaveBeenCalled());
  fireEvent.press(view.getByLabelText('Li e aceito a política de retirada'));
  fireEvent.press(view.getByTestId('pay-button'));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockMode.mockResolvedValue('asaas');
  mockPlace.mockResolvedValue({ id: 'o1' });
  mockTipQuote.mockResolvedValue({ tipCents: 0, totalCents: 3000, convenienceCents: 0 });
  mockGetOrder.mockResolvedValue({ id: 'o1', paymentStatus: 'pending', fulfillmentStatus: 'pending' });
  mockCards.mockResolvedValue([]);
});

test('oferece só o que o provedor cobra de verdade', async () => {
  const { view, client } = renderScreen();
  await waitFor(() => expect(mockMode).toHaveBeenCalledWith('r1'));
  expect(view.getByText('Pix')).toBeTruthy();
  expect(view.getByText('Adicionar novo cartão')).toBeTruthy();
  for (const label of ['Apple Pay', 'Google Pay', 'TAP to Pay', 'Carteira']) expect(view.queryByText(label)).toBeNull();
  client.clear();
});

test('PIX real: mostra o código do provedor e só conclui quando o servidor confirmar', async () => {
  mockStart.mockResolvedValue({ ...charge, pixCode: '00020126-pix-real' });
  const { view, nav, client } = renderScreen();
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByText('00020126-pix-real')).toBeTruthy());
  expect(mockStart).toHaveBeenCalledWith(expect.objectContaining({ orderId: 'o1', restaurantId: 'r1', paymentMethod: 'pix' }));
  expect(view.queryByLabelText('Simular pagamento')).toBeNull();
  expect(nav.replace).not.toHaveBeenCalled();
  mockGetOrder.mockResolvedValue({ id: 'o1', paymentStatus: 'confirmed', fulfillmentStatus: 'pending' });
  fireEvent.press(view.getByLabelText('Já paguei'));
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('OrderDetail', { orderId: 'o1' }));
  client.clear();
});

test('cartão salvo: cobra pelo id do cartão, sem abrir a página do Asaas, e fica aguardando o servidor', async () => {
  mockCards.mockResolvedValue([{ id: 'c1', brand: 'visa', lastFour: '4242', isDefault: true }]);
  mockStart.mockResolvedValue({ ...charge, cardResult: 'pending' });
  const { view, nav, client } = renderScreen();
  fireEvent.press(await view.findByTestId('saved-card-c1'));
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByText('Aguardando confirmação')).toBeTruthy());
  expect(mockStart).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: 'credit_card', paymentMethodId: 'c1' }));
  expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  expect(nav.replace).not.toHaveBeenCalled();
  client.clear();
});

test('cartão recusado: mostra o motivo e deixa escolher outro, com outra chave', async () => {
  mockCards.mockResolvedValue([{ id: 'c1', brand: 'visa', lastFour: '4242', isDefault: true }, { id: 'c2', brand: 'mastercard', lastFour: '5555', isDefault: false }]);
  mockStart.mockResolvedValueOnce({ ...charge, cardResult: 'declined', declineReason: 'Saldo insuficiente' });
  mockStart.mockResolvedValueOnce({ ...charge, paymentStatus: 'confirmed', cardResult: 'approved' });
  const { view, nav, client } = renderScreen();
  fireEvent.press(await view.findByTestId('saved-card-c1'));
  await acceptAndPay(view);
  expect(await view.findByText('Cartão recusado')).toBeTruthy();
  expect(view.getByText('Saldo insuficiente')).toBeTruthy();
  fireEvent.press(view.getByText('Tentar outro cartão'));
  expect(view.queryByText('Cartão recusado')).toBeNull();
  expect(view.getByTestId('saved-card-c2').props.accessibilityState).toEqual({ selected: true });
  fireEvent.press(view.getByTestId('pay-button'));
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('OrderDetail', { orderId: 'o1' }));
  expect(mockStart.mock.calls[1][0]).toEqual(expect.objectContaining({ paymentMethodId: 'c2' }));
  expect(mockStart.mock.calls[1][0].idempotencyKey).not.toBe(mockStart.mock.calls[0][0].idempotencyKey);
  client.clear();
});

test('cartão sem cadastro (card_required_saved) leva para "Adicionar cartão"', async () => {
  mockCards.mockResolvedValue([{ id: 'c1', brand: 'visa', lastFour: '4242', isDefault: true }]);
  mockStart.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'card_required_saved' }));
  const { view, nav, client } = renderScreen();
  fireEvent.press(await view.findByTestId('saved-card-c1'));
  await acceptAndPay(view);
  await waitFor(() => expect(nav.navigate).toHaveBeenCalledWith('AddCard', { restaurantId: 'r1' }));
  client.clear();
});

test('CPF exigido na primeira cobrança é pedido e reenviado com a mesma chave', async () => {
  mockStart.mockRejectedValueOnce(Object.assign(new Error('Informe seu CPF'), { code: 'payer_document_required' }));
  mockStart.mockResolvedValueOnce({ ...charge, pixCode: 'pix-2' });
  const { view, client } = renderScreen();
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByLabelText('CPF do pagador')).toBeTruthy());
  fireEvent.changeText(view.getByLabelText('CPF do pagador'), '123.456.789-09');
  fireEvent.press(view.getByTestId('pay-button'));
  await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(2));
  expect(mockStart.mock.calls[1][0]).toEqual(expect.objectContaining({ payerCpfCnpj: '12345678909', idempotencyKey: mockStart.mock.calls[0][0].idempotencyKey }));
  client.clear();
});

// RV-05 (decisão provisória de 29/11): sem pagamento online, qualquer valor vira "Pague no balcão".
test('restaurante sem pagamento online: acima do mínimo também faz o pedido para pagar no balcão', async () => {
  mockMode.mockResolvedValue('unavailable');
  mockPayAtCounter.mockResolvedValue({ orderId: 'o1', orderNumber: '8' });
  const { view, client } = renderScreen();
  await waitFor(() => expect(view.getByText('Este restaurante não recebe pelo app. Faça o pedido e pague no balcão.')).toBeTruthy());
  expect(view.queryByTestId('receipt-document-switch')).toBeNull();
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByText('Pague no balcão · Pedido nº 8')).toBeTruthy());
  expect(mockPayAtCounter).toHaveBeenCalledWith('o1');
  expect(mockStart).not.toHaveBeenCalled();
  client.clear();
});

test('gorjeta do Quick: sem padrão no restaurante, nada vem marcado', async () => {
  mockPolicies.mockReturnValue({ feeOrTipMode: 'tip', tipPresetsBps: [1000, 1500], tipDefaultBps: null });
  mockStart.mockResolvedValue({ ...charge, pixCode: 'pix' });
  const { view, client } = renderScreen();
  await waitFor(() => expect(view.getByText('Gorjeta (opcional)')).toBeTruthy());
  expect(view.getByText('10%')).toBeTruthy();
  await acceptAndPay(view);
  await waitFor(() => expect(mockStart).toHaveBeenCalledWith(expect.objectContaining({ tipBps: 0, tipCents: 0 })));
  mockPolicies.mockReturnValue(null);
  client.clear();
});

test('gorjeta do Quick: percentual escolhido vai ao servidor, que faz a conta', async () => {
  mockPolicies.mockReturnValue({ feeOrTipMode: 'tip', tipPresetsBps: [1000], tipDefaultBps: null });
  mockTipQuote.mockResolvedValue({ tipCents: 300, totalCents: 3300, convenienceCents: 0 });
  mockStart.mockResolvedValue({ ...charge, pixCode: 'pix' });
  const { view, client } = renderScreen();
  fireEvent.press(await view.findByText('10%'));
  await waitFor(() => expect(mockTipQuote).toHaveBeenCalledWith('r1', 3000, { scheduled: false, tipBps: 1000, tipCents: 0 }));
  await waitFor(() => expect(view.getAllByText(/33,00/).length).toBeGreaterThan(0));
  await acceptAndPay(view);
  await waitFor(() => expect(mockStart).toHaveBeenCalledWith(expect.objectContaining({ tipBps: 1000, tipCents: 0 })));
  mockPolicies.mockReturnValue(null);
  client.clear();
});

test('restaurante em modo taxa não oferece gorjeta no Quick', async () => {
  mockPolicies.mockReturnValue({ feeOrTipMode: 'service_fee', tipPresetsBps: [1000], tipDefaultBps: null });
  const { view, client } = renderScreen();
  await waitFor(() => expect(mockMode).toHaveBeenCalled());
  expect(view.queryByText('Gorjeta (opcional)')).toBeNull();
  mockPolicies.mockReturnValue(null);
  client.clear();
});

test('taxa de conveniência: a linha só aparece com o parâmetro ligado, e o total vem do servidor (M3)', async () => {
  mockTipQuote.mockResolvedValue({ tipCents: 0, totalCents: 3099, convenienceCents: 99 });
  const { view, client } = renderScreen();
  expect(await view.findByText('Taxa de conveniência NOOWE')).toBeTruthy();
  await waitFor(() => expect(view.getAllByText(/30,99/).length).toBeGreaterThan(0));
  client.clear();
});

test('taxa de conveniência desligada: a linha não aparece', async () => {
  const { view, client } = renderScreen();
  await waitFor(() => expect(mockTipQuote).toHaveBeenCalled());
  expect(view.queryByText('Taxa de conveniência NOOWE')).toBeNull();
  client.clear();
});

test('cupom no pedido: mostra o desconto antes, aplica antes de cobrar; recusado não cobra e diz o motivo (P3)', async () => {
  mockStart.mockResolvedValue({ ...charge, pixCode: 'pix' });
  mockCouponPreview.mockImplementation(async (_r: string, code: string | null, amount: number) => (code ? { discountCents: 500, amountCents: amount - 500, refusal: null } : { discountCents: 0, amountCents: amount, refusal: null }));
  mockOrderCoupon.mockRejectedValueOnce(Object.assign(new Error('Pedido mínimo de R$ 80,00'), { code: 'P0017' })).mockResolvedValue(undefined);
  const { view, client } = renderScreen();
  fireEvent.changeText(view.getByLabelText('Cupom'), 'DEZ');
  fireEvent.press(view.getByText('Aplicar'));
  await waitFor(() => expect(view.getByText(/− R\$\s5,00/)).toBeTruthy());
  await acceptAndPay(view);
  await waitFor(() => expect(require('react-native').Alert.alert).toHaveBeenCalledWith('Cupom não aplicado', 'Pedido mínimo de R$ 80,00'));
  expect(mockStart).not.toHaveBeenCalled();
  fireEvent.press(view.getByTestId('pay-button'));
  await waitFor(() => expect(mockStart).toHaveBeenCalled());
  expect(mockOrderCoupon).toHaveBeenLastCalledWith('o1', 'DEZ');
  client.clear();
});

test('cupom recusado na prévia diz o motivo, e não vai ao pedido', async () => {
  mockStart.mockResolvedValue({ ...charge, pixCode: 'pix' });
  mockCouponPreview.mockImplementation(async (_r: string, code: string | null, amount: number) => (code ? { discountCents: 0, amountCents: amount, refusal: 'Você já usou este cupom' } : { discountCents: 0, amountCents: amount, refusal: null }));
  mockOrderCoupon.mockClear();
  const { view, client } = renderScreen();
  fireEvent.changeText(view.getByLabelText('Cupom'), 'USADO');
  fireEvent.press(view.getByText('Aplicar'));
  expect(await view.findByText('Você já usou este cupom')).toBeTruthy();
  await acceptAndPay(view);
  await waitFor(() => expect(mockStart).toHaveBeenCalled());
  expect(mockOrderCoupon).not.toHaveBeenCalled();
  client.clear();
});

test('CPF na nota: inválido avisa antes de criar o pedido; válido vai na cobrança', async () => {
  mockStart.mockResolvedValue({ ...charge, pixCode: 'pix-3' });
  const alert = require('react-native').Alert.alert as jest.Mock;
  const { view, client } = renderScreen();
  await waitFor(() => expect(view.getByTestId('receipt-document-switch')).toBeTruthy());
  fireEvent(view.getByTestId('receipt-document-switch'), 'valueChange', true);
  fireEvent.changeText(await view.findByTestId('receipt-document-input'), '111.111.111-11');
  await acceptAndPay(view);
  await waitFor(() => expect(alert).toHaveBeenCalledWith('CPF na nota', expect.stringContaining('Confira o CPF')));
  expect(mockStart).not.toHaveBeenCalled();
  expect(mockPlace).not.toHaveBeenCalled();
  fireEvent.changeText(view.getByTestId('receipt-document-input'), '52998224725');
  fireEvent.press(view.getByTestId('pay-button'));
  await waitFor(() => expect(mockStart).toHaveBeenCalledWith(expect.objectContaining({ receiptDocument: '52998224725' })));
  client.clear();
});

// Decisão de 27/11: sem pagamento online, o pedido abaixo do mínimo ainda pode ser feito para pagar no balcão.
test('restaurante sem pagamento online: abaixo do mínimo faz o pedido para pagar no balcão', async () => {
  mockMode.mockResolvedValue('unavailable');
  mockTipQuote.mockResolvedValue({ tipCents: 0, totalCents: 300, convenienceCents: 0, pixAvailable: false, cardAvailable: false });
  mockPayAtCounter.mockResolvedValue({ orderId: 'o1', orderNumber: '7' });
  const { view, client } = renderScreen();
  await waitFor(() => expect(view.getByText('Fazer pedido e pagar no balcão')).toBeTruthy());
  expect(view.getByText('Este restaurante não recebe pelo app. Faça o pedido e pague no balcão.')).toBeTruthy();
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByText('Pague no balcão · Pedido nº 7')).toBeTruthy());
  expect(mockPayAtCounter).toHaveBeenCalledWith('o1');
  expect(mockStart).not.toHaveBeenCalled();
  client.clear();
});

test('RV-05: abaixo do mínimo online faz o pedido, não cobra e mostra "Pague no balcão" com o número', async () => {
  mockTipQuote.mockResolvedValue({ tipCents: 0, totalCents: 300, convenienceCents: 0, pixAvailable: false, cardAvailable: false });
  mockPayAtCounter.mockResolvedValue({ orderId: 'o1', orderNumber: '42' });
  const { view, nav, client } = renderScreen();
  await waitFor(() => expect(view.getByText('Fazer pedido e pagar no balcão')).toBeTruthy());
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByText('Pague no balcão · Pedido nº 42')).toBeTruthy());
  expect(mockPlace).toHaveBeenCalled();
  expect(mockPayAtCounter).toHaveBeenCalledWith('o1');
  expect(mockStart).not.toHaveBeenCalled();
  expect(nav.replace).not.toHaveBeenCalled();
  client.clear();
});

test.each([['pix_qr_failed', 'Pix não gerado'], ['pix_unavailable', 'Pix indisponível neste restaurante.']])(
  'PAG-04: %s mostra o motivo que veio do servidor',
  async (code, shown) => {
    const message = 'Pix indisponível neste restaurante.';
    mockStart.mockRejectedValue(Object.assign(new Error(message), { code }));
    const alert = require('react-native').Alert.alert as jest.Mock;
    const { view, client } = renderScreen();
    await waitFor(() => expect(view.getByText('Pix')).toBeTruthy());
    fireEvent.press(view.getByText('Pix'));
    await acceptAndPay(view);
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(alert.mock.calls.flat()).toContain(message);
    if (code === 'pix_qr_failed') expect(alert.mock.calls[0][0]).toBe(shown);
    client.clear();
  },
);

test('PADRONIZAÇÃO: o padrão da gorjeta vem marcado e o R$ de cada percentual vem do servidor', async () => {
  mockPolicies.mockReturnValue({ feeOrTipMode: 'tip', tipPresetsBps: [1000, 1500], tipDefaultBps: 1000 });
  mockTipQuote.mockResolvedValue({ tipCents: 311, totalCents: 3311, convenienceCents: 0, tipOptions: [{ bps: 1000, cents: 311 }, { bps: 1500, cents: 466 }] });
  const { view, client } = renderScreen();
  await waitFor(() => expect(mockTipQuote).toHaveBeenCalledWith('r1', 3000, expect.objectContaining({ tipBps: 1000 })));
  expect(await view.findByText(/R\$\s?4,66/)).toBeTruthy();
  client.clear();
});

test('pague no balcão: a gorjeta marcada não aparece nem soma, porque não vai no pedido', async () => {
  mockPolicies.mockReturnValue({ feeOrTipMode: 'tip', tipPresetsBps: [1000], tipDefaultBps: 1000 });
  mockMode.mockResolvedValue('unavailable');
  mockTipQuote.mockResolvedValue({ tipCents: 300, totalCents: 3300, convenienceCents: 0, tipOptions: [{ bps: 1000, cents: 300 }] });
  const { view, client } = renderScreen();
  await waitFor(() => expect(view.getByText(/Fazer pedido e pagar no balcão/)).toBeTruthy());
  await waitFor(() => expect(mockTipQuote).toHaveBeenCalled());
  expect(view.queryByText('Gorjeta (opcional)')).toBeNull();
  expect(view.queryByText(/R\$\s?33,00/)).toBeNull();
  client.clear();
});

test('F05: o Pix criado esvazia o carrinho na hora (mesmo que o app seja fechado) e a tela segue com o pedido', async () => {
  mockStart.mockResolvedValue({ ...charge, pixCode: 'pix-aberto' });
  const { view, client } = renderScreen();
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByText('pix-aberto')).toBeTruthy());
  expect(mockClearCart).toHaveBeenCalledTimes(1);
  expect(view.getByText('Burger')).toBeTruthy();
  client.clear();
});

test('F05: Pix vencido devolve os itens ao carrinho para gerar outro pedido', async () => {
  mockStart.mockResolvedValue({ ...charge, pixCode: 'pix-vence' });
  mockGetOrder.mockResolvedValue({ id: 'o1', paymentStatus: 'pending', fulfillmentStatus: 'cancelled' });
  const { view, client } = renderScreen();
  await acceptAndPay(view);
  await waitFor(() => expect(view.getByLabelText('Gerar novo Pix')).toBeTruthy());
  fireEvent.press(view.getByLabelText('Gerar novo Pix'));
  expect(mockSetRestaurant).toHaveBeenCalledWith('r1', 'Burger');
  expect(mockAddItem).toHaveBeenCalledWith({ menuItemId: 'm1', quantity: 1, price: 30, name: 'Lanche' });
  client.clear();
});

test('F05/F36: o pedido sai com a chave salva no carrinho', async () => {
  mockCards.mockResolvedValue([]);
  const { view, client } = renderScreen();
  await acceptAndPay(view);
  await waitFor(() => expect(mockPlace).toHaveBeenCalledWith(expect.objectContaining({ idempotencyKey: 'k-carrinho-salvo' })));
  client.clear();
});

test('F12: cotação que falha vira "Tentar de novo", e o resumo diz "Seu pedido"', async () => {
  mockCards.mockResolvedValue([]);
  mockTipQuote.mockRejectedValue(new Error('rede'));
  const { view, client } = renderScreen();
  expect(await view.findByText('Seu pedido')).toBeTruthy();
  const retry = await view.findByTestId('retry-total', {}, { timeout: 8000 });
  mockTipQuote.mockResolvedValue({ tipCents: 0, totalCents: 3000, convenienceCents: 0 });
  fireEvent.press(retry);
  await waitFor(() => expect(view.getAllByText(/R\$\s30,00/).length).toBeGreaterThan(0));
  client.clear();
}, 15000);
