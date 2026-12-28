import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { confiar } from '../ferramentas/github/aprovacao';
import { aprovar, lerDisparo, type Mundo } from '../ferramentas/github/aprovar';
import { conferir } from '../ferramentas/lista/montar';
import type { Conversa } from '../ferramentas/github/pedir';
import paletas from '../src/data/paletas.json';
import { conferirCorpo, escreverConversa } from '../src/lib/conversa';
import type { ItemDaLista } from '../src/lib/lista';
import { tracar } from '../src/lib/traco';

const DONO = 'teles';
const texto = (nome: string, extra = {}) => escreverConversa({ pt: { nome, texto: 'gatos na tela' }, en: { nome: `${nome} en`, texto: 'cats on screen' }, tipo: 'app', aceite: true, ...extra });
/** Como o formulário do GitHub escreve: o nome fica só no título. */
const doFormulario = '### Português\n\ngatos na tela\n\n### English\n\n_No response_\n\n### Tipo / Type\n\nApp\n\n### Licença / License\n\n- [X] ok';
const conversa = (number: number, body = texto(`Ideia ${number}`), extra: Partial<Conversa> = {}): Conversa => ({
  id: `D${number}`, number, title: `Ideia ${number}`, body, closed: false, author: { login: 'ana' }, category: { slug: 'ideas' },
  labels: { nodes: [{ id: 'L1', name: 'approved' }] }, ...extra,
});
const editadaPor = (login: string) => ({ lastEditedAt: '2026-12-27T10:00:00Z', editor: { login } });
const comEtiqueta = (name: string) => ({ labels: { nodes: [{ id: 'L1', name: 'approved' }, { id: 'L2', name }] } });

/** Roda o robô sem tocar em arquivo nem no GitHub. */
async function rodar(conversas: Conversa[], opcoes: Partial<Mundo> = {}) {
  const [recusas, falas]: [{ numero: number; etiqueta: string; recado: string }[], string[]] = [[], []];
  const mundo: Mundo = {
    conversas, ideias: [], registros: [], paletas, dono: DONO, disparo: null, deEtiqueta: false,
    gravarLista: conferir, gravarDesenho: () => {},
    recusar: async (c, etiqueta, recado) => { recusas.push({ numero: c.number, etiqueta, recado }); },
    dizer: (t) => { falas.push(t); }, ...opcoes,
  };
  await aprovar(mundo);
  return { recusas, falas, ideias: mundo.ideias, registros: mundo.registros };
}

describe('o que o GitHub esconde não entra no site', () => {
  it.each([
    ['um comentário', `${texto('Miau')}\n<!-- ### English\n\n**Miau**\n\nxingamento -->`, 'comentário escondido'],
    ['uma seção recolhida', texto('Miau').replace('gatos na tela', 'gatos <details><summary>mais</summary>xingamento</details>'), '<details>'],
    ['uma marcação que some', texto('Miau').replace('gatos na tela', 'gatos <xingamento aqui>'), '<xingamento aqui>'],
    ['uma seção repetida', `${texto('Miau')}\n\n### English\n\n**Miau**\n\noutro texto`, 'mais de uma vez'],
    ['uma seção repetida com recuo', `${texto('Miau')}\n\n   ### Português\n\n**Miau**\n\noutro texto`, 'mais de uma vez'],
    ['uma referência de link', `${texto('Miau')}\n\n[x]: https://outro.site`, 'referência de link'],
    ['letras invisíveis', texto('Miau').replace('gatos', 'ga\u202Etos'), 'invisíveis'],
  ])('recusa %s', async (_, corpo, motivo) => {
    const { recusas, ideias } = await rodar([conversa(400, corpo)]);
    expect(ideias).toEqual([]);
    expect(recusas).toHaveLength(1);
    expect(recusas[0].recado).toContain(motivo);
  });
  it('aceita o que o site escreve, com desenho e emoji', () => {
    const d = tracar(Array.from({ length: 40 }, (_, i): [number, number] => [20 + i * 3, 80 + 30 * Math.sin(i / 5)]))!;
    const feito = { dados: JSON.stringify({ combinacao: 286, formas: [{ tipo: 'traco', d }] }), aceite: true };
    expect(conferirCorpo(texto('Família 👨‍👩‍👧 [com link](https://exemplo.dev) e 2 < 3', { feito, autor: { nome: 'Ana', link: 'https://ana.dev' }, assuntos: ['food'] }))).toBeNull();
  });
  it('explica nas duas línguas e não pede a quem mandou que ponha a etiqueta', async () => {
    const { recusas: [{ recado }] } = await rodar([conversa(400, `${texto('Miau')}<!-- x -->`)]);
    expect(recado).toMatch(/^Esta ideia ainda não entrou na lista: .+\n\nThis idea is not on the list yet: the text has a hidden comment/);
    expect(recado).not.toMatch(/ponha a etiqueta|add the label/i);
  });
});

