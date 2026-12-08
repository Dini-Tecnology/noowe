import { stripAccents } from '../strip-accents';

describe('stripAccents', () => {
  it('tira acento sem depender de normalize', () => {
    expect(stripAccents('QA · Quick Praça')).toBe('QA · Quick Praca');
    expect(stripAccents('Três São JOÃO ñ ü')).toBe('Tres Sao JOAO n u');
    // Texto já decomposto (c + cedilha combinante).
    expect(stripAccents('Praça')).toBe('Praca');
  });
});
