/** Carrinho vazio: "Ver cardápio" volta ao cardápio do restaurante do carrinho. */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CartScreen from '../screens/production/CartScreen';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/shared/contexts/CartContext', () => ({
  useCart: () => ({ items: [], restaurantId: 'r1', serviceModel: 'quick_service', updateQuantity: jest.fn(), clearCart: jest.fn(), removeItem: jest.fn() }),
}));
// A pessoa está olhando outro restaurante, com outra experiência.
jest.mock('../contexts/VisitSessionContext', () => ({
  useVisitSession: () => ({ session: { restaurantId: 'r2', tableSessionId: '', serviceModel: 'casual_dining' }, offline: false }),
}));
const mockServiceTypeFor = jest.fn();
jest.mock('../hooks/useServiceTypeFeatures', () => ({
  useServiceTypeFor: (...args: unknown[]) => {
    mockServiceTypeFor(...args);
    return { capabilities: null, features: {}, policies: null, status: 'loading' };
  },
}));
jest.mock('../hooks/useTableUserInvites', () => ({ useTableInvitesRealtime: () => undefined }));
jest.mock('../hooks/useBillShares', () => ({ useBillShares: () => undefined }));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: new Proxy({}, { get: () => async () => null }) }));

test('carrinho vazio leva ao cardápio do restaurante', () => {
  const navigation = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><CartScreen navigation={navigation} route={{ params: {} }} /></QueryClientProvider>);
  fireEvent.press(view.getByLabelText('Ver cardápio'));
  expect(navigation.navigate).toHaveBeenCalledWith('Menu', { restaurantId: 'r1' });
});

test('o carrinho usa a própria experiência, não a do restaurante visitado depois', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><CartScreen navigation={{ navigate: jest.fn() }} route={{ params: {} }} /></QueryClientProvider>);
  expect(mockServiceTypeFor).toHaveBeenLastCalledWith('r1', 'quick_service');
});
