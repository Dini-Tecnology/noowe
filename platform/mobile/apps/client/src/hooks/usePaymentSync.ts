import { useQuery } from '@tanstack/react-query';
import { syncPayment } from '../services/bill-shares';

const SYNC_INTERVAL_MS = 15_000;

/**
 * Enquanto a cobrança espera confirmação, pede ao servidor que reconsulte o provedor. O webhook continua
 * sendo o caminho principal; isto só cobre o atraso dele (o app nunca decide que pagou).
 */
export function usePaymentSync(paymentId: string | null | undefined, onSettled: () => void) {
  return useQuery({
    queryKey: ['payment-sync', paymentId],
    queryFn: async () => {
      const result = await syncPayment(paymentId!);
      if (result.status !== 'pending' && result.status !== 'creating') onSettled();
      return result;
    },
    enabled: !!paymentId,
    refetchInterval: SYNC_INTERVAL_MS,
    retry: false,
  });
}
