import React from 'react';
import { fireEvent, render, waitFor, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SplitBillScreen from '../screens/production/SplitBillScreen';
import SharePaymentScreen from '../screens/production/SharePaymentScreen';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('react-native-qrcode-svg', () => 'QRCode');
jest.mock('expo-crypto', () => ({ randomUUID: () => 'key-1' }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../hooks/useServiceTypeFeatures', () => ({
  useServiceTypeFor: () => ({ capabilities: { splitModes: ['by_owner', 'equal', 'by_item', 'fixed_amount'] } }),
}));
const mockComplete = jest.fn().mockResolvedValue(undefined);
let mockVisit: { restaurantId: string; tableSessionId: string } | null = { restaurantId: 'r1', tableSessionId: 's1' };
jest.mock('../contexts/VisitSessionContext', () => ({
  useVisitSession: () => ({ session: mockVisit, completeCheckout: mockComplete }),
}));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: {
  getTableBill: async () => ({
    tableSessionId: 's1', items: [{ orderItemId: 'i1', name: 'Pizza', quantity: 1, totalPrice: 40, dinerName: 'Ana' }],
    participants: [{ dinerId: 'p-me', displayName: 'Ana', isMe: true, isHost: true }, { dinerId: 'p-bia', displayName: 'Bia', isMe: false }],
  }),
} }));
const mockPreview = jest.fn();
const mockCommit = jest.fn();
const mockList = jest.fn();
const mockPay = jest.fn();
const mockTips = jest.fn();
const mockSavedCards = jest.fn();
const mockSummary = jest.fn();
const mockQuote = jest.fn();
const mockWaive = jest.fn();
const mockCoupon = jest.fn();
const mockLatestReceipt = jest.fn().mockResolvedValue(null);
const mockMyTaxDocument = jest.fn().mockResolvedValue(null);
jest.mock('../services/bill-shares', () => ({
  SPLIT_ERRORS: { P0012: 'A conta mudou. Confira os valores atualizados.' },
  billShares: {
    preview: (...a: unknown[]) => mockPreview(...a), commit: (...a: unknown[]) => mockCommit(...a),
    list: (...a: unknown[]) => mockList(...a), listClaims: async () => [], claimItem: jest.fn(),
    listSavedCards: (...a: unknown[]) => mockSavedCards(...a),
    latestReceiptId: (...a: unknown[]) => mockLatestReceipt(...a),
    summary: (...a: unknown[]) => mockSummary(...a),
    tipQuote: (...a: unknown[]) => mockQuote(...a),
    setFeeWaived: (...a: unknown[]) => mockWaive(...a),
    applyCoupon: (...a: unknown[]) => mockCoupon(...a), removeCoupon: jest.fn(),
    tipOptions: (...a: unknown[]) => mockTips(...a), pay: (...a: unknown[]) => mockPay(...a), abandon: jest.fn(),
    subscribe: () => ({ unsubscribe: jest.fn() }),
    myTaxDocument: (...a: unknown[]) => mockMyTaxDocument(...a),
  },
}));
jest.mock('../services/saved-cards', () => ({ savedCards: { list: (...a: unknown[]) => mockSavedCards(...a) } }));
jest.mock('react-native-svg', () => ({ SvgXml: 'SvgXml' }));
jest.spyOn(require('react-native').Alert, 'alert').mockImplementation(() => undefined);

const baseSummary = {
  consumptionCents: 8832, paidCents: 0, pendingCents: 0, balanceCents: 8832, settled: false, feeOrTipMode: 'tip', feeBps: 0,
  tipPresetsBps: [1000, 1500, 2000], tipDefaultBps: 1000, leftWithoutPaying: [], itemsRemaining: [],
};

const plan = {
  mode: 'equal', balanceCents: 8832, totalRemCents: 9715, unassignedCents: 0, version: 'v1', adjusted: false, feeOrTipMode: 'service_fee', feeBps: 1000,
  shares: [
    { participantId: 'p-me', mode: 'equal', baseCents: 4416, feeCents: 442, amountCents: 4858, tipCents: 0, chargeCents: 4858, feeWaived: false },
    { participantId: 'p-bia', mode: 'equal', baseCents: 4416, feeCents: 441, amountCents: 4857, tipCents: 0, chargeCents: 4857, feeWaived: false },
  ],
};

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
const normalize = (text: string) => text.replace(/ /g, ' ');

