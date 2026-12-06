import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = jest.fn();
const mockListOrders = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => ({ primary: '#000' }) }));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: { listOrders: (...a: unknown[]) => mockListOrders(...a) } }));

import { PendingQuickOrderBanner } from '../components/PendingQuickOrderBanner';

const order = (over = {}) => ({ id: 'o1', restaurantName: 'Casa', serviceModel: 'quick_service', paymentStatus: 'pending', fulfillmentStatus: 'received', paymentExpiresAt: null, ...over });
const renderBanner = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PendingQuickOrderBanner /></QueryClientProvider>);

test('F36: pedido Quick sem pagamento mostra a faixa e abre o pedido', async () => {
  mockListOrders.mockResolvedValue({ data: [order()], nextCursor: null });
  const { findByText } = renderBanner();
  fireEvent.press(await findByText('Retomar'));
  expect(mockNavigate).toHaveBeenCalledWith('OrderDetail', { orderId: 'o1' });
});

test('F36: pedido pago ou cancelado não mostra a faixa', async () => {
  mockListOrders.mockResolvedValue({ data: [order({ paymentStatus: 'confirmed' }), order({ fulfillmentStatus: 'cancelled' })], nextCursor: null });
  const { queryByText } = renderBanner();
  await new Promise((r) => setTimeout(r, 50));
  expect(queryByText('Retomar')).toBeNull();
});
