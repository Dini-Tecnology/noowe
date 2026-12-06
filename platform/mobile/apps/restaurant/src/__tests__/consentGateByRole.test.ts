/** F14: novos Termos não interrompem o turno da equipe operacional; dono e gerente continuam bloqueados. */
jest.mock('../services/supabase', () => ({ getSupabaseClient: () => ({}) }), { virtual: true });
import { isOperationalRole } from '../contexts/RestaurantRoleContext';

test.each(['kitchen', 'chef', 'waiter', 'bar', 'cashier', 'maitre'])('%s não é bloqueado no turno', (role) => {
  expect(isOperationalRole(role as never)).toBe(true);
});
test.each(['owner', 'manager'])('%s segue bloqueado', (role) => {
  expect(isOperationalRole(role as never)).toBe(false);
});
test('sem papel carregado, bloqueia (conservador)', () => {
  expect(isOperationalRole(null)).toBe(false);
});
