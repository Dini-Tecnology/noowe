import React from 'react';
import { render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: any) => children }));
jest.mock('@react-navigation/bottom-tabs', () => ({ useBottomTabBarHeight: () => 80 }));
jest.mock('../services/customer-backend', () => ({
  __esModule: true,
  default: {
    getProfile: jest.fn().mockResolvedValue({ fullName: 'QA Ana', username: 'qa-ana', email: 'qa@example.invalid', avatarUrl: null }),
    listLoyalty: jest.fn().mockResolvedValue([
      { id: '1', restaurantId: 'a', restaurantName: 'A', points: 900, totalVisits: 3, tier: 'silver', lastVisit: null, claimedRewards: [] },
      { id: '2', restaurantId: 'b', restaurantName: 'B', points: 10, totalVisits: 1, tier: 'gold', lastVisit: null, claimedRewards: [] },
    ]),
    getUnreadNotificationCount: jest.fn().mockResolvedValue(0),
    signOut: jest.fn(),
  },
}));

// R20: o nível do Perfil é o do servidor (por restaurante), não uma régua de pontos fixa no app.
test('R20: cartão mostra o melhor nível vindo do servidor', async () => {
  const ProfileScreen = require('../screens/production/ProfileScreen').default;
  const view = render(
    <QueryClientProvider client={new QueryClient()}><ProfileScreen navigation={{ navigate: jest.fn() }} /></QueryClientProvider>,
  );
  expect(await view.findByText('Nível Gold')).toBeTruthy();
  expect(view.getByText('Seu melhor nível entre 2 restaurantes')).toBeTruthy();
  expect(view.queryByText(/pontos para/)).toBeNull();
});
