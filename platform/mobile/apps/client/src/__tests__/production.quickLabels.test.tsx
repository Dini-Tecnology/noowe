/** F20: o Quick fala "Retire no balcão", não "Skip the Line". */
import React from 'react';
import { render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CartScreen from '../screens/production/CartScreen';
import { QUICK_SERVICE_FILTERS } from '../screens/production/quick-service-ui';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/shared/contexts/CartContext', () => ({
  useCart: () => ({
    items: [{ id: 'i1', cartItemId: 'c1', name: 'Burger', price: 30, quantity: 1 }], itemCount: 1, total: 30,
    restaurantId: 'r1', restaurantName: 'Burger', serviceModel: 'quick_service', pickupIntent: null, setPickupIntent: jest.fn(),
    updateQuantity: jest.fn(), clearCart: jest.fn(), removeItem: jest.fn(),
  }),
}));
jest.mock('../contexts/VisitSessionContext', () => ({ useVisitSession: () => ({ session: null, offline: false }) }));
jest.mock('../hooks/useServiceTypeFeatures', () => ({
  useServiceTypeFor: () => ({ capabilities: { consumptionUnit: 'individual_cart', prepaidRequired: true }, features: {}, policies: null, status: 'ready' }),
}));
jest.mock('../hooks/useTableUserInvites', () => ({ useTableInvitesRealtime: () => undefined }));
jest.mock('../hooks/useBillShares', () => ({ useBillShares: () => undefined }));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: new Proxy({}, { get: () => async () => null }) }));

test('F20: o filtro da home é "Retire no balcão"', () => {
  expect(QUICK_SERVICE_FILTERS.find((f) => f.key === 'skip_the_line')!.label).toBe('Retire no balcão');
});

test('F20: o carrinho do Quick mostra "Retire no balcão", sem "Skip the Line"', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><CartScreen navigation={{ navigate: jest.fn() }} route={{ params: {} }} /></QueryClientProvider>);
  expect(view.getByText('Retire no balcão — pedido express')).toBeTruthy();
  expect(view.queryByText(/Skip the Line/)).toBeNull();
  client.clear();
});
