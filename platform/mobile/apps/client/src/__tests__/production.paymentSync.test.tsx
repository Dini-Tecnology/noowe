import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { usePaymentSync } from '../hooks/usePaymentSync';

const mockSync = jest.fn();
jest.mock('../services/bill-shares', () => ({ syncPayment: (id: string) => mockSync(id) }));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => mockSync.mockReset());

test('webhook atrasado: confirmação vinda da reconsulta atualiza a tela (validação de 29/11)', async () => {
  mockSync.mockResolvedValue({ status: 'completed' });
  const onSettled = jest.fn();
  renderHook(() => usePaymentSync('p1', onSettled), { wrapper });
  await waitFor(() => expect(onSettled).toHaveBeenCalled());
  expect(mockSync).toHaveBeenCalledWith('p1');
});

test('cobrança ainda pendente não dispara atualização; sem cobrança não reconsulta', async () => {
  mockSync.mockResolvedValue({ status: 'pending' });
  const onSettled = jest.fn();
  renderHook(() => usePaymentSync('p2', onSettled), { wrapper });
  await waitFor(() => expect(mockSync).toHaveBeenCalledWith('p2'));
  expect(onSettled).not.toHaveBeenCalled();
  mockSync.mockClear();
  renderHook(() => usePaymentSync(null, onSettled), { wrapper });
  expect(mockSync).not.toHaveBeenCalled();
});