beforeEach(() => {
  jest.clearAllMocks();
  mockSummary.mockResolvedValue(baseSummary);
  mockQuote.mockImplementation(async (amountCents: number, tip: { tipCents: number }) => ({ tipCents: tip.tipCents, totalCents: amountCents + tip.tipCents }));
});

test('dividir: mostra as parcelas calculadas pelo servidor e confirma com a versão vista', async () => {
  mockPreview.mockResolvedValue(plan);
  mockCommit.mockResolvedValue(['sh1', 'sh2']);
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const screen = renderWithClient(<SplitBillScreen route={{ params: { tableSessionId: 's1', restaurantName: 'Casa' } }} navigation={navigation} />);
  fireEvent.press(await screen.findByText('Partes Iguais'));
  await waitFor(() => expect(screen.getAllByText(/R\$\s48,58/).length).toBeGreaterThan(0));
  expect(screen.getByText(/R\$\s48,57/)).toBeTruthy();
  fireEvent.press(screen.getByText('Confirmar e ir para o pagamento'));
  await waitFor(() => expect(mockCommit).toHaveBeenCalledWith(expect.objectContaining({ tableSessionId: 's1', mode: 'equal', version: 'v1' })));
  await waitFor(() => expect(navigation.navigate).toHaveBeenCalledWith('SharePayment', { tableSessionId: 's1', restaurantName: 'Casa' }));
});

test('dividir: conta que mudou (P0012) não navega e pede novo cálculo', async () => {
  mockPreview.mockResolvedValue(plan);
  mockCommit.mockRejectedValue(Object.assign(new Error('x'), { code: 'P0012' }));
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const screen = renderWithClient(<SplitBillScreen route={{ params: { tableSessionId: 's1' } }} navigation={navigation} />);
  fireEvent.press(await screen.findByText('Partes Iguais'));
  await screen.findByText('Como fica');
  fireEvent.press(screen.getByText('Confirmar e ir para o pagamento'));
  await waitFor(() => expect(mockPreview.mock.calls.length).toBeGreaterThan(1));
  expect(navigation.navigate).not.toHaveBeenCalled();
});

test('valor fixo: o campo é máscara de centavos e o app envia inteiros', async () => {
  mockPreview.mockResolvedValue({ ...plan, mode: 'fixed_amount', shares: [plan.shares[0]] });
  const screen = renderWithClient(<SplitBillScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);
  fireEvent.press(await screen.findByText('Valor Fixo'));
  fireEvent.changeText(await screen.findByLabelText('Valor a pagar'), '3000');
  await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('s1', 'fixed_amount', { amountCents: 3000 }));
});

test('valor fixo: acima do saldo, avisa e mostra consumo e taxa antes de confirmar (G5, 4 e 11)', async () => {
  mockPreview.mockResolvedValue({
    ...plan, mode: 'fixed_amount', adjusted: true, balanceCents: 5000,
    shares: [{ participantId: 'p-me', mode: 'fixed_amount', baseCents: 5000, feeCents: 500, amountCents: 5500, tipCents: 0, chargeCents: 5500, feeWaived: false }],
  });
  const screen = renderWithClient(<SplitBillScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);
  fireEvent.press(await screen.findByText('Valor Fixo'));
  fireEvent.changeText(await screen.findByLabelText('Valor a pagar'), '999900');
  expect(await screen.findByText(/Restam só/)).toBeTruthy();
  expect(screen.getByText('Consumo')).toBeTruthy();
  expect(screen.getByText('Taxa de serviço (opcional)')).toBeTruthy();
});

