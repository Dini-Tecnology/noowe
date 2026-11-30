/** APP-01: a comanda que chega só depois do login ainda leva o cliente a ela. */
import { renderHook, waitFor } from '@testing-library/react-native';
import { useResumeActiveComanda } from '../navigation/useComandaResume';

let mockVisit: { session: { tableSessionId: string } | null; restoring: boolean };
const mockGoToComanda = jest.fn();
jest.mock('../contexts/VisitSessionContext', () => ({ useVisitSession: () => mockVisit }));
jest.mock('../services/customer-push', () => ({ Notifications: { getLastNotificationResponseAsync: async () => null } }));
jest.mock('../utils/pending-table-invite', () => ({ hasPendingTableInvite: async () => false }));
jest.mock('../utils/pending-table-qr', () => ({ hasPendingTableQr: async () => false }));
jest.mock('../navigation/comanda', () => ({ goToComanda: (...a: unknown[]) => mockGoToComanda(...a) }));

test('sem comanda na abertura, espera por ela e vai assim que chega', async () => {
  mockVisit = { session: null, restoring: false };
  const navigation = {};
  const hook = renderHook(() => useResumeActiveComanda(navigation));
  expect(mockGoToComanda).not.toHaveBeenCalled();
  mockVisit = { session: { tableSessionId: 's1' }, restoring: false };
  hook.rerender(undefined);
  await waitFor(() => expect(mockGoToComanda).toHaveBeenCalledTimes(1));
});