describe('só entra o texto que foi aprovado', () => {
  const [daAna, doTeles] = [conversa(400), conversa(401, undefined, { author: { login: DONO } })];
  const editada = { ...daAna, ...editadaPor('ana') };
  const disparo = (c: Conversa) => ({ number: c.number, title: c.title, body: c.body });

  it.each([
    ['nunca editada, com o nome no texto', daAna, null, false, 'sim'],
    ['do próprio dono', { ...doTeles, ...editadaPor(DONO) }, null, false, 'sim'],
    ['de outra pessoa, mas o dono editou por último', { ...daAna, ...editadaPor('Teles') }, null, false, 'sim'],
    ['editada por quem mandou, igual ao que foi aprovado', editada, disparo(editada), true, 'sim'],
    ['editada depois da etiqueta', { ...editada, body: texto('Outra coisa') }, disparo(editada), true, 'mudou'],
    ['com o título trocado depois da etiqueta', { ...conversa(400, doFormulario), title: 'Xingamento' }, disparo(conversa(400, doFormulario)), true, 'mudou'],
    ['editada, quando a etiqueta que disparou foi a de outra conversa', editada, disparo(doTeles), true, 'esperar'],
    ['editada, na publicação da madrugada', editada, null, false, 'sem-prova'],
    ['do formulário do GitHub, onde o nome é o título, sem o aviso dela', conversa(400, doFormulario), null, false, 'sem-prova'],
    ['do formulário do GitHub, aberta pelo dono', conversa(400, doFormulario, { author: { login: DONO } }), null, false, 'sim'],
    ['editada por alguém que não existe mais', { ...daAna, lastEditedAt: '2026-12-27T10:00:00Z', editor: null }, null, false, 'sem-prova'],
  ] as const)('%s: %s', (_, c, aviso, deEtiqueta, esperado) => expect(confiar(c, DONO, aviso, deEtiqueta)).toBe(esperado));

  it('uma quebra de linha diferente não conta como mudança', () => {
    expect(confiar(editada, DONO, { ...disparo(editada), body: `${editada.body.replaceAll('\n', '\r\n')}\r\n` }, true)).toBe('sim');
  });
  it('recusa a que mudou, deixa esperando a que ainda vai ter a vez e publica as outras', async () => {
    const mudou = { ...editada, body: texto('Trocada') };
    const outra = { ...conversa(402), ...editadaPor('bia') };
    const { recusas, ideias, falas } = await rodar([mudou, doTeles, outra], { disparo: disparo(editada), deEtiqueta: true });
    expect(ideias.map((i) => i.discussao)).toEqual([401]);
    expect(recusas.map((r) => [r.numero, r.etiqueta])).toEqual([[400, 'approved']]);
    expect(recusas[0].recado).toContain('mudou depois da aprovação');
    expect(falas.join('\n')).toContain('#402: espera');
  });
  it('na madrugada, devolve ao dono a que não dá para confirmar', async () => {
    const { recusas, ideias } = await rodar([editada]);
    expect(ideias).toEqual([]);
    expect(recusas[0].recado).toContain('não deu para confirmar');
  });
  it('vale também para a etiqueta update', async () => {
    const naLista: ItemDaLista = { slug: 'ideia-400', discussao: 400, tipo: 'app', pt: { nome: 'Ideia 400', texto: 'gatos na tela' }, en: { nome: 'Ideia 400 en', texto: 'cats on screen' }, autor: { nome: 'ana', link: 'https://github.com/ana' } };
    const nova = { ...editada, body: texto('Ideia 400').replace('gatos', 'gatões'), ...comEtiqueta('update') };
    const antes = await rodar([nova], { ideias: [naLista], disparo: disparo({ ...nova, body: editada.body }), deEtiqueta: true });
    expect(antes.recusas.map((r) => r.etiqueta)).toEqual(['update']);
    expect(antes.ideias[0].pt.texto).toBe('gatos na tela');
    const depois = await rodar([nova], { ideias: [naLista], disparo: disparo(nova), deEtiqueta: true });
    expect(depois.recusas).toEqual([]);
    expect(depois.ideias[0]).toMatchObject({ slug: 'ideia-400', pt: { texto: 'gatões na tela' } });
  });
});

