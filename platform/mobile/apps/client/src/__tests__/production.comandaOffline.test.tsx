/** F26: sem conexão, a comanda avisa que os itens ainda não enviados estão salvos. */
import React from 'react';
import { render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TableComandaScreen from '../screens/production/TableComandaScreen';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/shared/contexts/CartContext', () => ({
  useCart: () => ({ items: [{ id: 'i1', name: 'Risoto', price: 68, quantity: 1 }], restaurantId: 'r1', clearCart: jest.fn() }),
}));
jest.mock('../contexts/VisitSessionContext', () => ({
  useVisitSession: () => ({ session: { restaurantId: 'r1', tableSessionId: 's1', tableNumber: '3' }, offline: true }),
}));
jest.mock('../hooks/useServiceTypeFeatures', () => ({
  useServiceTypeFor: () => ({ capabilities: { guestLink: false, userInvite: false }, features: {}, policies: null }),
}));
jest.mock('../hooks/useOrderIdempotencyKey', () => ({ useOrderIdempotencyKey: () => ({ key: 'k', current: () => 'k', rotate: jest.fn(), reset: jest.fn() }) }));
jest.mock('../hooks/useTableUserInvites', () => ({ useTableInvitesRealtime: () => undefined }));
jest.mock('../hooks/useBillShares', () => ({ useBillShares: () => undefined }));
jest.mock('../components/table/SessionOrdersSection', () => () => null);
jest.mock('../components/table/InviteToTableSheet', () => () => null);
jest.mock('../components/menu/ItemImage', () => ({ ItemImage: () => null }));
jest.mock('../services/customer-backend', () => ({
  __esModule: true,
  default: new Proxy({}, { get: (_t, key) => async () => (key === 'getTableBill' ? { items: [], participants: [] } : null) }),
}));

test('F26: offline, o botão diz que a comanda está salva', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><TableComandaScreen navigation={{ navigate: jest.fn() }} /></QueryClientProvider>);
  expect(await view.findByText('Sem conexão · sua comanda está salva')).toBeTruthy();
  expect(view.queryByText('Enviar para a cozinha')).toBeNull();
  client.clear();
});
