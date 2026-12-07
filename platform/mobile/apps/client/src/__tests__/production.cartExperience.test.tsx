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

test('F05/F36: a chave do pedido volta com o carrinho salvo e muda quando o carrinho muda', async () => {
  mockStored = { items: [{ id: 'x', menu_item_id: 'm1', name: 'Lanche', price: 30, quantity: 1 }], restaurantId: 'r1', checkoutKey: 'k-salva' };
  render(<CartProvider><Probe /></CartProvider>);
  // Reabrir o app com o mesmo carrinho reenvia a mesma chave: o servidor devolve o mesmo pedido.
  await waitFor(() => expect(cart.checkoutKey).toBe('k-salva'));
  act(() => cart.updateQuantity('x', 2));
  expect(cart.checkoutKey).not.toBe('k-salva');
  await waitFor(() => expect(mockStored).toMatchObject({ checkoutKey: cart.checkoutKey }));
});
