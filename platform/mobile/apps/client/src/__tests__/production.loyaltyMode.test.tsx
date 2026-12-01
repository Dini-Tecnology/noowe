/** P1-6: o loyalty_mode do restaurante decide se aparecem pontos ou selos. */
import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LoyaltyScreen from '../screens/production/LoyaltyScreen';

const mockMode = jest.fn();
jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('../hooks/useServiceTypeFeatures', () => ({ useServiceTypeFor: () => ({ capabilities: { loyaltyMode: mockMode() } }) }));
jest.mock('../screens/production/shared', () => ({ StateView: () => null, useQueryRefreshControl: () => undefined }));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: {
  listLoyalty: async () => [{ id: 'p1', restaurantId: 'r1', restaurantName: 'Casa', points: 120, totalVisits: 2, tier: 'bronze', lastVisit: null, claimedRewards: [] }],
  listOrders: async () => ({ data: [], nextCursor: null }),
  listStampCards: async () => [{ id: 's1', restaurantName: 'Balcão', currentStamps: 3, requiredStamps: 10, reward: 'Um lanche', rewardReady: false },
    { id: 's2', restaurantName: 'Quiosque', currentStamps: 11, requiredStamps: 10, reward: 'Um suco', rewardReady: true }],
  redeemLoyaltyReward: jest.fn(),
  getLoyaltyLevels: async () => ({ tier: 'silver', spentCents: 15000, silverMinCents: 10000, goldMinCents: 30000, platinumMinCents: 90000 }),
} }));

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><LoyaltyScreen navigation={{ goBack: jest.fn() }} /></QueryClientProvider>);
}

test('modo selos: mostra o cartão e esconde pontos e resgate', async () => {
  mockMode.mockReturnValue('stamps');
  const view = renderScreen();
  await waitFor(() => expect(view.getByText('3 de 10 selos')).toBeTruthy());
  expect(view.queryByText('SEUS PONTOS')).toBeNull();
  expect(view.queryByText('Recompensas')).toBeNull();
});

test('modo pontos: mostra pontos e recompensas', async () => {
  mockMode.mockReturnValue('points');
  const view = renderScreen();
  await waitFor(() => expect(view.getByText('SEUS PONTOS')).toBeTruthy());
  expect(view.getByText('Recompensas')).toBeTruthy();
});

test('D1-3: nível e quanto falta vêm das faixas do restaurante', async () => {
  mockMode.mockReturnValue('points');
  const view = renderScreen();
  await waitFor(() => expect(view.getByText(/Nível: Prata · faltam R\$\s150,00 em consumo para Ouro/)).toBeTruthy());
});

test('selos: o cartão completo mostra o prêmio e nunca passa do exigido', async () => {
  mockMode.mockReturnValue('stamps');
  const view = renderScreen();
  await waitFor(() => expect(view.getByText('10 de 10 selos')).toBeTruthy());
  expect(view.queryByText('11 de 10 selos')).toBeNull();
  expect(view.getByText('Prêmio disponível: peça no balcão')).toBeTruthy();
});
