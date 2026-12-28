import { isDeepStrictEqual } from 'node:util';
import { conferirCorpo, escreverConversa, lerConversa, usaOTitulo } from '../../src/lib/conversa.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { Motivo } from '../../src/lib/motivo.ts';
import { adivinharTipo, criarSlug, reservado } from '../desenhar/lista.ts';

export interface ConversaAprovada {
  number: number; title: string; body: string; author: { login: string } | null;
  /** Quem mexeu no texto por último e quando. Vêm vazios se ninguém editou. */
  lastEditedAt?: string | null; editor?: { login: string } | null;
}
/** A conversa como estava quando a etiqueta foi posta: vem no aviso que o GitHub manda para a publicação. */
export interface Disparo { number: number; title: string; body: string }

/** Lê o texto, o tipo e o crédito. Lança um erro, com o motivo, se faltar algo. */
function ler(c: ConversaAprovada, dono: string) {
  const d = lerConversa(c.title, c.body);
  if (!d.pt && !d.en) throw new Motivo('não achei o texto da ideia embaixo de "### Português" nem de "### English"', 'the text of the idea was not found under "### Português" or "### English"');
  const [pt, en] = [(d.pt ?? d.en)!, (d.en ?? d.pt)!];
  for (const t of [pt, en]) if (t.nome.length > 80 || t.texto.length > 500) throw new Motivo('o nome passa de 80 caracteres ou o texto passa de 500', 'the name is longer than 80 characters or the text is longer than 500');
  const autor = d.autor ?? (c.author && c.author.login !== dono ? { nome: c.author.login, link: `https://github.com/${c.author.login}` } : undefined);
  return { aceite: d.aceite, desconhecidos: d.desconhecidos, item: { tipo: d.tipo ?? adivinharTipo(`${pt.nome} ${pt.texto}`), ...(d.assuntos?.length && { assuntos: d.assuntos }), pt, en, ...(autor && autor.link !== `https://github.com/${dono}` && { autor }) } };
}

/** O site reescreve a conversa quando precisa, por exemplo para trocar os assuntos. O que não sobrevive a isso é recusado aqui, e não depois, na publicação inteira. */
function conferirIdaEVolta(item: ItemDaLista, dono: string) {
  const relido = ler({ number: item.discussao ?? 0, title: item.pt.nome, body: escreverConversa(item), author: { login: dono } }, dono).item;
  if (!isDeepStrictEqual({ slug: item.slug, discussao: item.discussao, ...relido }, item))
    throw new Motivo('o nome, o texto ou o crédito têm símbolos que o site não consegue guardar, como colchetes no nome de quem teve a ideia ou dois links no crédito', 'the name, the text or the credit has symbols the site cannot store, such as brackets in the name of the person credited or two links in the credit');
  return item;
}

/** Transforma uma conversa aprovada em um item da lista. */
export function paraALista(c: ConversaAprovada, ideias: ItemDaLista[], dono: string): ItemDaLista {
  const { aceite, item } = ler(c, dono);
  if (!aceite) throw new Motivo('a licença CC0 não está marcada', 'the CC0 license is not checked');
  const base = criarSlug(item.en.nome) || `idea-${c.number}`;
  return conferirIdaEVolta({ slug: ideias.some((i) => i.slug === base) || reservado(base) ? `${base}-${c.number}` : base, discussao: c.number, ...item }, dono);
}

/** Relê a conversa de uma ideia que já está na lista. O endereço não muda, nem se o nome mudar, para os links continuarem valendo.
 *  A licença não é pedida de novo: as antigas que esperam o ok do autor estão em LICENCAS.md. */
export function atualizada(c: ConversaAprovada, antiga: ItemDaLista, dono: string): ItemDaLista {
  const { item, desconhecidos } = ler(c, dono);
  // Um assunto que mudou de nome sumiria da ideia sem ninguém perceber.
  if (desconhecidos.length) throw new Motivo(`este assunto não existe no site: ${desconhecidos.map((d) => `"${d.replaceAll('`', '').slice(0, 60)}"`).join(', ')}`, `this topic does not exist on the site: ${desconhecidos.map((d) => `"${d.replaceAll('`', '').slice(0, 60)}"`).join(', ')}`);
  return conferirIdaEVolta({ slug: antiga.slug, discussao: antiga.discussao, ...item }, dono);
}

const igual = (a: string, b: string) => a.replace(/\r/g, '').trim() === b.replace(/\r/g, '').trim();
/** O robô publica o que está escrito na hora em que roda, e não na hora em que a etiqueta foi posta. Aqui ele decide se as duas coisas são a mesma.
 *  - 'sim': é o texto que o dono viu.
 *  - 'mudou': mudou depois da etiqueta.
 *  - 'esperar': a publicação que esta etiqueta disparou ainda vai rodar, e é ela que sabe.
 *  - 'sem-prova': não há como saber. */
export function confiar(c: ConversaAprovada, dono: string, disparo: Disparo | null, deEtiqueta: boolean): 'sim' | 'mudou' | 'esperar' | 'sem-prova' {
  const doDono = (login?: string | null) => !!login && login.toLowerCase() === dono.toLowerCase();
  // Quem abre a conversa pode mudar o texto e o título. Se só o dono mexeu, o que está lá é o que ele quis.
  const corpoDoDono = c.lastEditedAt ? doDono(c.editor?.login) : true;
  if (corpoDoDono && (doDono(c.author?.login) || !usaOTitulo(c.body))) return 'sim';
  if (disparo?.number === c.number) return igual(disparo.title, c.title) && igual(disparo.body, c.body) ? 'sim' : 'mudou';
  return deEtiqueta ? 'esperar' : 'sem-prova';
}

/** Tudo o que o robô confere antes de ler uma conversa. Lança o motivo da recusa; devolve false se for o caso de esperar a próxima publicação. */
export function podeLer(c: ConversaAprovada, dono: string, disparo: Disparo | null, deEtiqueta: boolean): boolean {
  const escondido = conferirCorpo(c.body);
  if (escondido) throw new Motivo(`${escondido.message}. O site publica o texto como está escrito, então ele precisa aparecer inteiro aqui no GitHub`, `${escondido.en}. The site publishes the text as written, so all of it has to be visible here on GitHub`);
  const confianca = confiar(c, dono, disparo, deEtiqueta);
  if (confianca === 'mudou') throw new Motivo('o texto mudou depois da aprovação, e só entra no site o que foi aprovado', 'the text changed after it was approved, and only approved text goes on the site');
  if (confianca === 'sem-prova') throw new Motivo('o texto foi editado, e não deu para confirmar que a versão de agora é a que foi aprovada', 'the text was edited, and it was not possible to confirm that the current version is the approved one');
  return confianca === 'sim';
}
