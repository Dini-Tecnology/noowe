/** N3-5 / C1-2 / O7-2: a expedição libera pedido pronto, pede confirmação de alergia e dispara curso segurado. */
import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import ExpeditionScreen from '../screens/v2/ExpeditionScreen';

const mockRelease = jest.fn().mockResolvedValue({});
const mockFire = jest.fn().mockResolvedValue({});
const mockGet = jest.fn();
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
let mockRoles = ['chef'];
jest.mock('../contexts/RestaurantRoleContext', () => ({ useRestaurantRole: () => ({ restaurantId: 'r1', serverRoles: mockRoles }) }));
jest.mock('../screens/v2/shared/V2Shell', () => ({ V2Shell: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: {
  getExpedition: (...a: unknown[]) => mockGet(...a),
  releaseOrder: (...a: unknown[]) => mockRelease(...a),
  fireCourse: (...a: unknown[]) => mockFire(...a),
} }));

test('libera só confirmando a alergia, e dispara o curso segurado', async () => {
  mockGet.mockResolvedValue([
    { orderId: 'o1', label: 'Mesa 4', createdAt: '', allergy: 'camarão', ready: true, heldCourses: [], items: [{ name: 'Risoto', quantity: 1, status: 'ready', course: 'main' }] },
    { orderId: 'o2', label: 'Mesa 5', createdAt: '', allergy: null, ready: false, heldCourses: ['dessert'], items: [{ name: 'Pudim', quantity: 1, status: 'on_hold', course: 'dessert' }] },
  ]);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const view = render(<ExpeditionScreen />);
  await waitFor(() => expect(view.getByText('ALERGIA: CAMARÃO')).toBeTruthy());
  fireEvent.press(view.getByTestId('expedition-release-o1'));
  expect(alert.mock.calls[0][0]).toBe('Confirme a alergia');
  expect(mockRelease).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  buttons.find((b) => b.text === 'Conferi, liberar')!.onPress!();
  await waitFor(() => expect(mockRelease).toHaveBeenCalledWith('o1', true));
  fireEvent.press(view.getByText('Disparar sobremesa'));
  await waitFor(() => expect(mockFire).toHaveBeenCalledWith('o2', 'dessert'));
});

test('O7-3: o garçom vê o passe, mas não libera', async () => {
  mockRoles = ['waiter'];
  mockGet.mockResolvedValue([
    { orderId: 'o1', label: 'Mesa 4', createdAt: '', allergy: null, ready: true, heldCourses: [], items: [] },
  ]);
  const view = render(<ExpeditionScreen />);
  await waitFor(() => expect(view.getByText('Mesa 4')).toBeTruthy());
  expect(view.queryByTestId('expedition-release-o1')).toBeNull();
});
