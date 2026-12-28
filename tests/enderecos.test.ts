import { describe, expect, it } from 'vitest';
import { doEndereco, paraEndereco } from '../src/lib/filtros';
import { ORDENS } from '../src/lib/busca';
import { autoresDe, chaveDoAutor } from '../src/lib/autores';
import { rotas } from '../src/lib/i18n';
import { recentes as ideias, TAMANHOS } from '../src/lib/ideias';

describe('endereços', () => {
  it('usa o mesmo caminho em inglês nos dois idiomas', () => {
    for (const criar of [rotas.dia, rotas.todas, rotas.mandar, rotas.sobre, rotas.privacidade]) expect(criar('pt')).toBe(`/pt-br${criar('en')}`);
    const miau = ideias.find((i) => i.id === 'meow')!;
    expect([rotas.ideia('en', miau), rotas.ideia('pt', miau)]).toEqual(['/ideas/meow/', '/pt-br/ideas/meow/']);
  });
  it('traduz os filtros na ida e na volta', () => {
    const valores = ['app', 'site', 'bookmarklet', 'extensao', 'jogo', 'bot', 'dispositivo', 'ferramenta', 'aberta', 'existe', 'arquivada', ...ORDENS, ...TAMANHOS.map(String)];
    expect(new Set(valores.map(paraEndereco)).size).toBe(valores.length);
    for (const v of valores) expect(doEndereco(paraEndereco(v))).toBe(v);
  });
  it('junta as ideias da mesma pessoa e não mistura as de pessoas diferentes', () => {
    expect(rotas.doAutor('pt', { nome: 'Roberto', link: 'https://github.com/RobertoPC/' })).toBe('/pt-br/ideas/?author=robertopc');
    expect([{ nome: ' João & Zé! ' }, { nome: 'Ana', link: 'https://ana.dev' }, { nome: '日本' }, { nome: '🐱' }].map(chaveDoAutor)).toEqual(['joao-ze', 'ana', '日本', '🐱']);
    const [will, outro] = [{ nome: 'William', link: 'https://github.com/woliveiras' }, { nome: 'Will Oliveira', link: 'https://github.com/WOliveiras/' }];
    expect(autoresDe([will, outro, { nome: 'Ana' }].map((autor) => ({ autor })))).toEqual({ woliveiras: will, ana: { nome: 'Ana' } });
    // Toda ideia da lista tem uma chave que serve de endereço.
    for (const i of ideias) expect(autoresDe(ideias)[chaveDoAutor(i.autor)]).toBeDefined();
  });
});
