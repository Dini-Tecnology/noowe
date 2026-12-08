/** F31: no plano sem Reservas e Fila, o Config mostra cadeado, as chaves ficam desligadas e não ligam. */
import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockUpdate = jest.fn();
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => 'Icon' }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({
  supabaseApiAdapter: {
    getRestaurantProfile: () =>
      Promise.resolve({
        id: 'r4',
        service_type: 'quick_service',
        // Gravado ligado antes do plano mudar: a tela não pode mostrar como ativo.
        settings: { customer_experience: { waitlist: true, onlineReservations: false, journeyReservation: true } },
      }),
    updateRestaurantProfile: (...args: unknown[]) => mockUpdate(...args),
  },
}));
jest.mock('../contexts/RestaurantRoleContext', () => ({
  useRestaurantRole: () => ({ role: 'owner', reloadRestaurants: jest.fn() }),
}));
jest.mock('../screens/v2/shared/usePlanLocks', () => ({ usePlanLocks: () => ['reservations', 'waitlist'] }));
jest.mock('../screens/v2/shared/V2Shell', () => ({ V2Shell: ({ children }: any) => children }));
jest.mock('../screens/v2/config/RoomPolicyCard', () => ({ RoomPolicyCard: () => null }));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const ConfigExperienceScreen = require('../screens/v2/config/ConfigExperienceScreen').default;

it('Reservas e Fila aparecem fora do plano, desligadas, e não ligam', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const screen = render(<ConfigExperienceScreen />);
  await waitFor(() => expect(screen.getAllByText('Fora do plano · Fazer upgrade')).toHaveLength(2));

  const switches = screen.UNSAFE_getAllByType(require('react-native').Switch);
  // As duas primeiras são Reservas Online e Fila (Canais de Entrada).
  expect(switches[0].props.value).toBe(false);
  expect(switches[1].props.value).toBe(false);
  fireEvent(switches[1], 'valueChange', true);
  expect(alert).toHaveBeenCalledWith('Fora do plano', expect.any(String));

  // Etapa Reserva da jornada também não liga, e a configuração de reserva não é editável.
  fireEvent.press(screen.getByText('Reserva'));
  expect(alert).toHaveBeenCalledTimes(2);
  expect(screen.getByText(/Reservas não estão no plano atual/)).toBeTruthy();
  expect(screen.queryByText('Antecedência máxima (dias)')).toBeNull();
  expect(screen.getByText('8/10 etapas ativas')).toBeTruthy();
  await new Promise((r) => setTimeout(r, 400));
  expect(mockUpdate).not.toHaveBeenCalled();
});
