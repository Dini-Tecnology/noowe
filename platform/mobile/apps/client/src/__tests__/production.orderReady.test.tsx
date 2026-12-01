/** QUICK-RT: depois da retirada, a tela deixa de dizer "pronto". */
import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OrderReadyScreen from '../screens/production/OrderReadyScreen';

const mockGetOrder = jest.fn();
const mockSubscribe = jest.fn(async (_id: string, _cb: () => void) => ({ unsubscribe: jest.fn() }));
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
  subscribeToOrderChanges: (id: string, cb: () => void) => mockSubscribe(id, cb),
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

test('QUICK-RT: pronto -> a equipe confirma a retirada -> a tela muda sozinha para "Pedido retirado"', async () => {
  const base = {
    id: 'q1', restaurantId: 'r1', restaurantName: 'Burger', serviceModel: 'quick_service', status: 'ready', pickupCode: 'AB12',
    pickupExpiresAt: null, createdAt: '2026-11-30T12:00:00Z', updatedAt: '2026-11-30T12:05:00Z', items: [], total: 30,
  };
  mockGetOrder.mockResolvedValue({ ...base, fulfillmentStatus: 'ready' });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><OrderReadyScreen /></QueryClientProvider>);
  await waitFor(() => expect(mockSubscribe).toHaveBeenCalled());
  await waitFor(() => expect(view.queryByText('Pedido retirado')).toBeNull());
  mockGetOrder.mockResolvedValue({ ...base, status: 'delivered', fulfillmentStatus: 'picked_up', pickedUpAt: '2026-11-30T12:10:00Z' });
  await act(async () => { mockSubscribe.mock.calls.at(-1)![1](); });
  await waitFor(() => expect(view.getByText('Pedido retirado')).toBeTruthy());
  client.clear();
});