test('valor fixo em modo gorjeta: percentual vai em bps e valor livre vai à parte (G5, 12)', async () => {
  mockPreview.mockResolvedValue({ ...plan, mode: 'fixed_amount', feeOrTipMode: 'tip', feeBps: 0, shares: [plan.shares[0]] });
  const screen = renderWithClient(<SplitBillScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);
  fireEvent.press(await screen.findByText('Valor Fixo'));
  fireEvent.changeText(await screen.findByLabelText('Valor a pagar'), '5000');
  fireEvent.press(await screen.findByText('10%'));
  await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('s1', 'fixed_amount', { amountCents: 5000, tipBps: 1000 }));
  fireEvent.changeText(screen.getByLabelText('Gorjeta em valor'), '300');
  await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('s1', 'fixed_amount', { amountCents: 5000, tipCents: 300 }));
});

test('valor fixo com gorjeta: "Como fica" mostra o total que sai do cartão (G5, 11 e 12)', async () => {
  mockPreview.mockResolvedValue({
    ...plan, mode: 'fixed_amount', feeOrTipMode: 'tip', feeBps: 0,
    shares: [{ participantId: 'p-me', mode: 'fixed_amount', baseCents: 4545, feeCents: 0, amountCents: 4545, tipCents: 455, chargeCents: 5000, feeWaived: false }],
  });
  const screen = renderWithClient(<SplitBillScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);
  fireEvent.press(await screen.findByText('Valor Fixo'));
  fireEvent.changeText(await screen.findByLabelText('Valor a pagar'), '5000');
  await waitFor(() => expect(screen.getAllByText(/R\$\s50,00/).length).toBeGreaterThan(0));
  expect(screen.getByText(/R\$\s45,45/)).toBeTruthy();
  expect(screen.getByText(/R\$\s4,55/)).toBeTruthy();
});

test('partes iguais: ajustar o número de pessoas manda só esse número (G5)', async () => {
  mockPreview.mockResolvedValue(plan);
  const screen = renderWithClient(<SplitBillScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);
  fireEvent.press(await screen.findByText('Partes Iguais'));
  fireEvent.press(await screen.findByLabelText('Mais uma pessoa'));
  await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('s1', 'equal', { people: 3 }));
  expect(screen.getByText(/Você paga a sua parte/)).toBeTruthy();
});

const myShare = { id: 'sh1', participantId: 'p-me', mode: 'equal', baseCents: 4416, feeCents: 442, amountCents: 4858, tipCents: 0, feeWaived: false, status: 'open' };

test('modo taxa: sem gorjeta; a taxa é opcional e retirar vai para o servidor (G5, 6)', async () => {
  mockSummary.mockResolvedValue({ ...baseSummary, feeOrTipMode: 'service_fee', feeBps: 1000 });
  mockList.mockResolvedValue([myShare]);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 4858, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix', expiresAt: null }, alreadyPaid: false });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  expect(await screen.findByText('Taxa de serviço (opcional)')).toBeTruthy();
  expect(screen.queryByText('Gorjeta (opcional)')).toBeNull();
  expect(mockTips).not.toHaveBeenCalled();
  fireEvent(screen.getByTestId('service-fee-switch'), 'valueChange', false);
  await waitFor(() => expect(mockWaive.mock.calls[0]).toEqual(['sh1', true]));
  await waitFor(() => expect(screen.getAllByText(/R\$\s48,58/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ tipCents: 0 })));
});

test('modo gorjeta: gorjeta em valor livre, com total vindo do servidor (G5, 12)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue([{ percent: 10, cents: 442, totalCents: 5300 }]);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 5158, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix', expiresAt: null }, alreadyPaid: false });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  fireEvent.changeText(await screen.findByLabelText('Gorjeta em valor'), '300');
  await waitFor(() => expect(mockQuote).toHaveBeenCalledWith(4858, { tipCents: 300 }));
  await waitFor(() => expect(screen.getAllByText(/R\$\s51,58/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ tipCents: 300 })));
});

test('valor fixo: a gorjeta já escolhida não é refeita na tela de pagamento', async () => {
  mockList.mockResolvedValue([{ ...myShare, mode: 'fixed_amount', tipCents: 455 }]);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 5313, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix', expiresAt: null }, alreadyPaid: false });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  expect(screen.queryByText('Gorjeta (opcional)')).toBeNull();
  await waitFor(() => expect(mockQuote).toHaveBeenCalledWith(4858, { tipCents: 455 }));
  await waitFor(() => expect(screen.getAllByText(/R\$\s53,13/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ tipCents: 455 })));
});

