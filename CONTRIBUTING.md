# Site das 501 ideias gratuitas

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
2. Acrescente um registro em `src/data/ideias.json`. O `nome` precisa ser igual ao do README, e o `numero` nunca muda depois de publicado.
3. Escolha a combinação de Sanzo Wada em `wada`: número da combinação e nomes das cores de `fundo`, `traco`, `detalhe` e `detalhe2` (as duas últimas são opcionais).
4. Desenhe `src/doodles/<slug>.svg` em um `viewBox` de 200 x 160. Tudo é traço; use `class="d"` para manchas na cor de detalhe e `class="p"` para pontos preenchidos. Use `stroke-width` só para fugir da espessura normal, que é 5.5. Acrescente `c1`, `c2` ou `c3` para trocar a cor da forma por `traco`, `detalhe` ou `detalhe2`.
5. Rode `npm test`. Os testes barram cores sem contraste e dados incompletos.

`resumo` é opcional e substitui, no site, a descrição do README.

A autoria fica em `src/data/autores.json`, pelo nome da ideia no README: `{ "nome": "...", "link": "https://..." }`. O que não está lá é creditado ao Teles.

### Com a ferramenta de desenho

No `npm run dev`, abra <http://localhost:4391/desenhar/>. Ela faz os passos 2 a 4: desenha, escolhe as cores entre as combinações com contraste e grava `src/doodles/<slug>.svg` e `src/data/ideias.json`. Os doodles que já existem também podem ser editados; para voltar atrás, use o Git.

- Segure `Shift` e deslize no touchpad para desenhar sem clicar.
- `1` a `4` trocam a ferramenta, e `Q`, `W` e `E` trocam a cor. A terceira cor só existe nas combinações de quatro cores.
- `Cmd+Z` desfaz e `Cmd+Shift+Z` refaz.
- O rascunho de cada ideia fica no navegador até ser salvo.

O código está em `ferramentas/desenhar/` e não entra no site publicado.

## Ideias enviadas

A página "Mandar ideia" abre, já preenchido, o formulário da categoria "Novas ideias" das Discussions, que a pessoa revisa e envia com a própria conta do GitHub. Para aprovar:

1. Acrescente a ideia ao fim das duas listas e siga os passos acima, com o crédito em `autores.json`, se houver.
2. Se a pessoa escolheu cores, copie a combinação de `src/data/paletas.json` para `wada`. O campo "Desenho" é uma pista para o doodle, que continua sendo feito no nosso traço.
3. Informe em `discussao` o número da sugestão. Ela passa a ser a conversa da ideia no site, com os comentários que já tiver.

## Votos

A API fica em `api/`: um Worker da Cloudflare com banco D1. No `npm run dev`, ela é imitada pelo [MSW](https://mswjs.io), então dá para votar sem subir nada. Acrescente ao endereço `?simular=erro`, `?simular=lento` ou `?simular=vazio` para ver cada situação. Para zerar os votos falsos, limpe os dados do site no navegador.

Para usar a API de verdade com um banco local, rode `npm run api` e `npm run dev:api`. Os testes passam pelas duas, para o imitador não se afastar da original.

Cada navegador guarda um código aleatório para não contar o mesmo voto duas vezes. Não há login, e o IP só é usado como freio contra excesso, sem ser gravado. O site só mostra a votação quando `PUBLIC_API_URL` está definida no build.

## Comentários

Usam o [giscus](https://giscus.app/pt), com as conversas no GitHub Discussions. A seção aparece quando `categoriaId` está preenchido em `src/data/giscus.json`. O `slug` de uma ideia não pode mudar depois do primeiro comentário, porque ele identifica a conversa.

## Publicação

O workflow `site.yml`, na `main`, junta as duas branches, testa e publica. Ele roda quando a lista muda, quando a `site` recebe um push e todo dia à 0h05 de São Paulo, para trocar a ideia do dia. O endereço da API de votos vem da variável `PUBLIC_API_URL` do repositório. O GitHub desliga agendamentos de repositórios públicos após 60 dias sem atividade; nesse caso, reative o workflow na aba Actions.

A API é publicada à parte, com `npm run api:publicar`.

## Status

- `aberta`: entra no rodízio da ideia do dia.
- `existe`: informe o link em `projeto`.
- `arquivada`: informe `motivo` em português e inglês e deixe `wada` de fora.

## Licenças

O código é [MIT](LICENSE), os desenhos são [CC BY 4.0](src/doodles/LICENSE) e os textos das ideias são CC0. As exceções estão em `LICENCAS.md`, na `main`. Ao abrir um PR, você libera sua contribuição nessas mesmas licenças.

## Créditos

Cores do pacote [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT), a partir do livro de Sanzo Wada.
