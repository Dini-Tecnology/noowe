/** F1-5 / MX-23 / O0-3: um formato de tempo só, e "A cobrar" conta mesas. */
import fs from 'fs';
import path from 'path';
import { minutesLabel, tablesToCharge } from '../screens/v2/shared/useRestaurantOperations';

test('tempos longos viram horas e dias, nunca "3805min"', () => {
  expect(minutesLabel(45)).toBe('45min');
  expect(minutesLabel(3805)).toBe('2d 15h');
});

test.each(['CallsScreen', 'CapacityRequestsScreen', 'WaitlistScreen'])('%s usa o formato único de tempo', (screen) => {
  const source = fs.readFileSync(path.join(__dirname, `../screens/v2/${screen}.tsx`), 'utf8');
  expect(source).toContain('minutesLabel(');
  expect(source).not.toMatch(/\$\{(minutes|diff)\} min/);
});

test('"A cobrar" conta mesas, não pedidos', () => {
  const bill = (tableSessionId: string | null, tableNumber: string) => ({ tableSessionId, tableNumber });
  expect(tablesToCharge([bill('s1', '4'), bill('s1', '4'), bill('s1', '4'), bill(null, '7')])).toBe(2);
});
