/** F18: Dono e Gerente abrem o cardápio já vendo os itens indisponíveis, marcados como tal. */
import React from 'react';
import { render } from '@testing-library/react-native';
import MenuScreen from '../screens/v2/MenuScreen';

const menu = [{ id: 'c1', name: 'Sobremesas', items: [
  { id: 'i1', name: 'Petit gâteau', price: 30, is_available: true },
  { id: 'i2', name: 'Pudim', price: 20, is_available: false },
] }];
// Como o servidor: sem "mostrar todos", só vem o que está disponível.
const mockGetMenu = jest.fn((_r: string, showAll: boolean) => Promise.resolve(
  menu.map((c) => ({ ...c, items: c.items.filter((i) => showAll || i.is_available) })),
));
let mockRole = 'owner';
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => 'Icon' }));
jest.mock('@okinawa/shared/utils/pick-image', () => ({ pickImageFromLibrary: jest.fn() }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: {
  getMenu: (r: string, s: boolean) => mockGetMenu(r, s),
  getCookStations: () => Promise.resolve([]),
} }));
jest.mock('../contexts/RestaurantRoleContext', () => ({
  useRestaurantRole: () => ({ restaurantId: 'r1', serverRole: mockRole, serverRoles: [mockRole] }),
}));
jest.mock('../screens/v2/shared/V2Shell', () => ({ V2Shell: ({ children }: any) => <>{children}</> }));
jest.mock('../screens/v2/menu/ItemCustomizationEditor', () => ({ ItemCustomizationEditor: () => null }));

it.each(['owner', 'manager'])('F18: %s vê o item indisponível já na abertura', async (role) => {
  mockRole = role;
  const view = render(<MenuScreen />);
  expect(await view.findByText('Pudim')).toBeTruthy();
  expect(mockGetMenu).toHaveBeenCalledWith('r1', true);
  expect(view.getByLabelText('Marcar disponível')).toBeTruthy();
});
