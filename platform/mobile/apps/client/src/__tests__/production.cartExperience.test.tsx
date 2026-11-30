/** O carrinho guarda a própria experiência: sobrevive a reiniciar e cai ao trocar de restaurante. */
import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { CartProvider, useCart, type CartContextData } from '@okinawa/shared/contexts/CartContext';

let mockStored: object | null = null;
jest.mock('@okinawa/shared/services/secure-storage', () => ({
  secureStorage: { getCart: async () => mockStored, setCart: async (cart: object) => { mockStored = cart; } },
}));

let cart: CartContextData;
function Probe() { cart = useCart(); return null; }

test('a experiência é persistida com o carrinho e não passa para outro restaurante', async () => {
  const first = render(<CartProvider><Probe /></CartProvider>);
  await act(async () => undefined);
  act(() => { cart.setRestaurant('r1', 'Um'); cart.setServiceModel('quick_service'); });
  await waitFor(() => expect(mockStored).toMatchObject({ restaurantId: 'r1', serviceModel: 'quick_service' }));
  first.unmount();

  render(<CartProvider><Probe /></CartProvider>);
  await waitFor(() => expect(cart.serviceModel).toBe('quick_service'));
  act(() => cart.setRestaurant('r2', 'Dois'));
  expect(cart.serviceModel).toBeNull();
});
