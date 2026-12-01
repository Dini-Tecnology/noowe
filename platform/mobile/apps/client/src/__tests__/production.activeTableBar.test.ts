/** Faixa "Voltar à comanda": aparece com comanda ativa, fora da comanda e fora da aba Home. */
jest.mock('../contexts/VisitSessionContext', () => ({ useVisitSession: () => ({ session: null }) }));
import { shouldShowActiveTableBar } from '../components/table/ActiveTableBar';

describe('shouldShowActiveTableBar', () => {
  it('sem comanda ativa, nunca aparece', () => {
    expect(shouldShowActiveTableBar({ name: 'Cart' }, false)).toBe(false);
    expect(shouldShowActiveTableBar({ name: 'Restaurant' }, false)).toBe(false);
  });

  it('com comanda ativa aparece nas telas comuns', () => {
    expect(shouldShowActiveTableBar({ name: 'Restaurant' }, true)).toBe(true);
  });

  it('na aba Home o card da própria Home basta; nas outras abas aparece', () => {
    expect(shouldShowActiveTableBar({ name: 'Main', params: { screen: 'Home' } }, true)).toBe(false);
    expect(shouldShowActiveTableBar({ name: 'Main' }, true)).toBe(false);
    expect(shouldShowActiveTableBar({ name: 'Main', params: { screen: 'Orders' } }, true)).toBe(true);
  });

  it('nas telas da própria comanda não aparece', () => {
    expect(shouldShowActiveTableBar({ name: 'Harmonizacao' }, true)).toBe(false);
  });
});
