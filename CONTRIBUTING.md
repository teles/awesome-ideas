# Site do Awesome Ideas

O repositório tem duas branches que não se misturam:

- `main`: a lista de ideias, em `README.md` e `README-en.md`.
- `site`: este código. Abra os PRs do site para ela.

O site mostra as ideias da lista que também estão em `src/data/ideias.json`. Para trabalhar nele, deixe a `main` aberta na pasta `lista/`:

```sh
git clone -b site https://github.com/teles/awesome-ideas.git
cd awesome-ideas
git worktree add lista main
npm install
npm run dev
```

## Colocar uma ideia no site

1. Confira se ela está no fim do `README.md` e do `README-en.md` da `main`, na mesma posição e no formato `1. Nome - Descrição`.
2. Acrescente um registro em `src/data/ideias.json`. O `nome` precisa ser igual ao do README, e o `numero` nunca muda depois de publicado. O `slug` é o endereço da ideia, em inglês, e vale para os dois idiomas.
   O `tamanho` é o tempo até a primeira versão: `1` um fim de semana, `2` algumas semanas, `3` projeto grande, que precisa de muita gente usando, de um aparelho ou de dados difíceis.
3. Escolha a combinação de Sanzo Wada em `wada`: número da combinação e nomes das cores de `fundo`, `traco`, `detalhe` e `detalhe2` (as duas últimas são opcionais).
4. Desenhe `src/doodles/<slug>.svg` em um `viewBox` de 200 x 160. Tudo é traço; use `class="d"` para manchas na cor de detalhe e `class="p"` para pontos preenchidos. Use `stroke-width` só para fugir da espessura normal, que é 5.5. Acrescente `c1`, `c2` ou `c3` para trocar a cor da forma por `traco`, `detalhe` ou `detalhe2`.
5. Rode `npm test`. Os testes barram cores sem contraste e dados incompletos.

`resumo` é opcional e substitui, no site, a descrição do README.

A autoria fica em `src/data/autores.json`, pelo nome da ideia no README: `{ "nome": "...", "link": "https://..." }`. O que não está lá é creditado ao Teles.

### Com a ferramenta de desenho

No `npm run dev`, abra <http://localhost:4391/draw/>. Ela faz os passos 2 a 4: desenha, escolhe as cores entre as combinações com contraste e grava `src/doodles/<slug>.svg` e `src/data/ideias.json`. Os doodles que já existem também podem ser editados; para voltar atrás, use o Git.

- Segure `Shift` e deslize no touchpad para desenhar sem clicar.
- `1` a `4` trocam a ferramenta, e `Q`, `W` e `E` trocam a cor. A terceira cor só existe nas combinações de quatro cores.
- `Cmd+Z` desfaz e `Cmd+Shift+Z` refaz.
- O rascunho de cada ideia fica no navegador até ser salvo.

O código está em `ferramentas/desenhar/` e não entra no site publicado.

## Login, joinha, comentários e ideias enviadas

Tudo fica nas Discussions do repositório, em nome de quem fez. O site só guarda no navegador os favoritos, o tema e um cookie de login.

- **Joinha:** é a reação 👍 na conversa da ideia, uma por conta.
- **Cache:** quem não entrou recebe uma cópia de até um minuto, guardada na Cloudflare. A contagem de curtidas também vale por um minuto no navegador. No `npm run dev:github` não há a cópia da Cloudflare.
- **Comentários:** ficam na mesma conversa, na categoria "Published ideas". Quem quer responder a um comentário específico usa o link para o GitHub. O que for escondido por lá some do site.
- **Mandar ideia:** cria uma conversa na categoria "Suggestions".

A ligação entre a ideia e a conversa é o começo do título, `Ideia nº 59: …`. Não mude esse trecho nem o `numero` da ideia.

A API fica em `api/` e roda como Pages Function no mesmo endereço do site, em `/api`. Ela faz o login pelo GitHub App, guarda o acesso em um cookie cifrado que a página não consegue ler e repassa as ações ao GitHub. Não há banco de dados. O login dura 8 horas; depois, um clique entra de novo. Quem não entrou vê votos e comentários com até um minuto de atraso.

