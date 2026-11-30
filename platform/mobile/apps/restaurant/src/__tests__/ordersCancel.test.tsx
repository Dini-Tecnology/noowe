/** MX-24 / N2-5: cancelar o pedido pela aba Pedidos exige motivo e avisa quando vira aprovação. */
import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import OrdersScreen from '../screens/v2/OrdersScreen';

const mockUpdate = jest.fn().mockResolvedValue({ pendingApproval: true });
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@okinawa/shared/services/api', () => ({ __esModule: true, default: { updateOrderStatus: (...a: unknown[]) => mockUpdate(...a) } }));
jest.mock('../screens/v2/shared/V2Shell', () => ({ V2Shell: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('../screens/v2/shared/V2DetailDialog', () => ({ V2DetailDialog: () => null }));
jest.mock('../screens/v2/shared/useRestaurantOperations', () => ({
  customerDisplayName: (n: string) => n,
  useRestaurantOrders: () => ({
    data: [{ id: 'o1', table: 'Mesa 4', customerName: 'Ana', time: 'agora', items: [], total: 10, status: 'new', rawStatus: 'pending', orderType: 'dine_in' }],
    loading: false, error: null, refresh: jest.fn(),
  }),
}));

test('pede o motivo antes de cancelar e mostra "Enviado para aprovação"', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const view = render(<OrdersScreen />);
  fireEvent.press(view.getByLabelText('Cancelar pedido Mesa 4'));
  fireEvent.press(view.getByTestId('confirm-dialog-confirm'));
  expect(mockUpdate).not.toHaveBeenCalled();
  fireEvent.changeText(view.getByTestId('confirm-dialog-reason'), 'Cliente desistiu');
  fireEvent.press(view.getByTestId('confirm-dialog-confirm'));
  await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith('o1', 'cancelled', undefined, 'Cliente desistiu'));
  await waitFor(() => expect(alert.mock.calls[0]?.[0]).toBe('Enviado para aprovação'));
});
