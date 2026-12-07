/** QA 29/11 (PADRONIZAÇÃO): Fine e Casual abrem a mesma comanda, com o caminho para pagar nela mesma. */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CartScreen from '../screens/production/CartScreen';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// Depois de enviar o pedido, o carrinho fica vazio e sem restaurante: era isso que levava o Fine ao "carrinho vazio".
jest.mock('@/shared/contexts/CartContext', () => ({
  useCart: () => ({ items: [], restaurantId: null, updateQuantity: jest.fn(), clearCart: jest.fn(), removeItem: jest.fn() }),
}));
jest.mock('../contexts/VisitSessionContext', () => ({
  useVisitSession: () => ({ session: { restaurantId: 'r1', tableSessionId: 's1', tableNumber: '3', serviceModel: 'fine_dining' }, offline: false }),
}));
let mockUnit = 'table_with_guests';
jest.mock('../hooks/useServiceTypeFeatures', () => ({
  useServiceTypeFor: () => ({
    capabilities: { tableSession: true, consumptionUnit: mockUnit, splitBill: true, guestLink: false, userInvite: false },
    features: {}, policies: null, status: 'ready',
  }),
}));
jest.mock('../hooks/useTableUserInvites', () => ({ useTableInvitesRealtime: () => undefined }));
const mockUseBillShares = jest.fn();
jest.mock('../hooks/useBillShares', () => ({ useBillShares: (id: string) => mockUseBillShares(id) }));
jest.mock('../components/table/SessionOrdersSection', () => () => null);
jest.mock('../services/customer-backend', () => ({
  __esModule: true,
  default: new Proxy({}, {
    get: (_t, key) => async () => (key === 'getTableBill'
      ? { items: [{ orderItemId: 'i1', dinerId: 'd1', placedBy: 'u1', placedByIsMe: true, dinerName: 'Ana', placedByName: 'Ana', name: 'Risoto', quantity: 1, totalPrice: 68 }],
          participants: [{ dinerId: 'd1', isMe: true }] }
      : null),
  }),
}));

test.each(['table_with_guests', 'per_person'])('comanda com consumo e botão Fechar conta (%s)', async (unit) => {
  mockUnit = unit;
  const navigation = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><CartScreen navigation={navigation} route={{ params: {} }} /></QueryClientProvider>);
  await waitFor(() => expect(view.getByTestId('comanda-pay-button')).toBeTruthy());
  expect(view.queryByText('O carrinho está vazio.')).toBeNull();
  // F34: sem esta assinatura o contador de pessoas da mesa fica parado.
  expect(mockUseBillShares).toHaveBeenCalledWith('s1');
  fireEvent.press(view.getByTestId('comanda-pay-button'));
  expect(navigation.navigate).toHaveBeenCalledWith('FecharConta', { tableSessionId: 's1' });
  client.clear();
});
