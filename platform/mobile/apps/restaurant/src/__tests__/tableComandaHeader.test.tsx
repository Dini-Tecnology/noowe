/** Reteste 08/12: comanda só com pedido lançado pela equipe não diz "0 pessoas". */
import React from 'react';
import { render } from '@testing-library/react-native';

const mockComanda = { diners: [] as any[], subtotal: 40, items: [] as any[] };
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => 'Icon' }));
jest.mock('react-native-qrcode-svg', () => 'QRCode');
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({
  supabaseApiAdapter: { getTableComanda: () => Promise.resolve(mockComanda) },
}));
jest.mock('@okinawa/shared/services/supabase-auth', () => ({
  getOptionalSupabaseSessionUser: () => Promise.resolve({ user: { id: 'me' } }),
}));
jest.mock('../contexts/RestaurantRoleContext', () => ({
  useRestaurantRole: () => ({ restaurantId: 'rest-1', role: 'waiter', serverRole: 'waiter', serverRoles: ['waiter'], serviceFeatures: {}, capabilities: null }),
}));
jest.mock('../screens/v2/shared/usePlanLocks', () => ({ usePlanLocks: () => [] }));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { TableComandaDialog } = require('../screens/v2/shared/TableComandaDialog');

it('sem pessoa na comanda, o cabeçalho mostra só o valor', async () => {
  mockComanda.diners = [];
  mockComanda.items = [{ orderItemId: 'i1', name: 'Risoto', quantity: 1, totalPrice: 40, status: 'delivered', dinerId: null, dinerName: '' }];
  const ui = render(<TableComandaDialog visible tableId="t1" tableLabel="Mesa 4" onClose={jest.fn()} />);
  await ui.findByText(/Risoto/);
  expect(ui.queryByText(/0 pessoas/)).toBeNull();
  expect(ui.queryByText(/pessoa/)).toBeNull();
});

it('com pessoas, mantém a contagem', async () => {
  mockComanda.diners = [{ dinerId: 'd1', displayName: 'Ana' }];
  mockComanda.items = [{ orderItemId: 'i1', name: 'Risoto', quantity: 1, totalPrice: 40, status: 'delivered', dinerId: 'd1', dinerName: 'Ana' }];
  const ui = render(<TableComandaDialog visible tableId="t1" tableLabel="Mesa 4" onClose={jest.fn()} />);
  expect(await ui.findByText(/^1 pessoa · /)).toBeTruthy();
});
