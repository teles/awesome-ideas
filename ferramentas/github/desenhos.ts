import { lerConversa } from '../../src/lib/conversa.ts';
import type { EscolhaWada } from '../../src/lib/cores.ts';
import { lerDesenho } from '../../src/lib/desenho.ts';
import { corDe, montarSvg } from '../../src/lib/formas.ts';
import { Motivo } from '../../src/lib/motivo.ts';
import type { Registro } from '../desenhar/registros.ts';
import type { ConversaAprovada } from './aprovacao.ts';

/** Transforma o desenho aprovado de uma conversa no arquivo SVG e no registro do site. Lança um erro, com o motivo, se algo não servir. */
export function paraOSite(c: ConversaAprovada, slug: string, dono: string, paletas: EscolhaWada[]): { registro: Registro; svg: string } {
  const { feito, autor } = lerConversa(c.title, c.body);
  if (!feito) throw new Motivo('não achei o desenho nesta conversa', 'the drawing was not found in this discussion');
  const { combinacao, formas } = lerDesenho(feito, paletas.map((p) => p.combinacao));
  const { detalhe2, ...wada } = paletas.find((p) => p.combinacao === combinacao)!;
  const login = c.author?.login;
  const desenhista = feito.ia || login === dono ? undefined : autor ?? (login ? { nome: login, link: `https://github.com/${login}` } : undefined);
  return { registro: { slug, status: 'aberta', ...(desenhista && { desenhista }), ...(feito.ia && { comIA: true }), wada: { ...wada, ...(formas.some((f) => corDe(f) === 3) && { detalhe2 }) } }, svg: montarSvg(formas) };
}
