# Site do Awesome Ideas

O trabalho acontece em duas branches que não se misturam:

- `main`: a lista de ideias, em `ideias.json`, e os READMEs montados a partir dela.
- `site`: este código. Abra os PRs do site para ela.

As outras branches são antigas e ficam como estão. Não apague a `redirecionamento`: é ela que o GitHub Pages publica no endereço antigo (`teles.dev.br/awesome-ideas`), para levar quem chega lá ao site novo. A `gh-pages` guarda o site de 2020.

O site mostra todas as ideias da lista. As que têm desenho também estão em `src/data/apresentacao.json`, com as cores, o resumo do card e a situação; as outras aparecem em um card só com texto. Para trabalhar nele, deixe a `main` aberta na pasta `lista/`:

```sh
git clone -b site https://github.com/teles/awesome-ideas.git
cd awesome-ideas
git worktree add lista main
npm install
npm run dev
```

Precisa do Node 22 (a versão exata está em `engines`, no `package.json`). Antes de abrir um PR, rode `npm test`, `npm run check` e `npm run build`: o CI roda os três.

## Como uma ideia entra na lista

1. Alguém manda a ideia pela página "Mandar ideia" do site ou abre uma conversa na categoria "Ideas" das Discussions.
2. O Teles põe a etiqueta `approved` na conversa. Só quem administra o repositório consegue etiquetar.
3. O workflow `site.yml` copia a ideia para a lista, refaz os READMEs e publica o site. O número da conversa é o número da ideia em todo lugar.
4. Com o site publicado, o robô comenta na conversa que a ideia está no ar, e o GitHub avisa quem a mandou.

Não há outro caminho, nem para as ideias do Teles. Se faltar o texto ou a licença, o robô tira a etiqueta e explica o motivo na conversa, nas duas línguas. Uma conversa com problema não segura as outras. Quem não preencheu o crédito é creditado pelo nome no GitHub, e o idioma que faltar repete o outro.

### O que o robô recusa

O robô publica o que está escrito na conversa, então ele só aceita o que quem aprova consegue ver no GitHub (`conferirCorpo`, em `src/lib/conversa.ts`, e `ferramentas/github/aprovacao.ts`):

- **Texto escondido:** comentários (`<!-- -->`), marcação HTML, como `<details>` ou `<qualquer coisa>`, referências de link, caracteres invisíveis e seções repetidas.
- **Texto que mudou depois da etiqueta:** a publicação recebe do GitHub a conversa como estava quando a etiqueta foi posta e compara com a de agora. Se quem mandou editou nesse meio-tempo, a etiqueta sai e o robô pede uma nova conferência.
- **Texto que não dá para confirmar:** quando a publicação não rodou na hora da etiqueta (várias aprovações seguidas, por exemplo) e a última edição não foi do Teles, o robô espera a publicação daquela etiqueta. Se ela não vier até a da madrugada, a etiqueta sai. Basta conferir o texto e pôr a etiqueta de novo.
- **Crédito que o site não consegue guardar:** colchetes no nome de quem tem link, ou dois links.

Nada disso vale para as conversas abertas e editadas só pelo Teles.

### Corrigir uma ideia que já está na lista

**O original é a conversa.** `ideias.json` é a cópia da última versão aprovada, e só o robô escreve nele.

1. Edite o nome, o texto, o tipo ou o crédito na conversa. O nome que vale é o que está em negrito, em cada idioma.
2. Ponha a etiqueta `update`. O robô relê a conversa, publica, tira a etiqueta e avisa ali mesmo.

Sem a etiqueta, editar a conversa não muda nada, para ninguém alterar o site sem revisão. O endereço da página não muda, nem quando o nome muda. O card usa um resumo próprio, em `src/data/apresentacao.json`; o robô mostra o resumo no aviso, para você ver se ele ainda serve.

Se alguém mudar `ideias.json` à mão, a publicação para e explica o que fazer (`ferramentas/lista/trava.ts`). Para o que não tem etiqueta, como tirar uma ideia, ponha `[manual]` na mensagem do commit. Tirar a etiqueta `approved` não tira a ideia da lista.

Para tirar uma ideia que tem desenho, a ordem importa: primeiro apague o registro dela em `src/data/apresentacao.json` e o arquivo em `src/doodles/`, na `site`; só depois tire a linha de `ideias.json`, na `main`. Ao contrário, o site não constrói, porque sobra um desenho sem ideia. Prefira arquivar: a página e os links continuam valendo.

