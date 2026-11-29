import { kdsItemLabel } from '../screens/v2/shared/useRestaurantOperations';

test('N1-3: o ticket do KDS mostra observação, alergia em destaque e alérgenos', () => {
  expect(kdsItemLabel({ id: 'i', order_id: 'o', name: 'Filé', quantity: 1, special_instructions: 'sem sal', dinerAllergies: 'amendoim', allergens: ['glúten'] } as any))
    .toBe('1x Filé · obs: sem sal · ALERGIA: AMENDOIM · contém glúten');
  expect(kdsItemLabel({ id: 'i', order_id: 'o', name: 'Suco', quantity: 2 } as any)).toBe('2x Suco');
});
