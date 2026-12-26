import type { Idioma, Ideia, Status, Tipo } from './ideias';
import type { Voto } from './votos';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const rotas = {
  dia: (l: Idioma) => (l === 'pt' ? `${base}/` : `${base}/en/`),
  todas: (l: Idioma) => (l === 'pt' ? `${base}/ideias/` : `${base}/en/ideas/`),
  mandar: (l: Idioma) => (l === 'pt' ? `${base}/mandar/` : `${base}/en/submit/`),
  ideia: (l: Idioma, i: Ideia) => `${rotas.todas(l)}${i.textos[l].slug}/`,
};

const pt = {
  site: '501 ideias gratuitas', dia: 'Ideia do dia', todas: 'Todas as ideias',
  sobre: 'Uma ideia de aplicativo por dia, de graça. Pode pegar.', pular: 'Pular para o conteúdo',
  numero: 'Ideia nº', ver: 'Ver ideia', anterior: 'Anterior', aleatoria: 'Aleatória', proxima: 'Próxima',
  tipo: 'Tipo', status: 'Mostrar', tudo: 'Tudo', vazio: 'Nenhuma ideia com esses filtros.', limpar: 'Limpar filtros',
  compartilhar: 'Compartilhar', copiado: 'Link copiado', existe: 'Isso já existe? Avise',
  pedido: 'Um pedido:', pedidoTexto: 'se você é uma big tech, deixe esta para alguém menor. Não é uma regra, a ideia continua livre.',
  projeto: 'Conhecer o projeto', saiu: 'Essa ideia saiu do papel.', parecidas: 'Ideias parecidas',
  votos: { usaria: 'Eu usaria', faria: 'Eu faria' } as Record<Voto, string>, voto: 'voto', nvotos: 'votos',
  encerrada: 'Votação encerrada.', erroVoto: 'Não deu para registrar o voto. Tente de novo.',
  ordem: 'Ordem', ordens: { numero: 'Número', votos: 'Mais votadas' },
  comentarios: 'Comentários', contaGithub: 'Para comentar, entre com sua conta do GitHub.',
  comentariosEncerrados: 'Comentários encerrados.', verAntigos: 'Ver os antigos no GitHub',
  favoritar: 'Favoritar', favoritas: 'Favoritas', semFavoritas: 'Nenhuma favorita ainda', verTodas: 'Ver todas as ideias',
  comoFavoritar: 'Toque no coração de uma ideia para guardar aqui. Fica salvo só neste navegador.',
  por: 'por', ideiaDe: 'Ideia de', tema: 'Tema escuro', menuMandar: 'Mandar ideia',
  origem: 'Tudo começou como uma lista simples no GitHub, e ela continua lá.', lista: 'Ver a lista completa', enderecoLista: 'https://github.com/teles/awesome-ideas', feito: 'Um projeto de', licencas: 'Textos em CC0 e desenhos em CC BY 4.0.', verLicencas: 'Ver licenças',
  mandar: {
    titulo: 'Mandar uma ideia', texto: 'Pode ser simples, estranha ou inútil. Se entrar no site, ganha um desenho.',
    nome: 'Nome da ideia', faz: 'O que ela faz', ajuda: 'Uma ou duas frases, até 200 caracteres.', aparece: 'O que ela faz aparece aqui.',
    autor: 'Seu nome, para o crédito (opcional)', link: 'Seu link (opcional)', desenho: 'O desenho entra aqui',
    cores: 'Cores do card (opcional)', tantoFaz: 'Tanto faz',
    imagina: 'Como você imagina o desenho? (opcional)', exemplo: 'Um galo gritando para o sol',
    rascunho: 'Se tiver um rascunho, dá para anexar a imagem no GitHub.',
    aceite: 'O texto é meu e eu o libero em', aceiteFim: ': qualquer pessoa pode usar, até para vender, sem pedir nem dar crédito.', cc0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br', enviar: 'Continuar no GitHub',
    nota: 'O envio é público e usa sua conta do GitHub. Toda ideia passa por revisão antes de entrar.',
  },
  paginas: 'Páginas', pagina: 'Página', faixa: '{de} a {ate} de {total} ideias',
  cores: 'Cores', wada: 'Combinação nº', livro: 'do dicionário de cores de Sanzo Wada',
  tipos: { app: 'App', site: 'Site', bookmarklet: 'Bookmarklet', extensao: 'Extensão', jogo: 'Jogo', bot: 'Bot', dispositivo: 'Dispositivo' } as Record<Tipo, string>,
  estados: { aberta: 'Aberta', existe: 'Já existe', arquivada: 'Arquivada' } as Record<Status, string>,
  filtros: { aberta: 'Abertas', existe: 'Já existem', arquivada: 'Arquivadas' } as Record<Status, string>,
};
const en: typeof pt = {
  site: '501 free ideas', dia: 'Idea of the day', todas: 'All ideas',
  sobre: 'One app idea a day, for free. Go ahead and take it.', pular: 'Skip to content',
  numero: 'Idea no.', ver: 'See idea', anterior: 'Previous', aleatoria: 'Random', proxima: 'Next',
  tipo: 'Type', status: 'Show', tudo: 'All', vazio: 'No ideas match these filters.', limpar: 'Clear filters',
  compartilhar: 'Share', copiado: 'Link copied', existe: 'Does this already exist? Let us know',
  pedido: 'A request:', pedidoTexto: 'if you are big tech, leave this one to someone smaller. It is not a rule, the idea is still free.',
  projeto: 'Visit the project', saiu: 'This idea became real.', parecidas: 'Similar ideas',
  votos: { usaria: 'I would use it', faria: 'I would build it' }, voto: 'vote', nvotos: 'votes',
  encerrada: 'Voting is closed.', erroVoto: 'Your vote was not saved. Try again.',
  ordem: 'Order', ordens: { numero: 'Number', votos: 'Most voted' },
  comentarios: 'Comments', contaGithub: 'Sign in with your GitHub account to comment.',
  comentariosEncerrados: 'Comments are closed.', verAntigos: 'See past ones on GitHub',
  favoritar: 'Favorite', favoritas: 'Favorites', semFavoritas: 'No favorites yet', verTodas: 'See all ideas',
  comoFavoritar: 'Tap the heart on an idea to keep it here. It is saved in this browser only.',
  por: 'by', ideiaDe: 'Idea by', tema: 'Dark theme', menuMandar: 'Send an idea',
  origem: 'It all started as a simple list on GitHub, and it is still there.', lista: 'See the full list', enderecoLista: 'https://github.com/teles/awesome-ideas/blob/main/README-en.md', feito: 'A project by', licencas: 'Texts under CC0, drawings under CC BY 4.0.', verLicencas: 'See licenses',
  mandar: {
    titulo: 'Send an idea', texto: 'It can be simple, odd or useless. If it makes it to the site, it gets a drawing.',
    nome: 'Idea name', faz: 'What it does', ajuda: 'One or two sentences, up to 200 characters.', aparece: 'What it does shows up here.',
    autor: 'Your name, for credit (optional)', link: 'Your link (optional)', desenho: 'The drawing goes here',
    cores: 'Card colors (optional)', tantoFaz: 'You choose',
    imagina: 'How do you picture the drawing? (optional)', exemplo: 'A rooster yelling at the sun',
    rascunho: 'If you have a sketch, you can attach the image on GitHub.',
    aceite: 'I wrote this text and release it under', aceiteFim: ': anyone can use it, even to sell, without asking or giving credit.', cc0: 'https://creativecommons.org/publicdomain/zero/1.0/', enviar: 'Continue on GitHub',
    nota: 'Submissions are public and use your GitHub account. Every idea is reviewed before it goes live.',
  },
  paginas: 'Pages', pagina: 'Page', faixa: '{de} to {ate} of {total} ideas',
  cores: 'Colors', wada: 'Combination no.', livro: "from Sanzo Wada's color dictionary",
  tipos: { app: 'App', site: 'Website', bookmarklet: 'Bookmarklet', extensao: 'Extension', jogo: 'Game', bot: 'Bot', dispositivo: 'Device' },
  estados: { aberta: 'Open', existe: 'Already exists', arquivada: 'Archived' },
  filtros: { aberta: 'Open', existe: 'Already exist', arquivada: 'Archived' },
};
export const textos = { pt, en };

export function dataPorExtenso(l: Idioma, dia: number) {
  return new Intl.DateTimeFormat(l === 'pt' ? 'pt-BR' : 'en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dia);
}
