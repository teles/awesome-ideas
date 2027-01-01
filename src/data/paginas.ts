/** Os textos de Sobre e Privacidade. Se o site passar a guardar ou enviar algo novo, mude a Privacidade (e a data) junto. */
import type { Idioma } from '../lib/ideias';
import { rotas } from '../lib/i18n';

export interface Pagina { titulo: string; abertura: string; data?: string; partes: { titulo: string; id?: string; texto: string[]; lista?: string[] }[] }
const repo = 'https://github.com/teles/awesome-ideas';
const link = (url: string, texto: string) => `<a href="${url}">${texto}</a>`;
const licencas = `${repo}/blob/main/LICENCAS.md`;
const autorizacoes = 'https://github.com/settings/apps/authorizations';

export const sobre: Record<Idioma, Pagina> = {
  pt: {
    titulo: 'Sobre', abertura: 'Uma ideia de aplicativo por dia, de graça. Pode pegar.',
    partes: [
      { titulo: 'De onde veio', texto: [`Oi, eu sou o ${link('https://github.com/teles', 'Teles')}. Em 2016, comecei a juntar ideias de aplicativos em ${link(repo, 'uma lista no GitHub')}. A lista cresceu e ganhou ideias de outras pessoas. Aqui, cada ideia tem uma página e, quase sempre, um desenho.`] },
      { titulo: 'Como funciona', texto: ['Pegue uma ideia e faça do seu jeito.', `${link(rotas.mandar('pt'), 'Mande a sua')} pelo formulário, com desenho se quiser.`, 'Leio todas antes de publicar.'] },
      { titulo: 'O que entra na lista', id: 'rules', texto: ['Aqui a ideia vem primeiro, e o projeto depois.'], lista: [
        '<strong>Mande algo que você gostaria que existisse.</strong> Se você já fez, aqui não é o lugar para divulgar. Se fizer depois, avise: a ideia ganha o selo “Saiu do papel” e o link do projeto.',
        '<strong>Veja se já existe.</strong> Se houver algo parecido, conte o que a sua tem de diferente.',
        '<strong>Mande uma ideia por vez.</strong> Uma ou duas frases bastam, sem propaganda nem links no texto.',
        '<strong>Respeite as pessoas.</strong> Nada ofensivo, ilegal ou feito para atingir alguém.',
        '<strong>Toda ideia passa por revisão.</strong> Posso ajustar o texto ou recusar. Se recusar, explico o motivo na conversa.',
      ] },
      { titulo: 'O que quer dizer CC0', id: 'cc0', texto: [`Que é de todos: você pode usar, mudar e vender, sem pedir e sem dar crédito. Vale para ${link(rotas.doodles('pt'), 'os desenhos')} e para quase todos os textos. As exceções estão na ${link(licencas, 'página de licenças')}.`] },
      { titulo: 'Créditos', texto: ['As cores vêm das combinações do artista japonês Sanzo Wada. Cada ideia mostra o nome de quem mandou.'] },
    ],
  },
  en: {
    titulo: 'About', abertura: 'One app idea a day, for free. Go ahead and take it.',
    partes: [
      { titulo: 'Where it came from', texto: [`Hi, I’m ${link('https://github.com/teles', 'Teles')}. In 2016, I started collecting app ideas in ${link(`${repo}/blob/main/README-en.md`, 'a list on GitHub')}. The list grew, with ideas from other people too. Here, each idea has its own page and, almost always, a drawing.`] },
      { titulo: 'How it works', texto: ['Take an idea and build it your way.', `${link(rotas.mandar('en'), 'Send yours')} through the form, with a drawing if you like.`, 'I read every one before it goes live.'] },
      { titulo: 'What gets on the list', id: 'rules', texto: ['Here the idea comes first, and the project later.'], lista: [
        '<strong>Send something you wish existed.</strong> If you already built it, this is not the place to promote it. If you build it later, let us know: the idea gets the “Built” badge and a link to your project.',
        '<strong>Check if it already exists.</strong> If there is something similar, say what makes yours different.',
        '<strong>Send one idea at a time.</strong> One or two sentences are enough, with no ads or links in the text.',
        '<strong>Respect people.</strong> Nothing offensive, illegal or meant to target someone.',
        '<strong>Every idea is reviewed.</strong> I may edit the text or decline it. If I decline, I explain why in the conversation.',
      ] },
      { titulo: 'What CC0 means', id: 'cc0', texto: [`It belongs to everyone: you can use it, change it and sell it, without asking or giving credit. That covers ${link(rotas.doodles('en'), 'the drawings')} and almost all of the texts. The exceptions are on the ${link(licencas, 'licenses page')}.`] },
      { titulo: 'Credits', texto: ['The colors come from combinations by the Japanese artist Sanzo Wada. Each idea shows the name of who sent it.'] },
    ],
  },
};

