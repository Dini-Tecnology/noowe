/** F32: pedido de comanda já fechada não fica em "Em andamento". */
jest.mock('../hooks/useQuickReorder', () => ({ useQuickReorder: () => ({}) }));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: {} }));
import { filterOf } from '../screens/production/OrdersScreen';

const base = { serviceModel: 'fine_dining', fulfillmentStatus: 'delivered', refunded: false } as const;

test('entregue sem pagamento com a comanda aberta segue em andamento', () => {
  expect(filterOf({ ...base, status: 'delivered', paymentStatus: 'pending', sessionEnded: false } as any)).toBe('active');
});

test('entregue sem pagamento com a comanda fechada vai para concluídos', () => {
  expect(filterOf({ ...base, status: 'delivered', paymentStatus: 'pending', sessionEnded: true } as any)).toBe('completed');
});

test('cancelado continua em cancelados mesmo com a comanda fechada', () => {
  expect(filterOf({ ...base, status: 'cancelled', paymentStatus: 'pending', sessionEnded: true } as any)).toBe('cancelled');
});
