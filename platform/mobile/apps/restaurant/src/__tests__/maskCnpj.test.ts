jest.mock('@okinawa/shared/services/supabase-api', () => ({ supabaseApiAdapter: {} }));
import { maskCnpj } from '../screens/v2/config/PaymentAccountScreen';

test('F27: máscara de CNPJ', () => {
  expect(maskCnpj('11222333000181')).toBe('11.222.333/0001-81');
  expect(maskCnpj('11.222')).toBe('11.222');
  expect(maskCnpj('112223330001819999')).toBe('11.222.333/0001-81');
});