describe('uma conversa com problema não segura as outras', () => {
  it.each([
    ['colchete no crédito', texto('Miau', { autor: { nome: 'A]na', link: 'https://ana.dev' } })],
    ['dois links no crédito', texto('Miau').replace('### Licença', '### Crédito / Credit\n\nAna https://ana.dev https://outra.dev\n\n### Licença')],
    ['licença desmarcada', texto('Miau').replace('[x]', '[ ]')],
    ['texto enorme', texto('Miau').replace('gatos', 'a'.repeat(501))],
  ])('%s', async (_, corpo) => {
    const { recusas, ideias } = await rodar([conversa(400, corpo, { author: { login: DONO } }), conversa(401)]);
    expect(recusas.map((r) => r.numero)).toEqual([400]);
    expect(ideias.map((i) => i.discussao)).toEqual([401]);
  });
  it('um assunto que não existe mais impede a atualização em vez de sumir da ideia', async () => {
    const naLista: ItemDaLista = { slug: 'ideia-400', discussao: 400, tipo: 'app', assuntos: ['food'], pt: { nome: 'Ideia 400', texto: 'gatos na tela' }, en: { nome: 'Ideia 400 en', texto: 'cats on screen' } };
    const c = conversa(400, `${texto('Ideia 400')}\n\n### Assuntos / Topics\n\nCulinária / Cooking`, { author: { login: DONO }, ...comEtiqueta('update') });
    const { recusas, ideias } = await rodar([c], { ideias: [naLista] });
    expect(recusas[0].recado).toContain('"Culinária / Cooking"');
    expect(ideias[0].assuntos).toEqual(['food']);
  });
  it('ignora a conversa fechada', async () => expect((await rodar([conversa(400, undefined, { closed: true })])).ideias).toEqual([]));
});

describe('desenho aprovado', () => {
  const d = tracar(Array.from({ length: 40 }, (_, i): [number, number] => [20 + i * 3, 80 + 30 * Math.sin(i / 5)]))!;
  const comDesenho = (number: number, formas: unknown[] = [{ tipo: 'traco', d }], login = 'ana') =>
    conversa(number, texto(`Ideia ${number}`, { feito: { dados: JSON.stringify({ combinacao: 286, formas }), aceite: true } }), { author: { login }, ...comEtiqueta('approved-drawing') });
  it('entra com a ideia, ganha o dia de estreia e não exige o tamanho', async () => {
    const guardados: string[] = [];
    const { registros, ideias, recusas } = await rodar([comDesenho(400), comDesenho(401, undefined, DONO)], { gravarDesenho: (slug) => { guardados.push(slug); } });
    expect(recusas).toEqual([]);
    expect(ideias).toHaveLength(2);
    expect(guardados).toEqual(['ideia-400-en', 'ideia-401-en']);
    expect(registros.map((r) => [r.slug, r.status, !!r.desenhista, r.tamanho])).toEqual([['ideia-400-en', 'aberta', true, undefined], ['ideia-401-en', 'aberta', false, undefined]]);
    expect(new Set(registros.map((r) => r.estreia)).size).toBe(2);
  });
  it('um desenho que sai do quadro é recusado, e a ideia entra mesmo assim', async () => {
    const { registros, ideias, recusas } = await rodar([comDesenho(400, [{ tipo: 'traco', d: 'M10 10C900 10 20 20 30 30' }])]);
    expect(ideias).toHaveLength(1);
    expect(registros).toEqual([]);
    expect(recusas.map((r) => r.etiqueta)).toEqual(['approved-drawing']);
    expect(recusas[0].recado).toContain('the drawing goes outside the frame');
  });
});

describe('aviso que disparou a publicação', () => {
  const guardar = (dados: unknown) => { const arquivo = join(mkdtempSync(join(tmpdir(), 'aviso-')), 'event.json'); writeFileSync(arquivo, JSON.stringify(dados)); return arquivo; };
  it('lê a conversa como estava quando a etiqueta foi posta', () => {
    const arquivo = guardar({ action: 'labeled', label: { name: 'approved' }, discussion: { number: 400, title: 'Miau', body: 'texto', outra: 1 } });
    expect(lerDisparo('discussion', arquivo)).toEqual({ number: 400, title: 'Miau', body: 'texto' });
  });
  it.each([['schedule', { action: 'labeled', discussion: { number: 1, title: 'a', body: 'b' } }], ['discussion', { action: 'created', discussion: { number: 1, title: 'a', body: 'b' } }], ['discussion', { action: 'labeled' }]])('não inventa um quando veio de %s', (nome, dados) => {
    expect(lerDisparo(nome, guardar(dados))).toBeNull();
  });
  it('sem arquivo, segue sem aviso', () => expect(lerDisparo('discussion', '/nao/existe.json')).toBeNull());
});
