import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { montarPaleta, type EscolhaWada } from '../../src/lib/cores';
import { legivel } from './combinacoes';
import { corDe, montarSvg, type Forma } from './formas';
import { criarSlug, lerLista } from './lista';

export interface Pedido { numero: number; tipo: string; tamanho: number; formas: Forma[]; wada: EscolhaWada; texto: string; textoEn: string }
type Registro = Record<string, any>;

const TIPOS = ['app', 'site', 'bookmarklet', 'extensao', 'jogo', 'bot', 'dispositivo'];
const ORDEM = ['slug', 'numero', 'nome', 'tipo', 'tamanho', 'status', 'projeto', 'discussao', 'resumo', 'motivo', 'wada', 'en'];

const valor = (v: unknown): string =>
  v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${valor(x)}`).join(', ')} }` : JSON.stringify(v);

/** Mantém o formato compacto do arquivo, para o diff mostrar só a ideia que mudou. */
export function escreverIdeias(ideias: Registro[]): string {
  const blocos = ideias.map((ideia) => {
    const campos = Object.keys(ideia).filter((k) => ideia[k] !== undefined).sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b))
      .map((k) => `${JSON.stringify(k)}: ${valor(ideia[k])}`);
    return `  { ${campos.slice(0, 6).join(', ')},\n    ${campos.slice(6).join(',\n    ')} }`;
  });
  return `[\n${blocos.join(',\n')}\n]\n`;
}

export function salvar(p: Pedido, raiz: string) {
  const ler = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');
  const item = lerLista(ler('lista/README.md')).find((i) => i.numero === p.numero);
  const itemEn = lerLista(ler('lista/README-en.md')).find((i) => i.numero === p.numero);
  if (!item || !itemEn) throw new Error('Essa ideia precisa de um nome nas duas listas.');
  if (!TIPOS.includes(p.tipo)) throw new Error('Tipo desconhecido.');
  if (![1, 2, 3].includes(p.tamanho)) throw new Error('Tamanho desconhecido.');
  if (!Array.isArray(p.formas) || !p.formas.length) throw new Error('Falta o desenho.');
  const [texto, textoEn] = [p.texto, p.textoEn].map((t) => String(t).replace(/\s+/g, ' ').trim());
  if (!texto || !textoEn) throw new Error('Faltam os textos em português e inglês.');

  const ideias: Registro[] = JSON.parse(ler('src/data/ideias.json'));
  const antiga = ideias.find((i) => i.numero === p.numero);
  const slug = antiga?.slug ?? criarSlug(item.nome);
  const slugEn = antiga?.en.slug ?? criarSlug(itemEn.nome);
  if (ideias.some((i) => i !== antiga && (i.slug === slug || i.en.slug === slugEn))) throw new Error(`Já existe uma ideia com o endereço "${slug}".`);

  const arquivada = antiga?.status === 'arquivada';
  let wada: EscolhaWada | undefined;
  if (!arquivada) {
    const usadas = p.formas.map(corDe);
    const { combinacao, fundo, traco, detalhe } = p.wada;
    const detalhe2 = usadas.includes(3) ? p.wada.detalhe2 : undefined;
    if ((usadas.includes(2) && !detalhe) || (usadas.includes(3) && !detalhe2)) throw new Error('O desenho usa mais cores do que esta combinação tem.');
    const paleta = montarPaleta({ combinacao, fundo, traco, detalhe, detalhe2 });
    if (!legivel(paleta.fundo.hex, paleta.traco.hex)) throw new Error('Essas cores não têm contraste suficiente.');
    wada = { combinacao, fundo, traco, ...(detalhe && { detalhe }), ...(detalhe2 && { detalhe2 }) };
  }
  const nova: Registro = {
    status: 'aberta', ...antiga, slug, numero: p.numero, nome: item.nome, tipo: p.tipo, tamanho: p.tamanho,
    resumo: texto === item.descricao ? undefined : texto, wada, en: { slug: slugEn, nome: itemEn.nome, descricao: textoEn },
  };
  const svg = montarSvg(p.formas);
  writeFileSync(join(raiz, `src/doodles/${slug}.svg`), svg);
  writeFileSync(join(raiz, 'src/data/ideias.json'), escreverIdeias(antiga ? ideias.map((i) => (i === antiga ? nova : i)) : [...ideias, nova]));
  return { slug };
}
