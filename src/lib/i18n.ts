import { chaveDoAutor } from './autores';
import type { Ordem } from './busca';
import type { Idioma, Ideia, Status, Tamanho, Tipo } from './ideias';
import type { Autor } from './lista';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** O inglês é a versão principal. O português tem os mesmos endereços, dentro de /pt-br/. */
const inicio = (l: Idioma) => (l === 'en' ? `${base}/` : `${base}/pt-br/`);
export const rotas = {
  /** A conversa no GitHub é a mesma nas duas línguas. */
  conversa: (numero: number) => `https://github.com/teles/awesome-ideas/discussions/${numero}`,
  dia: inicio,
  todas: (l: Idioma) => `${inicio(l)}ideas/`,
  doAutor: (l: Idioma, a: Autor) => `${rotas.todas(l)}?${new URLSearchParams({ author: chaveDoAutor(a) })}`,
  doAssunto: (l: Idioma, assunto: string) => `${rotas.todas(l)}?tag=${assunto}`,
  mandar: (l: Idioma) => `${inicio(l)}submit/`,
  semInternet: (l: Idioma) => `${inicio(l)}offline/`,
  manifesto: (l: Idioma) => `${inicio(l)}manifest.webmanifest`,
  sobre: (l: Idioma) => `${inicio(l)}about/`,
  privacidade: (l: Idioma) => `${inicio(l)}privacy/`,
  ideia: (l: Idioma, i: Ideia) => `${rotas.todas(l)}${i.id}/`,
  imagem: (l: Idioma, i: Ideia) => `${rotas.todas(l)}${i.id}.png`,
  imagemDoSite: (l: Idioma) => `${inicio(l)}share.png`,
  minhas: (l: Idioma) => `${inicio(l)}my-ideas/`,
  pendentes: (l: Idioma) => `${inicio(l)}pending-drawings/`,
  feed: (l: Idioma) => `${inicio(l)}rss.xml`,
};