test('pagamento: conta que mudou não cobra e volta para escolher de novo', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue([{ percent: 10, cents: 442, totalCents: 5300 }]);
  mockPay.mockRejectedValue(Object.assign(new Error('x'), { code: 'bill_changed' }));
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await waitFor(() => expect(screen.getAllByText(/R\$\s53,00/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(require('react-native').Alert.alert).toHaveBeenCalledWith('A conta mudou', expect.any(String), expect.anything()));
});

test('cupom: vai ao servidor, e a mensagem de por que não vale chega à pessoa (P3)', async () => {
  mockList.mockResolvedValue([{ ...myShare, couponDiscountCents: 0 }]);
  mockTips.mockResolvedValue([{ percent: 10, cents: 442, totalCents: 5300 }]);
  mockCoupon.mockRejectedValueOnce(new Error('Válido de terça a quinta, das 15h às 18h')).mockResolvedValue(undefined);
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  fireEvent.changeText(await screen.findByLabelText('Cupom'), 'dez');
  fireEvent.press(screen.getByText('Aplicar'));
  await waitFor(() => expect(mockCoupon).toHaveBeenCalledWith('sh1', 'dez'));
  await waitFor(() => expect(require('react-native').Alert.alert).toHaveBeenCalledWith('Cupom não aplicado', 'Válido de terça a quinta, das 15h às 18h'));
});

test('cupom digitado e não aplicado trava o pagamento, para o desconto não sumir (P3)', async () => {
  mockList.mockResolvedValue([{ ...myShare, couponDiscountCents: 0 }]);
  mockTips.mockResolvedValue([{ percent: 10, cents: 442, totalCents: 5300 }]);
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  fireEvent.changeText(await screen.findByLabelText('Cupom'), 'dez');
  fireEvent.press(screen.getByTestId('pay-button'));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(mockPay).not.toHaveBeenCalled();
});

test('cupom aplicado aparece no resumo, com o valor do servidor', async () => {
  mockList.mockResolvedValue([{ ...myShare, couponDiscountCents: 500 }]);
  mockTips.mockResolvedValue([]);
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  expect((await screen.findAllByText('Cupom')).length).toBe(2);
  expect(screen.getByText(/− R\$\s5,00/)).toBeTruthy();
  expect(screen.getByText('Remover')).toBeTruthy();
});

const tips = [
  { percent: 10, cents: 486, totalCents: 5344 },
  { percent: 15, cents: 729, totalCents: 5587 }, { percent: 20, cents: 972, totalCents: 5830 },
];

test('pagamento: total e gorjeta vêm do servidor; PIX é criado em centavos com a gorjeta escolhida', async () => {
  mockList.mockResolvedValue([myShare, { ...myShare, id: 'sh2', participantId: 'p-bia', amountCents: 4857 }]);
  mockTips.mockResolvedValue(tips);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 5344, expiresAt: null, checkoutUrl: null, pix: { payload: '000201-pix', expiresAt: null }, alreadyPaid: false });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1', restaurantName: 'Casa' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  await waitFor(() => expect(screen.getAllByText(/R\$\s53,44/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ shareId: 'sh1', method: 'pix', tipCents: 486, idempotencyKey: 'key-1' })));
  expect(await screen.findByText('Pague com Pix')).toBeTruthy();
  expect(screen.getByText('000201-pix')).toBeTruthy();
});

test('pagamento: pagamento só vale quando o servidor marca a parcela como paga', async () => {
  mockList.mockResolvedValue([{ ...myShare, status: 'paid' }]);
  mockTips.mockResolvedValue(tips);
  const reset = jest.fn();
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset }} />);
  expect(await screen.findByText('Pagamento confirmado')).toBeTruthy();
  fireEvent.press(screen.getByText('Concluir'));
  await waitFor(() => expect(mockComplete).toHaveBeenCalledWith('s1'));
  expect(reset).toHaveBeenCalled();
});