Para recusar, comente o motivo e feche a conversa. Quem mandou acompanha tudo em `/my-ideas/`: **Em análise** (aberta, sem etiqueta), **Aprovada** (com a etiqueta, nos minutos até a publicação), **No ar** (na lista) ou **Não entrou** (fechada), com o último comentário do Teles ou do robô como recado.

### Quando fechar uma conversa

Aberta quer dizer que a ideia está disponível ou em análise. Feche nos outros casos, com o motivo:

- **Resolved:** a ideia já virou projeto (`feita` ou `existe`). Comente o link antes de fechar.
- **Duplicate:** foi arquivada ou recusada por repetir outra.
- **Outdated:** foi arquivada ou recusada por outro motivo.

Fechar não muda o que já está no site, e a etiqueta `update` continua funcionando. Uma ideia que ainda não entrou fica de fora enquanto a conversa estiver fechada, mesmo com `approved`.

### Ideia repetida

Quem está mandando uma ideia vê as parecidas antes de enviar e pode mandar mesmo assim. Na conversa nova, o workflow `parecidas.yml` comenta as mesmas sugestões para quem revisa. As duas coisas comparam o significado dos textos com a IA da Cloudflare (`src/lib/semelhanca.ts`, onde fica o corte). Os vetores da lista vão para `public/similar.bin` a cada publicação. Sem a IA, o envio funciona do mesmo jeito, só que sem o aviso.

### Autor e comentário fixado

Nos comentários do site, quem teve a ideia recebe o selo **Autor**: é quem abriu a conversa ou, nas abertas pelo Teles, quem está no crédito da lista. Só essa pessoa pode fixar um comentário. O GitHub não fixa comentários em Discussions, então o site guarda a escolha como uma reação 🚀 dessa pessoa no comentário; vale a mais recente. No GitHub, a ordem não muda.

A lista fica em `lista/ideias.json`, na `main`, da mais nova para a mais antiga. A publicação refaz os READMEs a partir dela. Rode `git -C lista pull` para ter a versão mais recente.

### Acompanhar uma ideia

O botão Acompanhar abre a conversa no GitHub, onde a pessoa clica em Subscribe. O GitHub não deixa um app fazer essa inscrição, então o site só mostra se ela está ligada. Os avisos são os do próprio GitHub.

## Sobre e Privacidade

Os textos ficam em `src/data/paginas.ts`, nas duas línguas. Se o site passar a guardar, enviar ou publicar algum dado novo, atualize a Privacidade e a data dela na mesma mudança.

## Aplicativo e modo sem internet

O manifesto e os ícones saem de `src/lib/pwa.ts`, e todos os ícones vêm de `public/favicon.svg`. O `public/sw.js` guarda as páginas já abertas e só as usa quando a rede falha. Ele não roda no `npm run dev`; para testar, use `npm run pages`. Se um dia ele der problema, não apague o arquivo: publique um `sw.js` que só chame `self.registration.unregister()`, senão quem já visitou continua com o antigo.

## Desenhos feitos no formulário

Quem manda uma ideia pode desenhar ali mesmo. O desenho vai na conversa como uma lista de formas, nunca como SVG, com um aceite de CC0 só dele. A API confere essa lista no envio e o robô confere de novo na aprovação (`src/lib/desenho.ts`).

1. Veja os desenhos enviados em `/pending-drawings/`. O Teles vê todos; as outras pessoas veem só os seus.
2. Ponha a etiqueta `approved-drawing` na conversa. A ideia também precisa da `approved`; com só ela, a ideia entra sem o desenho.
3. O robô grava `src/doodles/<slug>.svg` e o registro em `src/data/apresentacao.json`, direto na branch `site`. Faça `git pull origin site` antes de mexer nela.

### Pedir um rascunho à IA

Ponha a etiqueta `draw` na conversa de uma ideia sem desenho. O robô (`ferramentas/github/rascunhar.ts`) manda o nome e o texto da ideia para a API do Claude, sorteia as cores entre as combinações menos usadas e guarda o rascunho na conversa. Ele aparece em `/pending-drawings/` e segue os passos 1 a 3. Para trocar o rascunho, ponha `draw` de novo.

