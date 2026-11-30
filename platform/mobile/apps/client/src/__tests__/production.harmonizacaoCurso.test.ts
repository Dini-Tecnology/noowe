/** D1-1: a bebida vem do curso do item, não do nome da categoria ("Cervejas" e "Sucos" também valem). */
import fs from 'fs';
import path from 'path';

test('a harmonização não adivinha bebida pelo nome da categoria', () => {
  const source = fs.readFileSync(path.join(__dirname, '../screens/production/HarmonizacaoScreen.tsx'), 'utf8');
  expect(source).toContain("item.course === 'drink'");
  expect(source).not.toMatch(/bebida\|vinho/);
});
