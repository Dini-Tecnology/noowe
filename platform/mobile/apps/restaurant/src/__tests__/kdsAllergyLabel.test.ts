import { kdsItemLabel } from '../screens/v2/shared/useRestaurantOperations';
import { mapBarQueueRow } from '../screens/v2/shared/kdsItems';

test('N1-3: o ticket do KDS mostra observação, alergia em destaque e alérgenos', () => {
  expect(kdsItemLabel({ id: 'i', order_id: 'o', name: 'Filé', quantity: 1, special_instructions: 'sem sal', dinerAllergies: 'amendoim', allergens: ['glúten'] } as any))
    .toBe('1x Filé · obs: sem sal · ALERGIA: AMENDOIM · contém glúten');
  expect(kdsItemLabel({ id: 'i', order_id: 'o', name: 'Suco', quantity: 2 } as any)).toBe('2x Suco');
});

test('N1-3: o ticket do bar mostra a mesma alergia e os mesmos alérgenos da cozinha', () => {
  const { mapBarQueueRow } = jest.requireActual('../screens/v2/shared/kdsItems');
  const row = mapBarQueueRow({ id: 'b', status: 'preparing', name: 'Malbec', allergens: ['sulfitos'], dinerAllergies: 'amendoim' });
  expect(row.notes).toBe('ALERGIA: AMENDOIM · contém sulfitos');
  expect(mapBarQueueRow({ id: 'c', status: 'pending', name: 'Água' }).notes).toBeNull();
});

test('O6-7: pedido de quem está na fila aparece como área de espera no bar', () => {
  expect(mapBarQueueRow({ id: '1', status: 'preparing', customer_name: 'Ana', fromWaitlist: true }).tableLabel)
    .toBe('Área de espera · Ana');
});
