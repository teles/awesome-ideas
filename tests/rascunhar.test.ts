import Anthropic from '@anthropic-ai/sdk';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ESQUEMA, montarPedido, pelaAnthropic, SemIA, sortearCores } from '../ferramentas/github/desenhista';
import { paraOSite } from '../ferramentas/github/desenhos';
import type { Conversa } from '../ferramentas/github/pedir';
import { contarAntes, LIMITE, rascunhar, type Mundo } from '../ferramentas/github/rascunhar';
import paletas from '../src/data/paletas.json';
import { conferirCorpo, escreverConversa, guardarRascunho, lerConversa } from '../src/lib/conversa';
import { lista } from '../src/lib/lista';

const formas = [{ tipo: 'mancha', d: 'M10 10L50 10L50 50Z' }, { tipo: 'ponto', cx: 50, cy: 50, r: 4 }];
const dados = { pt: { nome: 'Gato', texto: 'mia' }, aceite: true };
const conversa = (extra: Partial<Conversa> = {}, etiquetas = ['draw']): Conversa => ({
  id: 'D_1', number: 400, title: 'Gato', body: escreverConversa(dados), author: { login: 'ana' }, closed: false, category: { slug: 'ideas' }, labels: { nodes: etiquetas.map((name) => ({ id: name, name })) }, ...extra,
});
function montar(c: Conversa, extra: Partial<Mundo> = {}) {
  const feito = { pedidos: [] as string[], corpos: [] as string[], respostas: [] as string[], ditos: [] as string[] };
  const mundo: Mundo = {
    numero: 400, ideias: lista, registros: [], paletas, antes: 0, ler: async () => [c],
    desenhar: async ({ pedido }) => { feito.pedidos.push(pedido); return { cena: 'um gato', formas }; },
    gravar: async (_, corpo) => { feito.corpos.push(corpo); }, responder: async (_, t) => { feito.respostas.push(t); }, dizer: (t) => { feito.ditos.push(t); }, ...extra,
  };
  return { mundo, feito };
}

describe('rascunho na conversa', () => {
  it('guarda, relê e passa na conferência, sem mexer no resto', () => {
    const antes = escreverConversa({ ...dados, autor: { nome: 'Ana' } });
    const depois = guardarRascunho(antes, '{"a":1}');
    expect(depois.startsWith(antes)).toBe(true);
    expect(conferirCorpo(depois)).toBeNull();
    expect(lerConversa('Gato', depois)).toMatchObject({ ...dados, autor: { nome: 'Ana' }, feito: { dados: '{"a":1}', aceite: true, ia: true } });
  });
  it('troca o rascunho anterior, mesmo com quebras de linha do Windows', () => {
    const depois = guardarRascunho(guardarRascunho(escreverConversa(dados), '{"a":1}').replaceAll('\n', '\r\n'), '{"a":2}');
    expect(depois.match(/Dados do desenho/g)).toHaveLength(1);
    expect(lerConversa('Gato', depois).feito?.dados).toBe('{"a":2}');
  });
  it('o desenho de uma pessoa não é marcado como de IA', () => expect(lerConversa('Gato', escreverConversa({ ...dados, feito: { dados: '{}', aceite: true } })).feito).toEqual({ dados: '{}', aceite: true }));
});

