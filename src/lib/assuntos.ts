/** Os assuntos que uma ideia pode ter. A chave vai no endereço e nos dados abertos, e não muda; os nomes podem mudar.
 *  Para criar um: acrescente a linha aqui e a opção em .github/DISCUSSION_TEMPLATE/ideas.yml, na main, e marque as ideias que já combinam. */
export const ASSUNTOS: Record<string, [pt: string, en: string]> = {
  blogs: ['Blogs e sites', 'Blogs & websites'],
  causes: ['Causas sociais', 'Social causes'],
  fashion: ['Moda e beleza', 'Fashion & beauty'],
  food: ['Comida', 'Food'],
  games: ['Jogos', 'Games'],
  github: ['GitHub', 'GitHub'],
  health: ['Saúde e bem-estar', 'Health & wellness'],
  'home-and-family': ['Casa e família', 'Home & family'],
  images: ['Imagens e design', 'Images & design'],
  jobs: ['Emprego', 'Jobs'],
  languages: ['Idiomas e palavras', 'Languages & words'],
  learning: ['Estudo', 'Learning'],
  maps: ['Mapas e lugares', 'Maps & places'],
  movies: ['Filmes e séries', 'Movies & TV'],
  music: ['Música', 'Music'],
  news: ['Notícias e fatos', 'News & facts'],
  pets: ['Bichos', 'Animals'],
  pokemon: ['Pokémon', 'Pokémon'],
  politics: ['Política', 'Politics'],
  pomodoro: ['Pomodoro', 'Pomodoro'],
  productivity: ['Tempo e produtividade', 'Time & productivity'],
  programming: ['Programação', 'Programming'],
  reading: ['Livros e leitura', 'Books & reading'],
  relationships: ['Pessoas e encontros', 'People & dating'],
  'sao-paulo': ['São Paulo', 'São Paulo'],
  shopping: ['Compras e dinheiro', 'Shopping & money'],
  'smart-home': ['Casa inteligente', 'Smart home'],
  'social-media': ['Redes sociais', 'Social media'],
};
export const MAXIMO_DE_ASSUNTOS = 3;

export const nomeDoAssunto = (chave: string, idioma: 'pt' | 'en') => ASSUNTOS[chave][idioma === 'pt' ? 0 : 1];
/** Em ordem alfabética no idioma da página. */
export const emOrdem = (chaves: string[], idioma: 'pt' | 'en') => [...chaves].sort((a, b) => nomeDoAssunto(a, idioma).localeCompare(nomeDoAssunto(b, idioma), idioma));

/** Como fica na conversa do GitHub: "Comida / Food, GitHub". */
export const escreverAssuntos = (chaves: string[]) => chaves.map((k) => [...new Set(ASSUNTOS[k])].join(' / ')).join(', ');

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Aceita o nome em qualquer um dos idiomas ou a chave. O que não existe volta à parte, para o robô avisar. */
export function lerAssuntos(texto = ''): { assuntos: string[]; desconhecidos: string[] } {
  const [assuntos, desconhecidos] = [new Set<string>(), new Set<string>()];
  for (const parte of texto.slice(0, 1000).split(/[,;\n]/).map((p) => p.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean)) {
    const nomes = parte.split('/').map(simples);
    const chave = Object.keys(ASSUNTOS).find((k) => [k, ...ASSUNTOS[k]].some((n) => nomes.includes(simples(n))));
    if (chave) assuntos.add(chave); else desconhecidos.add(parte);
  }
  return { assuntos: [...assuntos].slice(0, MAXIMO_DE_ASSUNTOS), desconhecidos: [...desconhecidos] };
}
