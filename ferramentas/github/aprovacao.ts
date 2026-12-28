import { lerConversa } from '../../src/lib/conversa.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { adivinharTipo, criarSlug, reservado } from '../desenhar/lista.ts';

export interface ConversaAprovada { number: number; title: string; body: string; author: { login: string } | null }

/** Lê o texto, o tipo e o crédito. Lança um erro, com o motivo, se faltar algo. */
function ler(c: ConversaAprovada, dono: string) {
  const d = lerConversa(c.title, c.body);
  if (!d.pt && !d.en) throw new Error('não achei o texto da ideia embaixo de "### Português" nem de "### English"');
  const [pt, en] = [(d.pt ?? d.en)!, (d.en ?? d.pt)!];
  for (const t of [pt, en]) if (t.nome.length > 80 || t.texto.length > 500) throw new Error('o nome passa de 80 caracteres ou o texto passa de 500');
  const autor = d.autor ?? (c.author && c.author.login !== dono ? { nome: c.author.login, link: `https://github.com/${c.author.login}` } : undefined);
  return { aceite: d.aceite, item: { tipo: d.tipo ?? adivinharTipo(`${pt.nome} ${pt.texto}`), ...(d.assuntos?.length && { assuntos: d.assuntos }), pt, en, ...(autor && autor.link !== `https://github.com/${dono}` && { autor }) } };
}

/** Transforma uma conversa aprovada em um item da lista. */
export function paraALista(c: ConversaAprovada, ideias: ItemDaLista[], dono: string): ItemDaLista {
  const { aceite, item } = ler(c, dono);
  if (!aceite) throw new Error('a licença CC0 não está marcada');
  const base = criarSlug(item.en.nome) || `idea-${c.number}`;
  return { slug: ideias.some((i) => i.slug === base) || reservado(base) ? `${base}-${c.number}` : base, discussao: c.number, ...item };
}

/** Relê a conversa de uma ideia que já está na lista. O endereço não muda, nem se o nome mudar, para os links continuarem valendo.
 *  A licença não é pedida de novo: as antigas que esperam o ok do autor estão em LICENCAS.md. */
export const atualizada = (c: ConversaAprovada, antiga: ItemDaLista, dono: string): ItemDaLista => ({ slug: antiga.slug, discussao: antiga.discussao, ...ler(c, dono).item });
