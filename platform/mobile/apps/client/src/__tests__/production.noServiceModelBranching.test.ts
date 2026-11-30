import fs from 'fs';
import path from 'path';
import { isCounterJourney, isTableJourney, journeyFeatures } from '@okinawa/shared/config/service-types';

// CLAUDE.md / IV-10: nada ramifica por service_model; ramifica-se por capacidade
// (journeyFeatures/isTableJourney/isCounterJourney em shared/config/service-types).
// Os dois apps e o código compartilhado, sem exceção.
const ROOT = path.join(__dirname, '../../../..');
const SOURCES = ['apps/client/src', 'apps/restaurant/src', 'shared'];
const MODEL = `'(fine_dining|casual_dining|quick_service)'`;
const FORBIDDEN = [new RegExp(`[!=]==\\s*${MODEL}`), new RegExp(`${MODEL}\\s*[!=]==`), new RegExp(`\\.includes\\(${MODEL}\\)`), new RegExp(`\\[${MODEL}(,\\s*${MODEL})*\\]\\.includes\\(`)];

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return ['__tests__', 'node_modules'].includes(e.name) ? [] : files(full);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [full] : [];
  });
}

test('nenhum arquivo dos apps compara o modelo de serviço', () => {
  const offenders = SOURCES.flatMap((source) => files(path.join(ROOT, source))).flatMap((file) => {
    const content = fs.readFileSync(file, 'utf8').replace(/\/\/.*$/gm, '');
    return FORBIDDEN.some((p) => p.test(content)) ? [path.relative(ROOT, file)] : [];
  });
  expect(offenders).toEqual([]);
});

test('flags de jornada saem da configuração do modelo', () => {
  expect(isTableJourney('fine_dining')).toBe(true);
  expect(isTableJourney('quick_service')).toBe(false);
  expect(isCounterJourney('quick_service')).toBe(true);
  expect(isCounterJourney(null)).toBe(false);
  expect(isTableJourney(undefined)).toBe(false);
  expect(journeyFeatures('x')).toBeNull();
});
