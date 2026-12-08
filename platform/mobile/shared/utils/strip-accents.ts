// No build Release (Hermes), `normalize('NFD')` não tirou o acento de "Praça" e a busca não achava
// o restaurante. Tabela explícita não depende do suporte a Unicode do motor JS.
const FROM = 'áàâãäåçéèêëíìîïñóòôõöúùûüýÿÁÀÂÃÄÅÇÉÈÊËÍÌÎÏÑÓÒÔÕÖÚÙÛÜÝ';
const TO = 'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY';

export function stripAccents(text: string): string {
  return text
    .replace(/[À-ÿ]/g, (c) => {
      const i = FROM.indexOf(c);
      return i < 0 ? c : TO[i];
    })
    .replace(/[̀-ͯ]/g, '');
}
