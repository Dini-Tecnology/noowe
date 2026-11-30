/** S1-2: a confirmação do chamado mostra a previsão do restaurante, nunca um valor fixo. */
import fs from 'fs';
import path from 'path';

const source = fs.readFileSync(path.join(__dirname, '../screens/production/CallWaiterScreen.tsx'), 'utf8');

test('a previsão vem de etaMin, sem literal na tela', () => {
  expect(source).toContain('Tempo estimado: até {etaMin} min');
  expect(source).not.toMatch(/~\s?\d+\s?min/);
});