test('pagamento: a parcela que some com a tela aberta vira "A mesa mudou" (F34/F35)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const screen = render(<QueryClientProvider client={client}><SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} /></QueryClientProvider>);
  expect(await screen.findByText('Forma de pagamento')).toBeTruthy();
  // O servidor não devolve parcela substituída: a lista simplesmente vem sem a minha.
  mockList.mockResolvedValue([]);
  await act(() => client.invalidateQueries({ queryKey: ['bill-shares', 's1'] }));
  expect(await screen.findByText('A mesa mudou')).toBeTruthy();
  client.clear();
});

test('pagamento: quem saiu sem pagar entra na parcela nova do titular, com o valor do servidor (F35)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const screen = render(<QueryClientProvider client={client}><SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} /></QueryClientProvider>);
  expect(await screen.findByText('Forma de pagamento')).toBeTruthy();
  expect(screen.queryByText('A mesa mudou e a divisão foi refeita')).toBeNull();
  // Bia saiu: o servidor troca a parcela do titular por outra, com a parte dela, e o resumo diz quanto ela deixou.
  mockSummary.mockResolvedValue({ ...baseSummary, leftWithoutPaying: [{ participantId: 'p-bia', name: 'Bia', leftCents: 4416 }] });
  mockList.mockResolvedValue([{ ...myShare, id: 'sh9', baseCents: 8832, amountCents: 9715, feeCents: 883 }]);
  await act(() => client.invalidateQueries({ queryKey: ['bill-shares', 's1'] }));
  expect(await screen.findByText('A mesa mudou e a divisão foi refeita')).toBeTruthy();
  expect(await screen.findByText('Inclui a parte de Bia')).toBeTruthy();
  expect(screen.getAllByText(/R\$\s44,16/).length).toBeGreaterThan(0);
  client.clear();
});

test('F37: pagou, é convidado a avaliar a experiência, mesmo depois que a mesa fecha e a visita se limpa', async () => {
  mockList.mockResolvedValue([{ ...myShare, status: 'paid' }]);
  const reset = jest.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const ui = (n: number) => <QueryClientProvider client={client}><SharePaymentScreen route={{ params: { tableSessionId: 's1', restaurantName: 'Casa', n } }} navigation={{ goBack: jest.fn(), reset }} /></QueryClientProvider>;
  const screen = render(ui(1));
  await screen.findByTestId('share-review');
  mockVisit = null;
  screen.rerender(ui(2));
  fireEvent.press(screen.getByTestId('share-review'));
  mockVisit = { restaurantId: 'r1', tableSessionId: 's1' };
  await waitFor(() => expect(reset).toHaveBeenCalledWith({ index: 1, routes: [{ name: 'Main' }, { name: 'Review', params: { orderId: null, restaurantId: 'r1', restaurantName: 'Casa' } }] }));
  expect(mockComplete).toHaveBeenCalledWith('s1');
});

test('pagamento: CPF exigido na primeira cobrança é pedido e reenviado', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockPay.mockRejectedValueOnce(Object.assign(new Error('cpf'), { code: 'payer_document_required' }))
    .mockResolvedValueOnce({ paymentId: 'pay1', status: 'pending', amountCents: 5344, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix', expiresAt: null }, alreadyPaid: false });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  await waitFor(() => expect(screen.getAllByText(/R\$\s53,44/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  fireEvent.changeText(await screen.findByLabelText('CPF do pagador'), '12345678909');
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenLastCalledWith(expect.objectContaining({ payerCpfCnpj: '12345678909' })));
});

