import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { montarPaleta, type EscolhaWada } from '../../src/lib/cores';
import { legivel } from './combinacoes';
import { corDe, montarSvg, type Forma } from '../../src/lib/formas';
import type { ItemDaLista } from '../../src/lib/lista';
import { escreverIdeias, type Registro } from './registros';

export interface Pedido { slug: string; tamanho: number; formas: Forma[]; wada: EscolhaWada; texto: string; textoEn: string }

export function salvar(p: Pedido, raiz: string) {
  const ler = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');
  const { slug } = p;
  const item = (JSON.parse(ler('lista/ideias.json')) as ItemDaLista[]).find((i) => i.slug === slug);
  if (!item) throw new Error('Essa ideia não está em lista/ideias.json.');
  if (![1, 2, 3].includes(p.tamanho)) throw new Error('Tamanho desconhecido.');
  if (!Array.isArray(p.formas) || !p.formas.length) throw new Error('Falta o desenho.');
  const [texto, textoEn] = [p.texto, p.textoEn].map((t) => String(t).replace(/\s+/g, ' ').trim());
  if (!texto || !textoEn) throw new Error('Faltam os textos em português e inglês.');

  const ideias: Registro[] = JSON.parse(ler('src/data/apresentacao.json'));
  const antiga = ideias.find((i) => i.slug === slug);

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
  // Só guarda o texto quando ele é diferente do da lista.
  const resumo = { ...(texto !== item.pt.texto && { pt: texto }), ...(textoEn !== item.en.texto && { en: textoEn }) };
  const nova: Registro = {
    status: 'aberta', ...antiga, slug, tamanho: p.tamanho, resumo: Object.keys(resumo).length ? resumo : undefined, wada,
  };
  const svg = montarSvg(p.formas);
  writeFileSync(join(raiz, `src/doodles/${slug}.svg`), svg);
  writeFileSync(join(raiz, 'src/data/apresentacao.json'), escreverIdeias(antiga ? ideias.map((i) => (i === antiga ? nova : i)) : [...ideias, nova]));
  return { slug };
}
