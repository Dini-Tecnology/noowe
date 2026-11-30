/** P2-2: o relatório mostra a nota de quem atendeu. */
import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { AttendantRatingsCard } from '../screens/v2/shared/AttendantRatingsCard';

const mockRatings = jest.fn();
jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: { getAttendantRatings: (...a: unknown[]) => mockRatings(...a) } }));

test('mostra nome, nota e quantidade', async () => {
  mockRatings.mockResolvedValue([{ userId: 'u1', name: 'Bia', reviews: 3, avgRating: 4.7 }]);
  const view = render(<AttendantRatingsCard restaurantId="r1" />);
  await waitFor(() => expect(view.getByText('Bia')).toBeTruthy());
  expect(view.getByText('Nota 4.7 · 3 avaliações')).toBeTruthy();
  expect(mockRatings).toHaveBeenCalledWith('r1');
});
