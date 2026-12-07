/** F06: com a expedição ligada, o garçom vê "Aguardando expedição" e não tem o botão Retirar. */
import React from 'react';
import { render } from '@testing-library/react-native';

let mockExpedition = true;
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => 'Icon' }));
jest.mock('react-native-qrcode-svg', () => 'QRCode');
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: {} }));
jest.mock('../contexts/RestaurantRoleContext', () => ({
  useRestaurantRole: () => ({ role: 'waiter', serviceFeatures: {}, capabilities: { capabilities: { expedition: mockExpedition } } }),
}));
jest.mock('../screens/v2/shared/usePlanLocks', () => ({ usePlanLocks: () => [] }));
jest.mock('../screens/v2/shared/useRestaurantOperations', () => {
  const list = () => ({ data: [], loading: false, error: null, refresh: jest.fn() });
  return new Proxy({}, { get: (_t, key: string) => (key.startsWith('use') ? list : key === '__esModule' ? true : () => '') });
});

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { WaiterLiveBody } = require('../screens/v2/OwnerHubScreen');
const colors = new Proxy({}, { get: () => '#333333' }) as any;
const order = { id: 'o1', table: 'Mesa 4', time: '12:00', status: 'ready', items: [['Risoto']], meta: '' };

it('com expedição: aguardando, sem Retirar', () => {
  mockExpedition = true;
  const r = render(<WaiterLiveBody readyOrders={[order]} calls={[]} colors={colors} onRefresh={jest.fn()} />);
  expect(r.getByText('Aguardando expedição')).toBeTruthy();
  expect(r.queryByText('Retirar →')).toBeNull();
});

it('sem expedição: Retirar continua', () => {
  mockExpedition = false;
  const r = render(<WaiterLiveBody readyOrders={[order]} calls={[]} colors={colors} onRefresh={jest.fn()} />);
  expect(r.getByText('Retirar →')).toBeTruthy();
});

it('com expedição: sem a faixa "esperando retirada"', () => {
  mockExpedition = true;
  const r = render(<WaiterLiveBody readyOrders={[order]} calls={[]} colors={colors} onRefresh={jest.fn()} />);
  expect(r.queryByText(/esperando retirada/)).toBeNull();
});

it('sem expedição: a faixa continua', () => {
  mockExpedition = false;
  const r = render(<WaiterLiveBody readyOrders={[order]} calls={[]} colors={colors} onRefresh={jest.fn()} />);
  expect(r.getByText(/esperando retirada/)).toBeTruthy();
});
