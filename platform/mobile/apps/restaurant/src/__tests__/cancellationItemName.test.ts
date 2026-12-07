/** F16: o card de cancelamento na Central de Aprovações diz a mesa e os itens. */
import { cancellationItemName } from '../screens/v2/shared/v2Types';

test('cancelamento leva a mesa e os itens do pedido', () => {
  expect(cancellationItemName({ table: 'Mesa 2', items: ['2x Risoto', '1x Suco'] })).toBe('Mesa 2 · 2x Risoto, 1x Suco');
});

test('pedido sem itens listados ainda diz a mesa', () => {
  expect(cancellationItemName({ table: 'Mesa 2', items: [] })).toBe('Conta Mesa 2');
});