describe('robô da etiqueta draw', () => {
  it('guarda um rascunho que a aprovação aceita, sem dar o crédito a quem mandou a ideia', async () => {
    const { mundo, feito } = montar(conversa());
    expect(await rascunhar(mundo)).toBe(true);
    expect(feito.pedidos[0]).toContain('Nome: Gato\nO que faz: mia');
    expect(feito.pedidos[0]).not.toContain('ana');
    expect(feito.respostas).toHaveLength(1);
    const { registro, svg } = paraOSite(conversa({ body: feito.corpos[0] }), 'cat', 'teles', paletas);
    expect(registro).toMatchObject({ slug: 'cat', comIA: true });
    expect(registro).not.toHaveProperty('desenhista');
    expect(svg).toContain('M10 10L50 10L50 50Z');
  });
  const pessoa = escreverConversa({ ...dados, feito: { dados: '{}', aceite: true } });
  it.each<[string, Conversa, Partial<Mundo>, string]>([
    ['no limite do dia', conversa(), { antes: LIMITE }, '24 horas'],
    ['em conversa fechada', conversa({ closed: true }), {}, 'fechada'],
    ['por cima do desenho de uma pessoa', conversa({ body: pessoa }), {}, 'alguém já mandou'],
    ['se o desenho já seria publicado', conversa({}, ['draw', 'approved-drawing']), {}, 'approved-drawing'],
    ['com texto escondido', conversa({ body: `${escreverConversa(dados)}\n<!-- oi -->` }), {}, 'escondido'],
    ['com texto enorme', conversa({ body: escreverConversa({ pt: { nome: 'Gato', texto: 'a'.repeat(501) } }) }), {}, '500'],
    ['sem texto', conversa({ body: 'oi' }), {}, 'texto da ideia'],
    ['se a ideia já tem desenho', conversa({ number: lista[0].discussao }), { numero: lista[0].discussao, registros: [{ slug: lista[0].slug }] }, 'já tem um desenho'],
  ])('não gasta %s', async (_, c, extra, motivo) => {
    const { mundo, feito } = montar(c, extra);
    expect(await rascunhar(mundo)).toBe(true);
    expect(feito).toMatchObject({ pedidos: [], corpos: [] });
    expect(feito.respostas).toEqual([expect.stringContaining(motivo)]);
  });
  it('ignora uma conversa sem a etiqueta', async () => {
    const { mundo, feito } = montar(conversa({}, []));
    await rascunhar(mundo);
    expect(feito).toMatchObject({ pedidos: [], respostas: [] });
  });
  it.each([[null], [{ formas: [] }], [{ formas: [{ tipo: 'traco', d: 'M1 1"/><script>' }] }], [{ formas: [{ tipo: 'traco', d: 'M0 0L900 10' }] }]])('não guarda uma resposta ruim: %j', async (r) => {
    const { mundo, feito } = montar(conversa(), { desenhar: async () => r });
    await rascunhar(mundo);
    expect(feito.corpos).toEqual([]);
    expect(feito.respostas).toHaveLength(1);
  });
  it('não conta na conversa por que a IA falhou, e acusa a falha', async () => {
    const { mundo, feito } = montar(conversa(), { desenhar: async () => { throw new SemIA('segredo\n::error::x'); } });
    expect(await rascunhar(mundo)).toBe(false);
    expect(feito.respostas[0]).not.toContain('segredo');
    expect(feito.ditos.join()).not.toContain('\n');
  });
  it('respeita o que mudou enquanto a IA desenhava', async () => {
    let vez = 0;
    const editada = conversa({ body: `${escreverConversa({ ...dados, pt: { nome: 'Gato', texto: 'mia alto' } })}` });
    const { mundo, feito } = montar(conversa(), { ler: async () => [vez++ ? editada : conversa()] });
    await rascunhar(mundo);
    expect(feito.corpos[0]).toContain('mia alto');
    vez = 0;
    const comDesenho = montar(conversa(), { ler: async () => [vez++ ? conversa({ body: pessoa }) : conversa()] });
    await rascunhar(comDesenho.mundo);
    expect(comDesenho.feito.corpos).toEqual([]);
  });
});

it('conta só os pedidos de desenho que vieram antes, com as repetições', () => {
  const e = (id: number, display_title = 'draw #1', run_attempt = 1) => ({ id, display_title, run_attempt });
  expect(contarAntes([e(1), e(2, 'draw #2', 3), e(3, 'approved #2'), e(5), e(9)], 5, 1)).toBe(4);
  expect(contarAntes([], 5, 2)).toBe(1);
});
it('sorteia entre as cores menos usadas', () => {
  const [a, b, ...resto] = paletas.map((p) => p.combinacao);
  expect(sortearCores(paletas, [...resto, a], () => 0.99).combinacao).toBe(b);
  expect(new Set([0, 0.5, 0.999].map((n) => sortearCores(paletas, [], () => n).combinacao)).size).toBe(3);
});

describe('chamada à API', () => {
  const servidor = setupServer();
  beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }));
  afterEach(() => servidor.resetHandlers());
  afterAll(() => servidor.close());
  const pedido = montarPedido({ nome: 'Gato', texto: 'mia' }, paletas[0], lista);
  const chamar = () => pelaAnthropic(new Anthropic({ apiKey: 'teste', maxRetries: 0 }))(pedido);
  const responder = (extra: object, status = 200) => servidor.use(http.post('https://api.anthropic.com/v1/messages', () => HttpResponse.json({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'text', text: JSON.stringify({ cena: 'x', formas }) }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, ...extra }, { status })));

  it('manda o esquema, os exemplos e um teto, e devolve as formas', async () => {
    let corpo: any;
    servidor.events.on('request:start', async ({ request }) => { corpo = await request.clone().json(); });
    responder({});
    expect(await chamar()).toEqual({ cena: 'x', formas });
    expect(corpo).toMatchObject({ max_tokens: 8000, output_config: { format: { type: 'json_schema', schema: ESQUEMA } } });
    expect(corpo.system.match(/"formas"/g)).toHaveLength(6);
  });
  it.each<[string, object, number]>([
    ['recusa', { stop_reason: 'refusal' }, 200], ['corte no teto', { stop_reason: 'max_tokens' }, 200], ['falta de crédito', { type: 'error', error: { type: 'invalid_request_error', message: 'credit balance is too low' } }, 400], ['JSON estragado', { content: [{ type: 'text', text: '{' }] }, 200],
  ])('vira SemIA: %s', async (_, extra, status) => { responder(extra, status); await expect(chamar()).rejects.toBeInstanceOf(SemIA); });
});