- Só o dono do repositório dispara: o workflow ignora a etiqueta posta por outra pessoa.
- São no máximo 5 pedidos em 24 horas, contando os que falham, e uma resposta tem tamanho máximo.
- O robô não desenha se a ideia já tem desenho no site ou se alguém mandou um.
- Na página da ideia aparece "Desenho feito com IA", sem o nome de quem mandou a ideia.

Ele usa o segredo `ANTHROPIC_API_KEY` do repositório. Crie a chave em um espaço só do projeto, com crédito pré-pago, sem recarga automática e com limite mensal. Sem crédito ou sem chave, o robô tira a etiqueta e avisa na conversa.

Uma ideia que já tem desenho nunca é trocada por esse caminho. As combinações do formulário ficam em `src/data/paletas.json`, todas com quatro cores. Antes de tirar uma de lá, veja se nenhum desenho em análise a usa.

## Dar um desenho a uma ideia

1. Confira se ela está em `lista/ideias.json`.
2. Acrescente um registro em `src/data/apresentacao.json` com o mesmo `slug`.
   O `tamanho` é o tempo até a primeira versão: `1` um fim de semana, `2` algumas semanas, `3` projeto grande, que precisa de muita gente usando, de um aparelho ou de dados difíceis.
3. Escolha a combinação de Sanzo Wada em `wada`: número da combinação e nomes das cores de `fundo`, `traco`, `detalhe` e `detalhe2` (as duas últimas são opcionais).
4. Desenhe `src/doodles/<slug>.svg` em um `viewBox` de 200 x 160. Tudo é traço; use `class="d"` para manchas na cor de detalhe e `class="p"` para pontos preenchidos. Use `stroke-width` só para fugir da espessura normal, que é 5.5. Acrescente `c1`, `c2` ou `c3` para trocar a cor da forma por `traco`, `detalhe` ou `detalhe2`.
5. Rode `npm test`. Os testes barram cores sem contraste e dados incompletos.

`resumo` é opcional, em `pt` e `en`, e substitui no site o texto da lista.

### Com a ferramenta de desenho

No `npm run dev`, abra <http://localhost:4391/draw/>. Ela faz os passos 2 a 4: desenha, escolhe as cores entre as combinações com contraste e grava `src/doodles/<slug>.svg` e `src/data/apresentacao.json`. Os doodles que já existem também podem ser editados; para voltar atrás, use o Git.

As peças prontas (`src/lib/pecas.ts`, as mesmas do formulário do site) são um começo, não o desenho inteiro: clique ou arraste para o quadro e depois mova, aumente e gire com Selecionar. O traço mantém a espessura. No arquivo elas viram traços comuns.

- Segure `Shift` e deslize no touchpad para desenhar sem clicar.
- `1` a `4` trocam a ferramenta, e `Q`, `W` e `E` trocam a cor. A terceira cor só existe nas combinações de quatro cores.
- `Cmd+Z` desfaz e `Cmd+Shift+Z` refaz.
- O rascunho de cada ideia fica no navegador até ser salvo.

O código está em `ferramentas/desenhar/` e não entra no site publicado.

## Login, joinha, comentários e ideias enviadas

Tudo fica nas Discussions do repositório, em nome de quem fez. A curtida é um 👍 na conversa e a favorita é um ❤️. Sem login, as favoritas ficam só no navegador, e o site pergunta antes de levá-las para a conta.

- **Joinha:** é a reação 👍 na conversa da ideia, uma por conta.
- **Cache:** quem não entrou recebe uma cópia guardada na Cloudflare: de até um minuto para as curtidas e de até dez para os comentários. Um comentário novo apaga a cópia da ideia dele. Se o GitHub falhar, vale a última resposta boa, por até um dia. Todas as visitas sem login dividem uma só cota do GitHub, e é isso que a cópia protege. A contagem de curtidas também vale por um minuto no navegador. No `npm run dev:github` não há a cópia da Cloudflare.
- **Comentários:** ficam na mesma conversa. Quem quer responder a um comentário específico usa o link para o GitHub. O que for escondido por lá some do site.
- **Mandar ideia:** cria uma conversa na categoria "Ideas", no mesmo formato de todas as outras (`src/lib/conversa.ts`).

Todas as conversas ficam na categoria "Ideas", aberta a qualquer pessoa. Em `lista/ideias.json`, `discussao` diz qual é a conversa de cada ideia, e o site lê dela só as curtidas e os comentários.

