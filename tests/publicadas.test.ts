import { expect, it } from 'vitest';
import { MARCA, montarAtualizada, montarRecado, paraAvisar } from '../ferramentas/github/avisar-publicadas';
import type { ItemDaLista } from '../src/lib/lista';

const ideia = (discussao?: number, nome = 'Nova'): ItemDaLista => ({ slug: `i${discussao}`, discussao, pt: { nome, texto: 'a' }, en: { nome: 'New', texto: 'b' } });
it('avisa só as que entraram depois de o aviso existir', () => {
  expect(paraAvisar([ideia(400), ideia(319), ideia(317), ideia()]).map((i) => i.discussao)).toEqual([400, 319]);
});
it('escreve nas duas línguas, com link, e não chama ninguém pelo nome da ideia', () => {
  const recado = montarRecado(ideia(400, '@todos [clique](x)'));
  expect(recado.startsWith(MARCA)).toBe(true);
  expect(recado).toContain('https://awesome-ideas.dev/pt-br/ideas/i400/');
  expect(recado).toContain('[New](https://awesome-ideas.dev/ideas/i400/)');
  expect(recado).not.toContain('@todos');
});
it('na atualização, mostra o resumo do card, que não muda sozinho', () => {
  expect(montarAtualizada(ideia(400))).not.toContain('resumo');
  const recado = montarAtualizada(ideia(400), { pt: 'Curto *assim*', en: 'Short' });
  expect(recado).toContain('> Curto \\*assim\\*\n>\n> Short');
  expect(recado).toContain('https://awesome-ideas.dev/pt-br/ideas/i400/');
});
