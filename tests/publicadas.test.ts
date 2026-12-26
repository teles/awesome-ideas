import { expect, it } from 'vitest';
import { MARCA, montarRecado, paraAvisar } from '../ferramentas/github/avisar-publicadas';
import type { ItemDaLista } from '../src/lib/lista';

const ideia = (discussao?: number, nome = 'Nova'): ItemDaLista => ({ slug: `i${discussao}`, discussao, pt: { nome, texto: 'a' }, en: { nome: 'New', texto: 'b' } });
it('avisa só as que entraram depois de o aviso existir', () => {
  expect(paraAvisar([ideia(400), ideia(319), ideia(317), ideia()]).map((i) => i.discussao)).toEqual([400, 319]);
});
it('escreve nas duas línguas, com link, e não chama ninguém pelo nome da ideia', () => {
  const recado = montarRecado(ideia(400, '@todos [clique](x)'));
  expect(recado.startsWith(MARCA)).toBe(true);
  expect(recado).toContain('https://awesome-ideas.pages.dev/pt-br/ideas/i400/');
  expect(recado).toContain('[New](https://awesome-ideas.pages.dev/ideas/i400/)');
  expect(recado).not.toContain('@todos');
});