test('CPF exigido: o campo aparece destacado, com o aviso, e recebe o foco (PAG-06)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockPay.mockRejectedValueOnce(Object.assign(new Error('cpf'), { code: 'payer_document_required' }));
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await waitFor(() => expect(screen.getAllByText(/R\$\s53,44/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  const field = await screen.findByLabelText('CPF do pagador');
  expect(field.props.autoFocus).toBe(true);
  expect(screen.getByText(/Informe o CPF do pagador/)).toBeTruthy();
});

test('Pix expirado: troca o QR por "Gerar novo Pix", que gera outra cobrança com outra chave (PAG-04)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 5344, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix-velho', expiresAt: '2000-01-01T00:00:00Z' }, alreadyPaid: false });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await waitFor(() => expect(screen.getAllByText(/R\$\s53,44/).length).toBeGreaterThan(0));
  fireEvent.press(screen.getByTestId('pay-button'));
  expect(await screen.findByText('Pix expirado')).toBeTruthy();
  expect(screen.queryByText('pix-velho')).toBeNull();
  fireEvent.press(screen.getByLabelText('Gerar novo Pix'));
  fireEvent.press(await screen.findByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledTimes(2));
});

// ---- Cartão salvo (PAG-01/02): cobrança pelo id, sem página do Asaas ----------------------------
const cardPaid = { paymentId: 'pay1', status: 'pending', amountCents: 5344, expiresAt: null, checkoutUrl: null, pix: null, alreadyPaid: false, savedCard: true, cardResult: 'pending', declineReason: null };
const twoCards = [{ id: 'c1', brand: 'visa', lastFour: '4242', isDefault: true }, { id: 'c2', brand: 'mastercard', lastFour: '1111', isDefault: false }];

test('cartão salvo: lista com o restaurante, cobra pelo id escolhido e nunca abre a página do Asaas', async () => {
  const openBrowser = require('expo-web-browser').openBrowserAsync as jest.Mock;
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockSavedCards.mockResolvedValue(twoCards);
  mockPay.mockResolvedValue(cardPaid);
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  expect(mockSavedCards).toHaveBeenCalledWith('r1');
  fireEvent.press(await screen.findByTestId('saved-card-c2'));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ method: 'credit_card', paymentMethodId: 'c2' })));
  expect(await screen.findByText('Aguardando confirmação')).toBeTruthy();
  expect(openBrowser).not.toHaveBeenCalled();
});

test('cartão em andamento: a parcela vira pending_payment e o painel de retomar Pix não aparece (reteste 07/12)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockSavedCards.mockResolvedValue(twoCards);
  let finish: (v: unknown) => void = () => {};
  mockPay.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  const screen = render(<QueryClientProvider client={client}><SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} /></QueryClientProvider>);
  fireEvent.press(await screen.findByTestId('saved-card-c2'));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalled());
  mockList.mockResolvedValue([{ ...myShare, status: 'pending_payment' }]);
  await act(async () => { await client.invalidateQueries(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(screen.getByText('Pagando…')).toBeTruthy();
  expect(screen.queryByText('Pagamento em andamento')).toBeNull();
  await act(async () => { finish(cardPaid); });
  expect(await screen.findByText('Aguardando confirmação')).toBeTruthy();
});

test('cartão recusado: mostra o motivo, "Tentar outro cartão" troca o cartão e usa outra chave', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockSavedCards.mockResolvedValue(twoCards);
  mockPay.mockResolvedValueOnce({ ...cardPaid, cardResult: 'declined', declineReason: 'Cartão sem limite' }).mockResolvedValueOnce(cardPaid);
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  fireEvent.press(await screen.findByTestId('saved-card-c1'));
  fireEvent.press(screen.getByTestId('pay-button'));
  expect(await screen.findByText('Cartão recusado')).toBeTruthy();
  expect(screen.getByText('Cartão sem limite')).toBeTruthy();
  fireEvent.press(screen.getByText('Tentar outro cartão'));
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledTimes(2));
  expect(mockPay.mock.calls[1][0].paymentMethodId).toBe('c2');
});

test('cartão salvo que sumiu (404): recarrega a lista', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockSavedCards.mockResolvedValue([twoCards[0]]);
  mockPay.mockRejectedValue(Object.assign(new Error('Cartão salvo não encontrado. Escolha outro cartão.'), { code: 'card_not_found' }));
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  fireEvent.press(await screen.findByTestId('saved-card-c1'));
  const before = mockSavedCards.mock.calls.length;
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockSavedCards.mock.calls.length).toBeGreaterThan(before));
});

