import { lerConversa } from '../../src/lib/conversa.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { adivinharTipo, criarSlug } from '../desenhar/lista.ts';

export interface ConversaAprovada { number: number; title: string; body: string; author: { login: string } | null }

/** Transforma uma conversa aprovada em um item da lista. Lança um erro, com o motivo, se faltar algo. */
export function paraALista(c: ConversaAprovada, ideias: ItemDaLista[], dono: string): ItemDaLista {
  const d = lerConversa(c.title, c.body);
  if (!d.pt && !d.en) throw new Error('não achei o texto da ideia embaixo de "### Português" nem de "### English"');
  if (!d.aceite) throw new Error('a licença CC0 não está marcada');
  const [pt, en] = [(d.pt ?? d.en)!, (d.en ?? d.pt)!];
  for (const t of [pt, en]) if (t.nome.length > 80 || t.texto.length > 500) throw new Error('o nome passa de 80 caracteres ou o texto passa de 500');
  const base = criarSlug(en.nome) || `idea-${c.number}`;
  const slug = ideias.some((i) => i.slug === base) ? `${base}-${c.number}` : base;
  const autor = d.autor ?? (c.author && c.author.login !== dono ? { nome: c.author.login, link: `https://github.com/${c.author.login}` } : undefined);
  return { slug, discussao: c.number, tipo: d.tipo ?? adivinharTipo(`${pt.nome} ${pt.texto}`), pt, en, ...(autor && autor.link !== `https://github.com/${dono}` && { autor }) };
}