No `npm run dev`, o GitHub é simulado com o [MSW](https://mswjs.io): dá para entrar como `ana-teste` ou `bia-teste`, e nada sai da sua máquina. Os dados somem quando o servidor reinicia. Acrescente `?simulate=error` ou `?simulate=slow` ao endereço para ver essas situações. Os testes usam o mesmo simulador, em `ferramentas/github/simulado.ts`.

### Aprovar uma ideia enviada

1. Acrescente a ideia ao fim das duas listas e siga os passos acima, com o crédito em `autores.json`, se houver.
2. Se a pessoa escolheu cores, copie a combinação de `src/data/paletas.json` para `wada`. A descrição do desenho é uma pista para o doodle, que continua sendo feito no nosso traço.
3. Informe em `discussao` o número da conversa. Ela passa a ser a conversa da ideia no site, com os votos e comentários que já tiver.

## Publicação

O site fica na Cloudflare Pages, em <https://awesome-ideas.pages.dev>. O workflow `site.yml`, na `main`, junta as duas branches, testa, cria as conversas que faltam e publica. Ele roda quando a lista muda, quando a `site` recebe um push e todo dia à 0h05 de São Paulo, para trocar a ideia do dia. O GitHub desliga agendamentos de repositórios públicos após 60 dias sem atividade; nesse caso, reative o workflow na aba Actions.

### Preparar pela primeira vez

1. **Discussions:** ative nas configurações do repositório e crie as categorias "Published ideas" (formato Announcement) e "Suggestions" (formato Open-ended discussion).
2. **GitHub App:** crie em <https://github.com/settings/apps/new>.
   - GitHub App name: `Awesome Ideas Site`. O nome `Awesome Ideas` já está em uso no GitHub.
   - Callback URL: `https://awesome-ideas.pages.dev/api/callback`. Para testar com o GitHub de verdade, acrescente `http://localhost:4391/api/callback`.
   - Desmarque Webhook > Active.
   - Repository permissions: só Discussions, com Read and write.
   - Where can this GitHub App be installed: Any account. Se ficar só na sua conta, o GitHub não deixa mais ninguém entrar no site.
   - Depois de criar, gere um client secret e uma private key, e instale o app só neste repositório.
3. **Cloudflare:** crie o projeto com `npx wrangler pages project create awesome-ideas --production-branch main`. Ponha o Client ID em `wrangler.jsonc` e, em Settings > Variables and Secrets do projeto, cadastre como segredos `GITHUB_CLIENT_SECRET`, `GITHUB_PRIVATE_KEY` (o conteúdo do arquivo `.pem`) e `SESSAO_CHAVE` (um texto longo e aleatório, como o de `openssl rand -base64 32`).
4. **GitHub Actions:** nos segredos do repositório, cadastre `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN`, com a permissão Cloudflare Pages > Edit.

Para usar o GitHub de verdade na sua máquina, ponha `GITHUB_CLIENT_ID` e os três segredos em um arquivo `.dev.vars` e rode `npm run dev:github`. O arquivo é ignorado pelo Git. Atenção: nesse modo, votos e comentários são públicos de verdade.

### Endereços e idiomas

Todos os endereços são em inglês. A versão principal fica na raiz (`/ideas/meow/`) e a brasileira em `/pt-br/` (`/pt-br/ideas/meow/`). Cada página é a canônica do próprio idioma, e as duas se apontam com `hreflang`. Não aponte a canônica do português para o inglês: o Google trataria a página brasileira como cópia e tenderia a tirá-la da busca.

### Trocar de domínio

Atualize `site` em `astro.config.mjs`, a Callback URL do GitHub App e `SITE` em `ferramentas/github/criar-conversas.ts`. Quem estiver logado precisa entrar de novo.

## Status

- `aberta`: entra no rodízio da ideia do dia.
- `existe`: informe o link em `projeto`.
- `arquivada`: informe `motivo` em português e inglês e deixe `wada` de fora.

## Licenças

O código é [MIT](LICENSE), os desenhos são [CC BY 4.0](src/doodles/LICENSE) e os textos das ideias são CC0. As exceções estão em `LICENCAS.md`, na `main`. Ao abrir um PR, você libera sua contribuição nessas mesmas licenças.

## Créditos

Cores do pacote [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT), a partir do livro de Sanzo Wada.