test('recibo: depois de pagar, o cliente chega ao recibo em vez de voltar à Home sem nada', async () => {
  mockList.mockResolvedValue([{ ...myShare, status: 'paid' }]);
  mockTips.mockResolvedValue(tips);
  mockLatestReceipt.mockResolvedValue('receipt-1');
  const navigate = jest.fn();
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn(), navigate }} />);
  fireEvent.press(await screen.findByText('Ver recibo'));
  expect(navigate).toHaveBeenCalledWith('DigitalReceipt', { receiptId: 'receipt-1' });
  expect(screen.getByText('Concluir')).toBeTruthy();
});

test('recibo: enquanto o recibo não existe, Concluir continua disponível', async () => {
  mockList.mockResolvedValue([{ ...myShare, status: 'paid' }]);
  mockTips.mockResolvedValue(tips);
  mockLatestReceipt.mockResolvedValue(null);
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  expect(await screen.findByText('Concluir')).toBeTruthy();
  expect(screen.queryByText('Ver recibo')).toBeNull();
});

test('gorjeta alta pede confirmação antes de cobrar (resposta 55)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockQuote.mockImplementation(async (amountCents: number, tip: { tipCents: number }) => ({ tipCents: tip.tipCents, totalCents: amountCents + tip.tipCents, confirmTip: true, cardAvailable: true, pixAvailable: true }));
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 5344, expiresAt: null, checkoutUrl: null, pix: { payload: '000201-pix', expiresAt: null }, alreadyPaid: false });
  const alertSpy = require('react-native').Alert.alert as jest.Mock;
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1', restaurantName: 'Casa' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  await waitFor(() => expect(screen.getByTestId('pay-button')).toBeTruthy());
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Confirma a gorjeta?', expect.stringMatching(/^Confirma gorjeta de R\$/), expect.anything()));
  expect(mockPay).not.toHaveBeenCalled();
  (alertSpy.mock.calls[alertSpy.mock.calls.length - 1][2] as any[]).find((b) => b.text === 'Confirmar').onPress();
  await waitFor(() => expect(mockPay).toHaveBeenCalled());
});

test('abaixo do mínimo do cartão, o cartão some; sem nenhum meio, paga no salão (resposta 79)', async () => {
  mockList.mockResolvedValue([myShare]);
  mockTips.mockResolvedValue(tips);
  mockQuote.mockImplementation(async (amountCents: number, tip: { tipCents: number }) => ({ tipCents: tip.tipCents, totalCents: amountCents + tip.tipCents, confirmTip: false, cardAvailable: false, pixAvailable: true }));
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1', restaurantName: 'Casa' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  await waitFor(() => expect(screen.queryByText('Adicionar novo cartão')).toBeNull());
  expect(screen.getByText('Pix')).toBeTruthy();
  mockQuote.mockImplementation(async (amountCents: number, tip: { tipCents: number }) => ({ tipCents: tip.tipCents, totalCents: amountCents + tip.tipCents, confirmTip: false, cardAvailable: false, pixAvailable: false }));
  const none = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1', restaurantName: 'Casa' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  expect(await none.findByTestId('pay-offline')).toBeTruthy();
});

test('CPF na nota: o CPF salvo com aceite já vem marcado; desmarcado vai nulo', async () => {
  mockList.mockResolvedValue([{ ...myShare, mode: 'fixed_amount', tipCents: 0 }]);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 4858, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix', expiresAt: null }, alreadyPaid: false });
  mockMyTaxDocument.mockResolvedValue('52998224725');
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  expect(screen.getByText(/consumidor não identificado/)).toBeTruthy();
  // QA 29/11: a pessoa aceitou guardar o CPF para as próximas compras; ele já vem na nota.
  await waitFor(() => expect(screen.getByTestId('receipt-document-input').props.value).toBe('•••.982.247-••'));  // F19: o CPF salvo aparece mascarado
  fireEvent(screen.getByTestId('receipt-document-switch'), 'valueChange', false);
  expect(screen.queryByTestId('receipt-document-input')).toBeNull();
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ receiptDocument: null })));
});

