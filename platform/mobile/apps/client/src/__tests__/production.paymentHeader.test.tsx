/** PADRONIZAÇÃO: mesa e Quick usam o mesmo cabeçalho de pagamento. */
import fs from 'fs';
import path from 'path';

test.each(['SharePaymentScreen', 'QuickServiceCheckoutScreen'])('%s usa o cabeçalho de pagamento compartilhado', (screen) => {
  const source = fs.readFileSync(path.join(__dirname, `../screens/production/${screen}.tsx`), 'utf8');
  expect(source).toContain('<PaymentHeader ');
  expect(source).not.toContain('<LinearGradient');
});
