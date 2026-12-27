import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { montarAviso, sugerirAssuntos } from '../ferramentas/github/avisar-parecidas';
import { atualizada, paraALista } from '../ferramentas/github/aprovacao';
import { vetorFalso } from '../ferramentas/github/ia-simulada';
import { conferir } from '../ferramentas/lista/montar';
import { calcular, pontosPorAssunto } from '../ferramentas/lista/parecidas';
import { ASSUNTOS, emOrdem, escreverAssuntos, lerAssuntos } from '../src/lib/assuntos';
import { escreverConversa, lerConversa } from '../src/lib/conversa';
import { assuntos as dadosDosAssuntos } from '../src/lib/dados-abertos';
import { doEndereco, paraEndereco } from '../src/lib/filtros';

const texto = { nome: 'Pairmodoro', texto: 'Divide sessões' };
const ideia = (slug: string, texto: string, assuntos?: string[]) => ({ slug, tipo: 'app', ...(assuntos && { assuntos }), pt: { nome: slug, texto }, en: { nome: slug, texto } });
const vetorizar = async (t: string[]) => t.map(vetorFalso);

describe('assuntos', () => {
  it('têm chaves que cabem no endereço e nomes que não se confundem', () => {
    const nomes = Object.entries(ASSUNTOS).flatMap(([k, n]) => [...new Set([k, ...n].map((x) => x.toLowerCase()))]);
    expect(new Set(nomes).size).toBe(nomes.length);
    for (const [k, n] of Object.entries(ASSUNTOS)) {
      expect(k).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(n.join('')).not.toMatch(/[,;/\n]/); // separam os assuntos na conversa
      expect([paraEndereco(k), doEndereco(k)]).toEqual([k, k]);
      expect(lerAssuntos(escreverAssuntos([k]))).toEqual({ assuntos: [k], desconhecidos: [] });
    }
  });
  it('lê em qualquer idioma, sem acento, em linhas ou com vírgula, até três', () => {
    expect(lerAssuntos('comida, JOBS\n- Musica / Music')).toEqual({ assuntos: ['food', 'jobs', 'music'], desconhecidos: [] });
    expect(lerAssuntos('Comida, Food, Viagem')).toEqual({ assuntos: ['food'], desconhecidos: ['Viagem'] });
    expect(lerAssuntos('Comida, Jogos, Música, GitHub').assuntos).toHaveLength(3);
    expect(lerAssuntos()).toEqual({ assuntos: [], desconhecidos: [] });
  });
  it('seguem a ordem alfabética de cada idioma', () => {
    expect(emOrdem(['music', 'food', 'pets'], 'pt')).toEqual(['pets', 'food', 'music']);
    expect(emOrdem(['music', 'food', 'pets'], 'en')).toEqual(['pets', 'food', 'music']);
    expect(emOrdem(['jobs', 'learning'], 'en')).toEqual(['jobs', 'learning']);
  });
  it('vão da conversa para a lista e de volta', () => {
    const body = escreverConversa({ pt: texto, tipo: 'app', assuntos: ['pomodoro', 'food'], aceite: true });
    expect(body).toContain('### Assuntos / Topics\n\nPomodoro, Comida / Food\n');
    expect(lerConversa('x', body).assuntos).toEqual(['pomodoro', 'food']);
    const conversa = { number: 7, title: 'Pairmodoro', body, author: null };
    const item = paraALista(conversa, [], 'teles');
    expect(item.assuntos).toEqual(['pomodoro', 'food']);
    const semAssunto = { ...conversa, body: escreverConversa({ pt: texto, tipo: 'app', aceite: true }) };
    expect(atualizada(semAssunto, item, 'teles')).not.toHaveProperty('assuntos');
  });
  it('não entram na lista se não existirem', () => {
    expect(() => conferir([ideia('a', 'x', ['food'])])).not.toThrow();
    for (const errados of [['viagem'], ['food', 'food'], ['food', 'jobs', 'music', 'games'], ['toString']]) expect(() => conferir([ideia('a', 'x', errados)])).toThrow('assunto');
  });
  it('estão nos dados abertos com os dois nomes', () => {
    const { tags } = dadosDosAssuntos(new URL('https://a.dev'));
    expect(tags.find((x) => x.id === 'food')).toMatchObject({ name: { en: 'Food', 'pt-BR': 'Comida' }, _links: { page: { href: 'https://a.dev/ideas/?tag=food' } } });
  });
  it.runIf(existsSync('lista/.github/DISCUSSION_TEMPLATE/ideas.yml'))('são os mesmos do formulário do GitHub', () => {
    const [, opcoes] = readFileSync('lista/.github/DISCUSSION_TEMPLATE/ideas.yml', 'utf8').match(/label: Assuntos \/ Topics[\s\S]*?options: \[(.+)\]/) ?? [];
    if (opcoes) expect(opcoes.split(', ').sort()).toEqual(Object.keys(ASSUNTOS).map((k) => escreverAssuntos([k])).sort());
  });
});

describe('parecidas por assunto', () => {
  it('aproximam as ideias que dividem um assunto, e mais se ele for raro', async () => {
    const lista = [ideia('dupla', 'programar junto', ['pomodoro', 'programming']), ideia('lampada', 'luz', ['pomodoro']), ideia('css', 'cores', ['programming']), ideia('vue', 'guia', ['programming']), ideia('outra', 'nada')];
    const pontos = pontosPorAssunto(lista);
    expect(pontos(lista[0], lista[1])).toBeGreaterThan(pontos(lista[0], lista[2]));
    expect(pontos(lista[0], lista[4])).toBe(0);
    const iguais = async (t: string[]) => t.map(() => [1, 0]);
    expect((await calcular(lista, iguais)).parecidas.dupla).toEqual(['lampada', 'css', 'vue', 'outra']);
  });
  it('o robô sugere, avisa do que não existe e não insiste se a pessoa escolheu', async () => {
    const vizinhas = ['a', 'b', 'c'].map((s) => ideia(s, 'receita de comida caseira', ['food']));
    expect(sugerirAssuntos(vizinhas)).toEqual(['food']);
    expect(sugerirAssuntos(vizinhas.slice(1))).toEqual([]);
    const corpo = (assuntos: string) => `### Português\n\nUma receita de comida\n\n### Assuntos / Topics\n\n${assuntos}`;
    expect(await montarAviso('Panela', corpo(''), vizinhas, vetorizar)).toContain('### Assuntos / Topics\n\nComida / Food');
    expect(await montarAviso('Panela', corpo('Comida'), vizinhas, vetorizar)).not.toContain('Sugestão');
    expect(await montarAviso('Panela', corpo('`@teles` viagem'), vizinhas, vetorizar)).toContain('`@teles viagem`');
  });
});