export const privacidade: Record<Idioma, Pagina> = {
  pt: {
    titulo: 'Privacidade', abertura: 'O site não tem anúncios, não segue você por outros sites e não tem banco de dados próprio.', data: 'Atualizada em 28 de dezembro de 2026',
    partes: [
      { titulo: 'Só para ler', texto: ['Você não precisa de conta, e o site não cria cookies. A Cloudflare, que hospeda o site, recebe os dados técnicos de qualquer acesso, como o seu IP. As fotos de quem comenta vêm do GitHub, que também recebe esses dados quando elas carregam.'] },
      { titulo: 'Contagem de visitas', texto: ['O site usa o Web Analytics da Cloudflare para saber quantas visitas recebe, quais páginas são mais lidas, de que site e de que país elas vêm, em que tipo de aparelho e se carregam rápido. Ele não usa cookies, e só mostra totais, não quem visitou.'] },
      { titulo: 'Quando você entra com o GitHub', texto: ['O site recebe seu nome de usuário, sua foto e uma autorização para agir por você só nas conversas deste projeto. Ele não recebe sua senha nem pede seu e-mail. Isso fica em um cookie cifrado, que vale por 8 horas ou até você sair.'] },
      { titulo: 'O que fica público', texto: ['Curtidas, comentários, ideias e desenhos ficam no GitHub, ligados à sua conta. As favoritas também, se você entrou: cada uma é um ❤️ na conversa da ideia. O nome e o link que você põe no crédito aparecem no site, na lista e nos dados abertos.'] },
      { titulo: 'O que fica no seu navegador', texto: ['Favoritas de quem não entrou, uma cópia das que estão na conta, tema claro ou escuro, rascunhos, cópias temporárias que deixam o site mais rápido e as páginas que você já abriu, para funcionarem sem internet. Limpar os dados do navegador apaga tudo isso.'] },
      { titulo: 'Inteligência artificial', texto: ['O título e o texto de uma ideia passam por um modelo de IA da Cloudflare, só para achar ideias parecidas. Se a ideia não tem desenho, eles também podem ir para a Anthropic, que faz um rascunho com IA. Seu nome de usuário não vai junto.'] },
      { titulo: 'Como apagar', texto: [`Você pode editar ou apagar seus comentários no GitHub e ${link(autorizacoes, 'tirar a autorização do site')} quando quiser. Para tirar do ar uma ideia, um desenho ou o seu nome, ${link(`${repo}/issues/new`, 'peça em uma issue')}. O que já foi copiado por outras pessoas com a licença CC0 continua livre.`] },
      { titulo: 'Dúvidas', texto: [`Quem cuida do site é o ${link('https://github.com/teles', 'Teles')}. ${link(`${repo}/issues/new`, 'Abra uma issue')} para perguntar. Ela é pública: se o assunto for pessoal, peça só um contato, sem contar os detalhes.`] },
    ],
  },
  en: {
    titulo: 'Privacy', abertura: 'This site has no ads, does not follow you across other sites and has no database of its own.', data: 'Updated on December 28, 2026',
    partes: [
      { titulo: 'Just reading', texto: ['You don’t need an account, and the site sets no cookies. Cloudflare, which hosts the site, receives the technical data of every visit, such as your IP address. Commenters’ photos come from GitHub, which also receives that data when they load.'] },
      { titulo: 'Counting visits', texto: ['The site uses Cloudflare Web Analytics to learn how many visits it gets, which pages are read most, which site and country they come from, on what kind of device, and whether pages load fast. It uses no cookies, and only shows totals, not who visited.'] },
      { titulo: 'When you sign in with GitHub', texto: ['The site receives your username, your photo and permission to act for you only in this project’s conversations. It never receives your password and doesn’t ask for your email. This stays in an encrypted cookie that lasts 8 hours or until you sign out.'] },
      { titulo: 'What is public', texto: ['Likes, comments, ideas and drawings live on GitHub, tied to your account. So do your favorites, if you signed in: each one is a ❤️ on the idea’s conversation. The name and link you enter for credit appear on the site, in the list and in the open data.'] },
      { titulo: 'What stays in your browser', texto: ['Favorites you saved without signing in, a copy of the ones in your account, light or dark theme, drafts, temporary copies that make the site faster and the pages you already opened, so they work offline. Clearing your browser data erases all of it.'] },
      { titulo: 'Artificial intelligence', texto: ['The title and text of an idea go through a Cloudflare AI model, only to find similar ideas. If an idea has no drawing, they may also go to Anthropic, which makes a draft with AI. Your username is not included.'] },
      { titulo: 'How to delete things', texto: [`You can edit or delete your comments on GitHub and ${link(autorizacoes, 'revoke the site’s access')} at any time. To take down an idea, a drawing or your name, ${link(`${repo}/issues/new`, 'ask in an issue')}. Anything other people already copied under CC0 stays free to use.`] },
      { titulo: 'Questions', texto: [`${link('https://github.com/teles', 'Teles')} runs this site. ${link(`${repo}/issues/new`, 'Open an issue')} to ask. Issues are public: if it’s personal, just ask for a way to get in touch, without the details.`] },
    ],
  },
};
