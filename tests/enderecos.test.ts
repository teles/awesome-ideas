import { describe, expect, it } from 'vitest';
import { doEndereco, paraEndereco } from '../src/lib/filtros';
import { ORDENS } from '../src/lib/busca';
import { autoresDe, chaveDoAutor } from '../src/lib/autores';
import { rotas, textos } from '../src/lib/i18n';
import { TIPOS } from '../src/lib/conversa';
import { existsSync, readFileSync } from 'node:fs';
import { ESTADOS, recentes as ideias, TAMANHOS } from '../src/lib/ideias';

it('cada tipo de ideia tem nome nos dois idiomas, no filtro e no formulário do GitHub', () => {
  const tipos = Object.keys(TIPOS).sort();
  for (const idioma of ['pt', 'en'] as const) {
    expect(Object.keys(textos[idioma].tipos).sort()).toEqual(tipos);
    for (const k of tipos) expect(textos[idioma].tipos[k as keyof typeof textos.pt.tipos]).toBe(TIPOS[k][idioma === 'pt' ? 0 : 1]);
  }
  for (const k of tipos) expect(doEndereco(paraEndereco(k))).toBe(k);
  if (!existsSync('lista/.github/DISCUSSION_TEMPLATE/ideas.yml')) return;
  const [, opcoes] = readFileSync('lista/.github/DISCUSSION_TEMPLATE/ideas.yml', 'utf8').match(/label: Tipo \/ Type\s+options: \[(.+)\]/) ?? [];
  expect(opcoes.split(', ').sort()).toEqual(Object.values(TIPOS).map((nomes) => [...new Set(nomes)].join(' / ')).sort());
});

describe('endereços', () => {
  it('usa o mesmo caminho em inglês nos dois idiomas', () => {
    for (const criar of [rotas.dia, rotas.todas, rotas.mandar, rotas.sobre, rotas.privacidade, rotas.doodles]) expect(criar('pt')).toBe(`/pt-br${criar('en')}`);
    const miau = ideias.find((i) => i.id === 'meow')!;
    expect([rotas.ideia('en', miau), rotas.ideia('pt', miau)]).toEqual(['/ideas/meow/', '/pt-br/ideas/meow/']);
  });
  it('traduz os filtros na ida e na volta', () => {
    const valores = ['app', 'site', 'bookmarklet', 'extensao', 'jogo', 'bot', 'dispositivo', 'ferramenta', ...ESTADOS, ...ORDENS, ...TAMANHOS.map(String)];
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
