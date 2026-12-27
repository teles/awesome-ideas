import dados from '../../lista/ideias.json';

export interface Autor { nome: string; link?: string }
export interface TextoDaLista { nome: string; texto: string }
/** Uma ideia da lista, da mais nova para a mais antiga. `discussao` é o número da conversa no GitHub e o número da ideia em todo lugar. */
export interface ItemDaLista { slug: string; discussao?: number; tipo?: string; assuntos?: string[]; pt: TextoDaLista; en: TextoDaLista; autor?: Autor }

export const lista = dados as ItemDaLista[];