test('CPF na nota inválido não gera cobrança', async () => {
  mockList.mockResolvedValue([{ ...myShare, mode: 'fixed_amount', tipCents: 0 }]);
  mockMyTaxDocument.mockResolvedValue(null);
  const alert = require('react-native').Alert.alert as jest.Mock;
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  fireEvent(screen.getByTestId('receipt-document-switch'), 'valueChange', true);
  fireEvent.changeText(await screen.findByTestId('receipt-document-input'), '123.456.789-00');
  expect(screen.getByText('CPF ou CNPJ inválido.')).toBeTruthy();
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Pagamento não iniciado', expect.stringContaining('CPF da nota')));
  expect(mockPay).not.toHaveBeenCalled();

  fireEvent.changeText(screen.getByTestId('receipt-document-input'), '123.456.789-09');
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 4858, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix', expiresAt: null }, alreadyPaid: false });
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ receiptDocument: '12345678909' })));
  expect(mockPay.mock.calls[0][0].saveTaxDocument).toBeUndefined();
});

test('Salvar meu CPF (RV-09): desmarcado por padrão; marcado, o consentimento vai na cobrança', async () => {
  mockList.mockResolvedValue([{ ...myShare, mode: 'fixed_amount', tipCents: 0 }]);
  mockMyTaxDocument.mockResolvedValue(null);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 4858, expiresAt: null, checkoutUrl: null, pix: { payload: 'pix', expiresAt: null }, alreadyPaid: false });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  await screen.findByText('Total a pagar');
  fireEvent(screen.getByTestId('receipt-document-switch'), 'valueChange', true);
  fireEvent.changeText(await screen.findByTestId('receipt-document-input'), '123.456.789-09');
  const box = screen.getByLabelText('Salvar meu CPF para as próximas compras');
  expect(box.props.accessibilityState.checked).toBe(false);
  fireEvent.press(box);
  fireEvent.press(screen.getByTestId('pay-button'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({
    receiptDocument: '12345678909', saveTaxDocument: true, taxDocumentConsentText: 'Salvar meu CPF para as próximas compras' })));
});

test('F04: parcela com Pix pendente retoma o mesmo Pix, mantém a gorjeta (tipCents nulo) e não abre a folha de pagamento', async () => {
  mockList.mockResolvedValue([{ ...myShare, mode: 'fixed_amount', status: 'pending_payment', tipCents: 384, paymentId: 'pay1' }]);
  mockPay.mockResolvedValue({ paymentId: 'pay1', status: 'pending', amountCents: 4858, expiresAt: null, checkoutUrl: null, pix: { payload: '000201-mesmo-pix', expiresAt: null }, alreadyPaid: false, idempotentReplay: true });
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  expect(await screen.findByText('Pagamento em andamento')).toBeTruthy();
  expect(screen.queryByTestId('pay-button')).toBeNull();
  fireEvent.press(screen.getByText('Retomar pagamento com Pix'));
  await waitFor(() => expect(mockPay).toHaveBeenCalledWith(expect.objectContaining({ shareId: 'sh1', method: 'pix', tipCents: null })));
  expect(mockPay.mock.calls[0][0]).not.toHaveProperty('receiptDocument');
  expect(await screen.findByText('000201-mesmo-pix')).toBeTruthy();
  // F20: o valor cobrado, vindo do servidor, aparece junto do QR.
  expect(screen.getByText(/^R\$\s48,58$/)).toBeTruthy();
});

test('F04: "Trocar forma de pagamento" abre a folha, e aí a cobrança antiga pode ser substituída', async () => {
  mockList.mockResolvedValue([{ ...myShare, status: 'pending_payment', tipCents: 384, paymentId: 'pay1' }]);
  const screen = renderWithClient(<SharePaymentScreen route={{ params: { tableSessionId: 's1' } }} navigation={{ goBack: jest.fn(), reset: jest.fn() }} />);
  fireEvent.press(await screen.findByText('Trocar forma de pagamento'));
  expect(await screen.findByTestId('pay-button')).toBeTruthy();
  expect(mockPay).not.toHaveBeenCalled();
});
