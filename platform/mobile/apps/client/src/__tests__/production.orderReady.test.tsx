/** QUICK-RT: depois da retirada, a tela deixa de dizer "pronto". */
import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OrderReadyScreen from '../screens/production/OrderReadyScreen';

const mockGetOrder = jest.fn();
jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-qrcode-svg', () => 'QRCode');
jest.mock('@react-navigation/native', () => ({ useRoute: () => ({ params: { orderId: 'q1' } }), useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('../hooks/useServiceTypeFeatures', () => ({ useServiceTypeFor: () => ({ policies: null, capabilities: { loyaltyMode: 'points' } }) }));
jest.mock('../services/pickup-code-cache', () => ({ loadPickupFromCache: async () => null, savePickupForOffline: async () => undefined }));
jest.mock('../services/pickup-reminders', () => ({ cancelPickupReminders: async () => undefined, schedulePickupReminders: async () => undefined }));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: {
  getOrder: (...a: unknown[]) => mockGetOrder(...a),
  subscribeToOrderChanges: async () => ({ unsubscribe: jest.fn() }),
} }));

test('retirado: mostra "Pedido retirado" e não o convite para retirar', async () => {
  mockGetOrder.mockResolvedValue({
    id: 'q1', restaurantId: 'r1', restaurantName: 'Burger', serviceModel: 'quick_service', fulfillmentStatus: 'picked_up',
    status: 'delivered', pickupCode: 'AB12', pickupExpiresAt: null, createdAt: '2026-11-30T12:00:00Z', updatedAt: '2026-11-30T12:10:00Z',
    pickedUpAt: '2026-11-30T12:10:00Z', items: [], total: 30,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><OrderReadyScreen /></QueryClientProvider>);
  await waitFor(() => expect(view.getByText('Pedido retirado')).toBeTruthy());
  expect(view.queryByText(/Retire em/)).toBeNull();
  client.clear();
});