const pt = {
  site: 'Awesome Ideas', slogan: 'uma ideia de app por dia, de graça', dia: 'Ideia do dia', todas: 'Todas as ideias',
  sobre: 'Uma ideia de aplicativo por dia, de graça. Pode pegar.', pular: 'Pular para o conteúdo', menu: 'Menu principal', fechar: 'Fechar aviso', vizinhas: 'Outras ideias', contagem: { uma: '1 ideia', varias: '{n} ideias' },
  numero: 'Ideia #', ver: 'Ver ideia', anterior: 'Anterior', aleatoria: 'Aleatória', proxima: 'Próxima',
  tipo: 'Tipo', assunto: 'Assunto', assuntos: 'Assuntos', status: 'Mostrar', tudo: 'Tudo', filtrar: 'Filtros', limparTudo: 'Limpar', verN: { nenhuma: 'Nenhuma ideia', uma: 'Ver 1 ideia', varias: 'Ver {n} ideias' }, vazio: 'Nenhuma ideia com esses filtros.', limpar: 'Limpar filtros',
  compartilhar: 'Compartilhar', copiado: 'Link copiado.', naoCopiou: 'Não deu para copiar o link.', existe: 'Isso já existe? Avise',
  projeto: 'Conhecer o projeto', feitoPor: 'Feito por', jaFizeram: 'Alguém já fez algo assim.', verExistente: 'Ver o que existe', semTamanho: 'Ainda sem tamanho definido.', parecidas: 'Ideias parecidas',
  entrar: 'Entrar com GitHub', sair: 'Sair', conta: 'Conta, idioma e tema', curtir: 'Curtir', curtida: 'curtida', curtidas: 'curtidas', erroCurtir: 'Não deu para registrar. Tente de novo.', curtiu: 'Você curtiu {nome}.',
  entrou: 'Você entrou como {nome}.', voceSaiu: 'Você saiu da conta.', erroSair: 'Não deu para sair. Tente de novo.',
  naoAchou: { aba: 'Página não encontrada', titulo: 'Esta página ainda é só uma ideia', texto: 'Ela não existe ou mudou de lugar.', ver: 'Ver todas as ideias' },
  ordem: 'Ordenar', ordens: { recentes: 'Mais recentes', antigas: 'Mais antigas', curtidas: 'Mais curtidas', menores: 'Menor projeto primeiro', nome: 'De A a Z', acaso: 'Surpreenda-me' } as Record<Ordem, string>,
  busca: { rotulo: 'Buscar ideias', limpar: 'Limpar busca', achou: { uma: '1 ideia com “{q}”', varias: '{n} ideias com “{q}”' }, nada: 'Nenhuma ideia com “{q}”', nadaFiltros: 'Nenhuma ideia com “{q}” nesses filtros', mandar: 'Mandar essa ideia' },
  comentarios: 'Comentários',
  conversa: {
    seu: 'Seu comentário', enviar: 'Comentar', entrar: 'Entrar com GitHub e comentar', publico: 'Fica público, com seu nome e foto do GitHub.',
    carregando: 'Carregando comentários…', nenhum: 'Ninguém comentou ainda.', nenhumEncerrada: 'Ninguém comentou.', encerrada: 'Comentários encerrados.',
    falhou: 'Não deu para carregar os comentários.', denovo: 'Tentar de novo', enviado: 'Comentário publicado.', naoFoi: 'Seu comentário não foi publicado. Tente de novo.', demais: 'Muitos comentários seguidos. Espere um pouco e tente de novo.',
    noGithub: 'Ver ou responder no GitHub', acompanhar: 'Acompanhar no GitHub', acompanhando: 'Acompanhando', comoAcompanhar: 'Quer saber quando alguém comentar? Clique em Subscribe na página do GitHub.', acompanha: 'O GitHub avisa você a cada comentário. Para parar, abra a página e clique em Unsubscribe.', apagada: 'Conta apagada', jaExiste: 'Isso já existe: ',
    autor: 'Autor', fixado: 'Fixado', fixar: 'Fixar', soltar: 'Desafixar', responder: 'Responder', responderA: 'Responder a {nome}', pessoas: 'Pessoas da conversa', erroFixar: 'Não deu para mudar o comentário fixado. Tente de novo.',
  },
  comDesenho: 'Com desenho', semDesenho: 'Ainda sem desenho. As ideias mais curtidas ganham primeiro.',
  favoritar: 'Favoritar', favoritas: 'Favoritas', semFavoritas: 'Nenhuma favorita ainda', verTodas: 'Ver todas as ideias',
  comoFavoritar: 'Toque no coração de uma ideia para guardar aqui. Se você entrar com o GitHub, suas favoritas aparecem em qualquer aparelho, mas ficam públicas lá.', salvarFavoritas: {
    uma: 'Salvar sua favorita na sua conta do GitHub?', varias: 'Salvar suas {n} favoritas na sua conta do GitHub?', nota: 'Você vê em qualquer aparelho, e outras pessoas podem ver o ❤️ no GitHub.', salvar: 'Salvar', depois: 'Agora não',
    salvas: 'Suas favoritas estão na sua conta.', publica: 'Salva na sua conta. O ❤️ fica público no GitHub.', erro: 'Não deu para salvar a favorita. Tente de novo.',
  },
  por: 'por', ideiaDe: 'Ideia de', ideiasDe: 'Ideias de {nome}', ideiaEDesenhoDe: 'Ideia e desenho de', desenhoDe: 'Desenho de', usarClaro: 'Usar tema claro', usarEscuro: 'Usar tema escuro', menuMandar: 'Mandar ideia',
  estrela: 'Dar estrela no GitHub', estrelas: { uma: 'estrela', varias: 'estrelas' }, origem: 'Uma lista com {n} ideias no GitHub, e contando.', lista: 'Ver a lista completa', enderecoLista: 'https://github.com/teles/awesome-ideas', feito: 'Um projeto de', assinar: 'Assinar por RSS', semInternet: { titulo: 'Você está sem internet', texto: 'As páginas que você já abriu continuam funcionando. Esta ainda não foi guardada.', tentar: 'Tentar de novo' }, linkSobre: 'Sobre', linkPrivacidade: 'Privacidade', verCodigo: 'Ver o código no GitHub', dados: 'Usar os dados', licencas: 'Textos e desenhos em CC0.', verLicencas: 'Ver licenças',
  mandar: {
    titulo: 'Mandar uma ideia', texto: 'Pode ser simples, estranha ou inútil. Se quiser, desenhe também.', regra: 'Só não vale divulgar algo que você já fez.', verRegras: 'Veja o que entra na lista', meta: 'Já são {n} ideias. Ajude a chegar a {meta}!',
    nome: 'Nome da ideia', faz: 'O que ela faz', ajuda: 'Uma ou duas frases, até 200 caracteres.', aparece: 'O que ela faz aparece aqui.',
    outro: 'Mandar também em inglês (opcional)', outroNome: 'Nome em inglês', outroFaz: 'O que ela faz, em inglês', outroAjuda: 'Sem isso, o texto em português aparece nos dois idiomas.',
    autor: 'Seu nome, para o crédito (opcional)', link: 'Seu perfil ou site pessoal (opcional)', desenho: 'O desenho entra aqui',
    assuntos: { titulo: 'Assuntos (opcional)', ajuda: 'Ajuda a achar ideias parecidas. Escolha até {max}.', contagem: '{n} de {max}' },
    cores: 'Cores do card (opcional)', tantoFaz: 'Tanto faz',
    imagina: 'Como você imagina o desenho? (opcional)', exemplo: 'Um galo gritando para o sol',
    rascunho: 'Uma frase já ajuda.',
    prancheta: {
      titulo: 'Desenho (opcional)', abrir: 'Desenhar agora', semDesenho: 'Sem desenho, a ideia entra do mesmo jeito.', nome: 'Desenho', cancelar: 'Cancelar', pronto: 'Pronto',
      ferramentas: 'Ferramenta', traco: 'Traço', mancha: 'Mancha', ponto: 'Ponto', borracha: 'Borracha', mover: 'Mover', pecas: 'Peças prontas', duplicar: 'Duplicar', espelhar: 'Espelhar', frente: 'Pôr na frente', atras: 'Pôr atrás', apagar: 'Apagar', cores: 'Cor', cor: 'Cor', desfazer: 'Desfazer', refazer: 'Refazer', tamanho: 'Tamanho', limpar: 'Limpar',
      mudar: 'Mudar desenho', tirar: 'Tirar desenho', aceite: 'Eu fiz este desenho e o libero em', credito: 'Seu nome aparece no crédito do desenho.', cheio: 'O desenho chegou ao limite. Apague algo para continuar.',
    },
    aceite: 'O texto é meu e eu o libero em', aceiteFim: ': qualquer pessoa pode usar, até para vender, sem pedir nem dar crédito.', cc0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br', enviar: 'Enviar ideia', entrar: 'Entrar com GitHub e enviar', enviando: 'Enviando…', falhou: 'Sua ideia não foi enviada. O texto continua aqui, tente de novo.',
    parecida: 'Já temos uma parecida', parecidasTitulo: 'Já temos ideias parecidas', parecidaAjuda: 'Se a sua tiver algo diferente, mande mesmo assim. Se for a mesma, uma curtida ajuda mais.', mesmoAssim: 'Mandar mesmo assim', novaAba: '(abre em outra aba)',
    demais: 'Você já mandou muitas ideias hoje. Guarde esta e tente amanhã.',
    obrigado: 'Ideia recebida!', depois: 'Ela está em análise. Você acompanha tudo em Minhas ideias.', acompanhar: 'Ver minhas ideias', outra: 'Mandar outra',
    nota: 'O envio é público e usa sua conta do GitHub. Toda ideia passa por revisão antes de entrar.',
  },
  pendentes: {
    titulo: 'Desenhos em análise', carregando: 'Carregando os desenhos…', falhou: 'Não deu para carregar os desenhos.', entre: 'Entre para ver os desenhos que você mandou.', nenhum: 'Nenhum desenho em análise.',
    comoAprovar: 'Para publicar, ponha a etiqueta approved-drawing na conversa. A ideia precisa da approved.', espera: 'Todo desenho é visto antes de entrar no site.',
    analise: 'A ideia também está em análise.', ideiaNoAr: 'A ideia já está no ar.', esperaIdeia: 'Desenho aprovado. Falta aprovar a ideia.', publicando: 'Aprovado. Entra no site em alguns minutos.', conversa: 'Abrir a conversa',
  },
  minhas: {
    titulo: 'Minhas ideias', entre: 'Entre para ver as ideias que você mandou.', carregando: 'Carregando suas ideias…', falhou: 'Não deu para carregar suas ideias.', nenhuma: 'Você ainda não mandou nenhuma', mandar: 'Mandar ideia',
    estados: { pending: 'Em análise', approved: 'Aprovada', declined: 'Não entrou' }, noAr: 'No ar', conversa: 'Ver ou editar no GitHub', maisNoAr: 'Você tem {n} ideias no ar. Aqui estão as {k} mais recentes.',
    explica: { pending: 'Enviada em {data}. Toda ideia é lida antes de entrar no site.', approved: 'Entra no site em alguns minutos.', declined: 'Enviada em {data}.' }, recado: 'Recado:',
  },
  paginas: 'Páginas', pagina: 'Página', faixa: '{de} a {ate} de {total} ideias',
  cores: 'Cores', wada: 'Combinação nº', livro: 'do dicionário de cores de Sanzo Wada',
  tipos: { app: 'App', site: 'Site', bookmarklet: 'Bookmarklet', extensao: 'Extensão', jogo: 'Jogo', bot: 'Bot', dispositivo: 'Dispositivo', ferramenta: 'Ferramenta' } as Record<Tipo, string>,
  tamanho: 'Tamanho',
  tamanhos: { 1: 'Fim de semana', 2: 'Algumas semanas', 3: 'Projeto grande' } as Record<Tamanho, string>,
  explicaTamanho: { 1: 'Dá para ter a primeira versão em dois dias', 2: 'Tem mais telas, regras ou conteúdo', 3: 'Pede muita gente, aparelho ou dados raros' } as Record<Tamanho, string>,
  estados: { aberta: 'Aberta', feita: 'Saiu do papel', existe: 'Já existe', arquivada: 'Arquivada' } as Record<Status, string>,
  filtros: { aberta: 'Abertas', feita: 'Saíram do papel', existe: 'Já existem', arquivada: 'Arquivadas' } as Record<Status, string>,
};
const en: typeof pt = {
  site: 'Awesome Ideas', slogan: 'one free app idea a day', dia: 'Idea of the day', todas: 'All ideas',
  sobre: 'One app idea a day, for free. Go ahead and take it.', pular: 'Skip to content', menu: 'Main menu', fechar: 'Dismiss', vizinhas: 'Other ideas', contagem: { uma: '1 idea', varias: '{n} ideas' },
  numero: 'Idea #', ver: 'See idea', anterior: 'Previous', aleatoria: 'Random', proxima: 'Next',
  tipo: 'Type', assunto: 'Topic', assuntos: 'Topics', status: 'Show', tudo: 'All', filtrar: 'Filters', limparTudo: 'Clear', verN: { nenhuma: 'No ideas', uma: 'See 1 idea', varias: 'See {n} ideas' }, vazio: 'No ideas match these filters.', limpar: 'Clear filters',
  compartilhar: 'Share', copiado: 'Link copied.', naoCopiou: 'Could not copy the link.', existe: 'Does this already exist? Let us know',
  projeto: 'Visit the project', feitoPor: 'Built by', jaFizeram: 'Someone has already made something like this.', verExistente: 'See what exists', semTamanho: 'No size set yet.', parecidas: 'Similar ideas',
  entrar: 'Sign in with GitHub', sair: 'Sign out', conta: 'Account, language and theme', curtir: 'Like', curtida: 'like', curtidas: 'likes', erroCurtir: 'That was not saved. Try again.', curtiu: 'You liked {nome}.',
  entrou: 'You are signed in as {nome}.', voceSaiu: 'You signed out.', erroSair: 'Could not sign out. Try again.',
  naoAchou: { aba: 'Page not found', titulo: 'This page is still just an idea', texto: 'It does not exist, or it moved.', ver: 'See all ideas' },
  ordem: 'Sort', ordens: { recentes: 'Newest', antigas: 'Oldest', curtidas: 'Most liked', menores: 'Smallest project first', nome: 'A to Z', acaso: 'Surprise me' },
  busca: { rotulo: 'Search ideas', limpar: 'Clear search', achou: { uma: '1 idea with “{q}”', varias: '{n} ideas with “{q}”' }, nada: 'No ideas with “{q}”', nadaFiltros: 'No ideas with “{q}” in these filters', mandar: 'Send this idea' },
  comentarios: 'Comments',
  conversa: {
    seu: 'Your comment', enviar: 'Comment', entrar: 'Sign in with GitHub and comment', publico: 'It is public, with your GitHub name and photo.',
    carregando: 'Loading comments…', nenhum: 'No comments yet.', nenhumEncerrada: 'No comments.', encerrada: 'Comments are closed.',
    falhou: 'Could not load the comments.', denovo: 'Try again', enviado: 'Comment posted.', naoFoi: 'Your comment was not posted. Try again.', demais: 'Too many comments in a row. Wait a bit and try again.',
    noGithub: 'See or reply on GitHub', acompanhar: 'Follow on GitHub', acompanhando: 'Following', comoAcompanhar: 'Want to know when someone comments? Click Subscribe on the GitHub page.', acompanha: 'GitHub lets you know about each comment. To stop, open the page and click Unsubscribe.', apagada: 'Deleted account', jaExiste: 'This already exists: ',
    autor: 'Author', fixado: 'Pinned', fixar: 'Pin', soltar: 'Unpin', responder: 'Reply', responderA: 'Reply to {nome}', pessoas: 'People in this conversation', erroFixar: 'Could not change the pinned comment. Try again.',
  },
  comDesenho: 'With drawing', semDesenho: 'No drawing yet. The most liked ideas get one first.',
  favoritar: 'Favorite', favoritas: 'Favorites', semFavoritas: 'No favorites yet', verTodas: 'See all ideas',
  comoFavoritar: 'Tap the heart on an idea to keep it here. If you sign in with GitHub, your favorites show up on any device, but they are public there.', salvarFavoritas: {
    uma: 'Save your favorite to your GitHub account?', varias: 'Save your {n} favorites to your GitHub account?', nota: 'You’ll see them on any device, and other people can see the ❤️ on GitHub.', salvar: 'Save', depois: 'Not now',
    salvas: 'Your favorites are in your account.', publica: 'Saved to your account. The ❤️ is public on GitHub.', erro: 'Could not save the favorite. Try again.',
  },
  por: 'by', ideiaDe: 'Idea by', ideiasDe: 'Ideas by {nome}', ideiaEDesenhoDe: 'Idea and drawing by', desenhoDe: 'Drawing by', usarClaro: 'Use light theme', usarEscuro: 'Use dark theme', menuMandar: 'Send an idea',
  estrela: 'Star on GitHub', estrelas: { uma: 'star', varias: 'stars' }, origem: 'A list of {n} ideas on GitHub, and counting.', lista: 'See the full list', enderecoLista: 'https://github.com/teles/awesome-ideas/blob/main/README-en.md', feito: 'A project by', assinar: 'Subscribe via RSS', semInternet: { titulo: 'You are offline', texto: 'Pages you already opened still work. This one hasn’t been saved yet.', tentar: 'Try again' }, linkSobre: 'About', linkPrivacidade: 'Privacy', verCodigo: 'See the code on GitHub', dados: 'Use the data', licencas: 'Texts and drawings under CC0.', verLicencas: 'See licenses',
  mandar: {
    titulo: 'Send an idea', texto: 'It can be simple, odd or useless. Draw it too, if you like.', regra: 'Just don’t promote something you already built.', verRegras: 'See what gets on the list', meta: '{n} ideas so far. Help us reach {meta}!',
    nome: 'Idea name', faz: 'What it does', ajuda: 'One or two sentences, up to 200 characters.', aparece: 'What it does shows up here.',
    outro: 'Also send it in Portuguese (optional)', outroNome: 'Name in Portuguese', outroFaz: 'What it does, in Portuguese', outroAjuda: 'Without it, the English text is used in both languages.',
    autor: 'Your name, for credit (optional)', link: 'Your profile or personal site (optional)', desenho: 'The drawing goes here',
    assuntos: { titulo: 'Topics (optional)', ajuda: 'Helps people find similar ideas. Pick up to {max}.', contagem: '{n} of {max}' },
    cores: 'Card colors (optional)', tantoFaz: 'No preference',
    imagina: 'How do you picture the drawing? (optional)', exemplo: 'A rooster yelling at the sun',
    rascunho: 'One sentence is enough.',
    prancheta: {
      titulo: 'Drawing (optional)', abrir: 'Draw it now', semDesenho: 'Without a drawing, your idea gets in just the same.', nome: 'Drawing', cancelar: 'Cancel', pronto: 'Done',
      ferramentas: 'Tool', traco: 'Line', mancha: 'Blob', ponto: 'Dot', borracha: 'Eraser', mover: 'Move', pecas: 'Ready-made shapes', duplicar: 'Duplicate', espelhar: 'Flip', frente: 'Bring to front', atras: 'Send to back', apagar: 'Delete', cores: 'Color', cor: 'Color', desfazer: 'Undo', refazer: 'Redo', tamanho: 'Size', limpar: 'Clear',
      mudar: 'Change drawing', tirar: 'Remove drawing', aceite: 'I made this drawing and release it under', credito: 'Your name appears in the drawing credit.', cheio: 'The drawing is full. Erase something to keep going.',
    },
    aceite: 'I wrote this text and release it under', aceiteFim: ': anyone can use it, even to sell, without asking or giving credit.', cc0: 'https://creativecommons.org/publicdomain/zero/1.0/', enviar: 'Send idea', entrar: 'Sign in with GitHub and send', enviando: 'Sending…', falhou: 'Your idea was not sent. The text is still here, try again.',
    parecida: 'We already have a similar one', parecidasTitulo: 'We already have similar ones', parecidaAjuda: 'If yours is different, send it anyway. If it is the same, a like helps more.', mesmoAssim: 'Send it anyway', novaAba: '(opens in a new tab)',
    demais: 'You have sent a lot of ideas today. Keep this one and try again tomorrow.',
    obrigado: 'Idea received!', depois: 'It is in review. You can follow it in My ideas.', acompanhar: 'See my ideas', outra: 'Send another',
    nota: 'Submissions are public and use your GitHub account. Every idea is reviewed before it goes live.',
  },
  pendentes: {
    titulo: 'Drawings in review', carregando: 'Loading the drawings…', falhou: 'Could not load the drawings.', entre: 'Sign in to see the drawings you sent.', nenhum: 'No drawings in review.',
    comoAprovar: 'To publish, add the approved-drawing label to the conversation. The idea needs the approved label.', espera: 'Every drawing is checked before it goes live.',
    analise: 'The idea is in review too.', ideiaNoAr: 'The idea is already live.', esperaIdeia: 'Drawing approved. The idea still needs approval.', publicando: 'Approved. It goes live in a few minutes.', conversa: 'Open the conversation',
  },
  minhas: {
    titulo: 'My ideas', entre: 'Sign in to see the ideas you sent.', carregando: 'Loading your ideas…', falhou: 'Could not load your ideas.', nenhuma: 'You have not sent any yet', mandar: 'Send an idea',
    estados: { pending: 'In review', approved: 'Approved', declined: 'Not added' }, noAr: 'Live', conversa: 'See or edit on GitHub', maisNoAr: 'You have {n} ideas live. Here are the latest {k}.',
    explica: { pending: 'Sent on {data}. Every idea is read before it goes live.', approved: 'It goes live in a few minutes.', declined: 'Sent on {data}.' }, recado: 'Note:',
  },
  paginas: 'Pages', pagina: 'Page', faixa: '{de} to {ate} of {total} ideas',
  cores: 'Colors', wada: 'Combination no.', livro: "from Sanzo Wada's color dictionary",
  tipos: { app: 'App', site: 'Website', bookmarklet: 'Bookmarklet', extensao: 'Extension', jogo: 'Game', bot: 'Bot', dispositivo: 'Device', ferramenta: 'Tool' },
  tamanho: 'Size',
  tamanhos: { 1: 'Weekend', 2: 'A few weeks', 3: 'Big project' },
  explicaTamanho: { 1: 'A first version takes about two days', 2: 'More screens, rules or content', 3: 'Needs a crowd, a device or rare data' },
  estados: { aberta: 'Open', feita: 'Built', existe: 'Already exists', arquivada: 'Archived' },
  filtros: { aberta: 'Open', feita: 'Built', existe: 'Already exist', arquivada: 'Archived' },
};
export const textos = { pt, en };

export function dataPorExtenso(l: Idioma, dia: number) {
  return new Intl.DateTimeFormat(l === 'pt' ? 'pt-BR' : 'en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dia);
}
