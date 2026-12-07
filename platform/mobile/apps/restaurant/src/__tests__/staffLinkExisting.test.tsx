/** F30: em "Vincular existente", enviar o convite mostra a confirmação e não deixa mandar de novo. */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import StaffScreen from '../screens/v2/StaffScreen';

const mockApi = {
  getStaff: jest.fn().mockResolvedValue([]),
  listStaffInvites: jest.fn().mockResolvedValue([]),
  findUserByEmail: jest.fn().mockResolvedValue({ id: 'u2', email: 'bia@x.com', full_name: 'Bia', already_in_this_restaurant: false }),
  sendStaffInvite: jest.fn().mockResolvedValue({ email: 'bia@x.com', emailed: true, code: 'ABC', link: 'https://x' }),
};
// Cada ícone vira um host com o próprio nome, para achar o botão de busca (sem rótulo).
jest.mock('lucide-react-native', () => new Proxy({}, { get: (_t, key) => (key === '__esModule' ? false : key) }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ get supabaseApiAdapter() { return mockApi; } }));
jest.mock('@okinawa/shared/services/supabase-auth', () => ({ getOptionalSupabaseSessionUser: () => Promise.resolve({ user: { id: 'me' } }) }));
jest.mock('../contexts/RestaurantRoleContext', () => ({
  useRestaurantRole: () => ({ restaurantId: 'r1', serverRole: 'owner', serverRoles: ['owner'] }),
}));
jest.mock('../screens/v2/shared/V2Shell', () => ({ V2Shell: ({ children, headerRight }: any) => <>{headerRight}{children}</> }));

const sendOnce = async () => {
  const view = render(<StaffScreen />);
  fireEvent.press(await view.findByLabelText('Adicionar membro'));
  fireEvent.changeText(view.getByPlaceholderText('usuario@exemplo.com'), 'bia@x.com');
  fireEvent.press(view.UNSAFE_root.findAll((node: { type: unknown }) => (node.type as unknown) === 'Search')[0]);
  await view.findByText(/Usuário encontrado: Bia/);

  fireEvent.press(view.getByText('Enviar convite'));
  expect(await view.findByText(/Convite enviado para bia@x\.com\. Ela entra na equipe quando aceitar\./)).toBeTruthy();
  expect(mockApi.sendStaffInvite).toHaveBeenCalledTimes(1);
  return view;
};

beforeEach(() => mockApi.sendStaffInvite.mockClear());

it('F30: depois de enviar, mostra "Convite enviado"', async () => {
  await sendOnce();
});

// Lacuna: em "Vincular existente" o botão segue ativo (canSubmitInvite = Boolean(foundUser)) e reenvia.
// test.failing documenta o bug; quando corrigido, troque por `it`.
it('F30: não deixa enviar o convite duas vezes', async () => {
  const view = await sendOnce();
  fireEvent.press(view.getByText('Enviar convite'));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(mockApi.sendStaffInvite).toHaveBeenCalledTimes(1);
});
