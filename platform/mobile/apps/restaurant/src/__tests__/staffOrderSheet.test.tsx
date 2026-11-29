/** S1-4: o garçom escolhe itens e quantidades; o preço é do servidor e a chave evita pedido duplicado. */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { StaffOrderSheet } from '../screens/v2/shared/StaffOrderSheet';

const mockPlace = jest.fn().mockResolvedValue({ id: 'o1' });
jest.mock('expo-crypto', () => ({ randomUUID: () => 'key-1' }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: {
  getMenu: async () => [{ id: 'c1', name: 'Pratos', items: [{ id: 'm1', name: 'Filé' }] }],
  placeTableOrder: (...a: unknown[]) => mockPlace(...a),
} }));

test('lança 2x Filé na mesa, só com id e quantidade', async () => {
  const onSent = jest.fn();
  const view = render(<StaffOrderSheet visible restaurantId="r1" tableId="t1" tableLabel="Mesa 4" onClose={jest.fn()} onSent={onSent} />);
  await waitFor(() => expect(view.getByText('Filé')).toBeTruthy());
  fireEvent.press(view.getByLabelText('Mais Filé'));
  fireEvent.press(view.getByLabelText('Mais Filé'));
  fireEvent.press(view.getByTestId('staff-order-send'));
  await waitFor(() => expect(mockPlace).toHaveBeenCalledWith('t1', [{ menu_item_id: 'm1', quantity: 2 }], 'key-1'));
  expect(onSent).toHaveBeenCalled();
});