A API fica em `api/` e roda como Pages Function no mesmo endereço do site, em `/api`. Ela faz o login pelo GitHub App, guarda o acesso em um cookie cifrado que a página não consegue ler e repassa as ações ao GitHub. Não há banco de dados. O login dura 8 horas; depois, um clique entra de novo. Quem não entrou vê os votos com até um minuto de atraso e os comentários com até dez.

Os campos, os valores e os erros da API são em inglês, com os mesmos nomes dos dados abertos (`name`, `description`, `type`, `pt-BR`). O formato está em `src/lib/participar.ts`. Ela serve só a este site e pode mudar sem aviso: para usar as ideias em outro lugar, prefira os [dados abertos](#dados-abertos).

No `npm run dev`, o GitHub é simulado com o [MSW](https://mswjs.io): dá para entrar como `ana-teste` ou `bia-teste`, e nada sai da sua máquina. Os dados somem quando o servidor reinicia. Acrescente `?simulate=error` ou `?simulate=slow` ao endereço para ver essas situações. Os testes usam o mesmo simulador, em `ferramentas/github/simulado.ts`.

## Publicação

O site fica na Cloudflare Pages, em <https://awesome-ideas.dev>. O endereço antigo, `awesome-ideas.pages.dev`, leva para lá por um redirecionamento da conta da Cloudflare; no código, o endereço fica só em `src/lib/endereco.ts`. O workflow `site.yml`, na `main`, junta as duas branches, monta os READMEs, põe na lista as ideias aprovadas, testa e publica. Ele roda quando uma ideia é aprovada, quando a lista muda, quando a `site` recebe um push e todo dia à 0h05 de São Paulo, para trocar a ideia do dia. O GitHub desliga agendamentos de repositórios públicos após 60 dias sem atividade; nesse caso, reative o workflow na aba Actions.

### Preparar pela primeira vez

1. **Discussions:** ative nas configurações do repositório e crie a categoria "Ideas" (formato Open-ended discussion) e as etiquetas `approved`, `approved-drawing`, `update` e `draw`.
2. **GitHub App:** crie em <https://github.com/settings/apps/new>.
   - GitHub App name: `Awesome Ideas Site`. O nome `Awesome Ideas` já está em uso no GitHub.
   - Callback URL: `https://awesome-ideas.dev/api/callback`. Para testar com o GitHub de verdade, acrescente `http://localhost:4391/api/callback`.
   - Desmarque Webhook > Active.
   - Repository permissions: só Discussions, com Read and write.
   - Where can this GitHub App be installed: Any account. Se ficar só na sua conta, o GitHub não deixa mais ninguém entrar no site.
   - Depois de criar, gere um client secret e uma private key, e instale o app só neste repositório.
3. **Cloudflare:** crie o projeto com `npx wrangler pages project create awesome-ideas --production-branch main`. Ponha o Client ID em `wrangler.jsonc` e, em Settings > Variables and Secrets do projeto, cadastre como segredos `GITHUB_CLIENT_SECRET`, `GITHUB_PRIVATE_KEY` (o conteúdo do arquivo `.pem`) e `SESSAO_CHAVE` (um texto longo e aleatório, como o de `openssl rand -base64 32`).
4. **GitHub Actions:** nos segredos do repositório, cadastre `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN`, com as permissões Cloudflare Pages > Edit e Workers AI > Read. A segunda é a das ideias parecidas: sem ela, a publicação segue, mas avisa que não recalculou.

Para usar o GitHub de verdade na sua máquina, ponha `GITHUB_CLIENT_ID` e os três segredos em um arquivo `.dev.vars` e rode `npm run dev:github`. O arquivo é ignorado pelo Git. Atenção: nesse modo, votos e comentários são públicos de verdade.

## Segurança

- **Código nas páginas:** o `public/_headers` traz uma Content-Security-Policy que só aceita arquivos do próprio site. `ferramentas/seguranca.mjs` libera, a cada build, os poucos códigos escritos dentro das páginas. Para usar algo de outro endereço, como uma imagem, acrescente o endereço lá. O `npm run dev` não aplica essa política: confira com `npm run pages`.
- **Limites por pessoa:** 10 ideias em 24 horas, 30 comentários e 60 consultas de parecidas por hora (`api/limite.ts` e `enviouDemais`, em `api/conversas.ts`).
- **GitHub:** as branches `main` e `site` não podem ser apagadas nem reescritas, os workflows só leem por padrão (cada um pede o que precisa em `permissions`) e o envio de chaves secretas é bloqueado.
- **Dependências:** toda segunda, o Dependabot abre pull requests com as atualizações, para a `site` e para a `main` (`.github/dependabot.yml`, na `main`). As actions ficam presas a um commit, com a versão no comentário ao lado.
- **Achou uma falha?** Não abra uma conversa pública: fale com o [Teles](https://github.com/teles).

## Dados abertos

A publicação gera arquivos JSON que qualquer pessoa ou site pode usar, sem chave. Eles saem da CDN da Cloudflare, sem passar pelo GitHub.

- <https://awesome-ideas.dev/ideas.json>: todas as ideias, em resumo.
- <https://awesome-ideas.dev/ideas/meow.json>: uma ideia completa.
- <https://awesome-ideas.dev/tags.json>: os assuntos, com o nome nos dois idiomas. Nas ideias, `tags` traz só o `id` de cada um.
- <https://awesome-ideas.dev/today.json>: a ideia do dia, trocada à 0h05 de São Paulo.
- <https://awesome-ideas.dev/drawings/meow.svg>: o desenho, com as cores.

O formato é [HAL](https://stateless.group/hal_specification.html): siga os endereços em `_links` (`self`, `next`, `prev`, `collection`, `page`, `related`, `discussion`, `drawing`) em vez de montá-los. `id` é o número da conversa no GitHub. `likes` é a contagem no momento da publicação, com a data em `countedAt`.

Os textos são CC0 quando `_links.license` aparece; os poucos sem esse campo ainda dependem do ok de quem escreveu. Os desenhos são todos CC0.

### Endereços e idiomas

Todos os endereços são em inglês. A versão principal fica na raiz (`/ideas/meow/`) e a brasileira em `/pt-br/` (`/pt-br/ideas/meow/`). Cada página é a canônica do próprio idioma, e as duas se apontam com `hreflang`. Não aponte a canônica do português para o inglês: o Google trataria a página brasileira como cópia e tenderia a tirá-la da busca.

### Trocar de domínio

O endereço está em três lugares: `src/lib/endereco.ts` (o site, os robôs e o aviso no começo da lista dos READMEs saem dele), o workflow `site.yml`, na `main` (`environment.url` e `CURTIDAS_URL`), e a Callback URL do GitHub App. Quem estiver logado precisa entrar de novo.

## Assuntos

Cada ideia tem até três assuntos, de uma lista fechada em `src/lib/assuntos.ts`. Eles ficam na conversa, em `### Assuntos / Topics` (por exemplo, `Comida / Food, GitHub`), aparecem na página da ideia, viram filtro (`/ideas/?tag=food`) e aproximam as ideias parecidas. O robô ignora um assunto que não existe e avisa na conversa.

Para criar um, acrescente a linha no arquivo e a opção em `.github/DISCUSSION_TEMPLATE/ideas.yml`, na `main`. Crie só quando houver pelo menos três ideias, e marque as que já combinam: sem isso, o filtro novo nasce vazio.

## Status

- `aberta`: entra no rodízio da ideia do dia, na ordem do arquivo. Com `estreia` (uma data, como `2026-12-28`), passa na frente e sai nesse dia; o robô escolhe o próximo dia livre para cada desenho aprovado. Não apague as datas que já passaram: a fila conta com elas para continuar de onde parou.
- `feita`: saiu do papel, ou seja, quem fez conheceu a ideia aqui ou é o próprio autor dela. Informe o link em `projeto` e quem construiu em `feitoPor` (`{ "nome": "Fulano", "link": "https://github.com/fulano" }`). Na API, `built` e `builder`.
- `existe`: alguém fez algo assim por conta própria. Informe o link em `projeto`. Na dúvida entre as duas, use esta.
- `arquivada`: informe `motivo` em português e inglês e deixe `wada` de fora. A ideia mantém a página, mas sai do total e das setas de anterior e próxima.

## Licenças

O código é [MIT](LICENSE), os desenhos são [CC0](src/doodles/LICENSE) e os textos das ideias são CC0. As exceções estão em `LICENCAS.md`, na `main`. Ao abrir um PR, você libera sua contribuição nessas mesmas licenças.

## Créditos

Cores do pacote [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT), a partir do livro de Sanzo Wada.
