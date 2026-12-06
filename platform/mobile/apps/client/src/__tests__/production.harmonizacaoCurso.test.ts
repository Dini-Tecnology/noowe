/** D1-1: a bebida vem do curso do item, não do nome da categoria ("Cervejas" e "Sucos" também valem). */
import fs from 'fs';
import path from 'path';

test('a harmonização não adivinha bebida pelo nome da categoria', () => {
  const source = fs.readFileSync(path.join(__dirname, '../screens/production/HarmonizacaoScreen.tsx'), 'utf8');
  expect(source).toContain("item.course === 'drink'");
  expect(source).not.toMatch(/bebida\|vinho/);
});

// F25: comportamento, não leitura do código-fonte.
import { suggestPairingFromMenu } from '../screens/production/home-restaurant-ui';

describe('suggestPairingFromMenu', () => {
  const drinks = [{ name: 'Tinto da casa', description: 'vinho tinto' }, { name: 'Suco de laranja', description: null }];
  it('sem bebida no cardápio, não sugere nada', () => {
    expect(suggestPairingFromMenu({ name: 'Picanha', description: 'carne grelhada' }, [])).toBeNull();
  });
  it('só cita bebida que existe no cardápio', () => {
    const text = suggestPairingFromMenu({ name: 'Picanha', description: 'carne grelhada' }, drinks) ?? '';
    expect(drinks.some((d) => text.includes(d.name)) || text.includes('garçom')).toBe(true);
  });
  it('sem bebida compatível, pede ao garçom em vez de inventar', () => {
    const text = suggestPairingFromMenu({ name: 'Picanha', description: 'carne' }, [{ name: 'Água', description: null }]);
    expect(text).toMatch(/garçom/);
  });
});
