/** F24: Chef e Gerente chegam à Expedição pelo painel quando a capacidade está ligada. */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

let mockRole = 'chef';
let mockExpedition = true;
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => 'Icon' }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('../contexts/RestaurantRoleContext', () => ({
  useRestaurantRole: () => ({ role: mockRole, capabilities: { capabilities: { expedition: mockExpedition } } }),
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { ExpeditionEntry } = require('../screens/v2/shared/ExpeditionEntry');

it.each(['chef', 'manager'])('%s abre a Expedição', (role) => {
  mockRole = role; mockExpedition = true;
  const onOpen = jest.fn();
  const r = render(<ExpeditionEntry onOpen={onOpen} />);
  fireEvent.press(r.getByText('Expedição'));
  expect(onOpen).toHaveBeenCalledWith('Expedition');
});

it('sem a capacidade, não aparece', () => {
  mockRole = 'chef'; mockExpedition = false;
  expect(render(<ExpeditionEntry onOpen={jest.fn()} />).queryByText('Expedição')).toBeNull();
});

it('garçom não vê', () => {
  mockRole = 'waiter'; mockExpedition = true;
  expect(render(<ExpeditionEntry onOpen={jest.fn()} />).queryByText('Expedição')).toBeNull();
});
