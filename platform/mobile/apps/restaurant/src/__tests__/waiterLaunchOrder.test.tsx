/** F07: na visão do Garçom, a mesa ocupada tem "Lançar pedido", que abre a comanda da mesa. */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import TablesScreen from '../screens/v2/TablesScreen';

const table = {
  id: 't1', label: '4', seats: 4, status: 'occupied', guests: 2, guestName: 'Ana', totalSpent: 50, spentHidden: false,
  remainingCents: null, partialPayment: false, sessionId: 's1', reservationId: null, reservationName: null, reservationGuests: 0,
  time: '', section: 'Salão', shape: 'square', hasQR: false, mergedIntoId: null, mergedIntoLabel: null, effectiveSeats: 4,
};
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => 'Icon' }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: {} }));
jest.mock('../contexts/RestaurantRoleContext', () => ({
  useRestaurantRole: () => ({ restaurantId: 'r1', role: 'waiter', serverRole: 'waiter', serverRoles: ['waiter'], setWaiterView: jest.fn() }),
}));
jest.mock('../screens/v2/shared/useRestaurantOperations', () => ({
  useRestaurantTables: () => ({ data: [table], loading: false, error: null, refresh: jest.fn() }),
}));
jest.mock('../screens/v2/shared/V2Shell', () => ({ V2Shell: ({ children }: any) => <>{children}</> }));
jest.mock('../screens/v2/tables/TableLayoutPanel', () => ({ TableLayoutPanel: () => null }));
jest.mock('../screens/v2/shared/BillChargeModal', () => ({ BillChargeModal: () => null }));
jest.mock('../screens/v2/shared/TableComandaDialog', () => ({
  TableComandaDialog: ({ visible, tableLabel }: { visible: boolean; tableLabel: string }) => {
    const { Text } = require('react-native');
    return visible ? <Text>{`comanda ${tableLabel}`}</Text> : null;
  },
}));

it('F07: o Garçom lança pedido na mesa ocupada', () => {
  const view = render(<TablesScreen />);
  fireEvent.press(view.getByLabelText(/^Mesa 4/));
  expect(view.queryByText('comanda 4')).toBeNull();
  fireEvent.press(view.getByLabelText('Lançar pedido na mesa 4'));
  expect(view.getByText('comanda 4')).toBeTruthy();
});
