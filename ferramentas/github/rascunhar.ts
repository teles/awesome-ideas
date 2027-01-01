/** Quando o dono põe a etiqueta "draw" em uma conversa, pede um desenho à IA e guarda o rascunho nela.
 *  O desenho espera em /pending-drawings/ e só entra no site com a etiqueta "approved-drawing", como os feitos no formulário. */
import { readFileSync } from 'node:fs';
import { conferirCorpo, guardarRascunho, lerConversa } from '../../src/lib/conversa.ts';
import type { EscolhaWada } from '../../src/lib/cores.ts';
import { conferirDesenho } from '../../src/lib/desenho.ts';
import { SITE } from '../../src/lib/endereco.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { Motivo } from '../../src/lib/motivo.ts';
import type { Registro } from '../desenhar/registros.ts';
import { lerIdeias } from '../lista/montar.ts';
import { montarPedido, pelaAnthropic, SemIA, sortearCores, type Desenhar } from './desenhista.ts';
import { conectar, lerConversas, tem, tirarEtiqueta, type Conversa } from './pedir.ts';

export const ETIQUETA = 'draw';
/** Quantos desenhos podem ser pedidos em 24 horas. Os que falham também contam, porque também podem custar. */
export const LIMITE = 5;

export interface Mundo {
  numero: number; ideias: ItemDaLista[]; registros: Registro[]; paletas: EscolhaWada[];
  /** Quantos pedidos vieram antes deste nas últimas 24 horas. */
  antes: number;
  ler(): Promise<Conversa[]>;
  desenhar: Desenhar;
  gravar(c: Conversa, corpo: string): Promise<unknown>;
  /** Tira a etiqueta e comenta. */
  responder(c: Conversa, texto: string): Promise<unknown>;
  dizer(texto: string): void;
}

/** O que impede o desenho. É conferido antes de gastar e de novo antes de gravar. */
function conferir(c: Conversa, { ideias, registros }: Mundo) {
  if (c.closed) throw new Motivo('a conversa está fechada', 'the discussion is closed');
  const slug = ideias.find((i) => i.discussao === c.number)?.slug;
  if (registros.some((r) => r.slug === slug)) throw new Motivo('esta ideia já tem um desenho no site', 'this idea already has a drawing on the site');
  // Com ela, o rascunho poderia ir para o site sem ninguém ver.
  if (tem(c, 'approved-drawing')) throw new Motivo('a conversa já tem a etiqueta `approved-drawing`', 'the discussion already has the `approved-drawing` label');
  const escondido = conferirCorpo(c.body);
  if (escondido) throw escondido;
  const { pt, en, feito } = lerConversa(c.title, c.body);
  if (feito && !feito.ia) throw new Motivo('alguém já mandou um desenho, e a IA não troca o desenho de uma pessoa', 'someone already sent a drawing, and AI does not replace a person’s drawing');
  const ideia = pt ?? en;
  if (!ideia) throw new Motivo('não achei o texto da ideia', 'the text of the idea was not found');
  if (ideia.nome.length > 80 || ideia.texto.length > 500) throw new Motivo('o nome passa de 80 caracteres ou o texto passa de 500', 'the name is longer than 80 characters or the text is longer than 500');
  return ideia;
}

const PRONTO = `Fiz um rascunho de desenho com IA. Ele só entra no site depois de revisado: [ver os desenhos em análise](${SITE}/pt-br/pending-drawings/).\n\n` +
  `I made a draft drawing with AI. It only goes on the site after a review: [see the drawings in review](${SITE}/pending-drawings/).`;
const recusa = (m: Motivo) => `O desenho não foi feito: ${m.message}.\n\nThe drawing was not made: ${m.en}.`;

/** Devolve false quando a IA falhou, para a execução aparecer como falha. */
export async function rascunhar(m: Mundo): Promise<boolean> {
  const achar = async () => { const todas = await m.ler(); return { todas, c: todas.find((x) => x.number === m.numero) }; };
  const { todas, c } = await achar();
  if (!c || !tem(c, ETIQUETA)) { m.dizer(`#${m.numero}: não é uma ideia com a etiqueta \`${ETIQUETA}\`.`); return true; }
  try {
    const ideia = conferir(c, m);
    if (m.antes >= LIMITE) throw new Motivo(`já foram pedidos ${LIMITE} desenhos nas últimas 24 horas`, `${LIMITE} drawings were already requested in the last 24 hours`);
    const numeros = m.paletas.map((p) => p.combinacao);
    // Conta também os rascunhos em análise e, no caso de um novo pedido, o que está sendo trocado.
    const emAnalise = todas.flatMap((x) => { try { return [JSON.parse(lerConversa(x.title, x.body).feito!.dados).combinacao as number]; } catch { return []; } });
    const cores = sortearCores(m.paletas, [...m.registros.map((r) => r.wada?.combinacao as number), ...emAnalise]);
    const resposta = (await m.desenhar(montarPedido(ideia, cores, m.ideias))) as { formas?: unknown } | null;
    const desenho = conferirDesenho({ combinacao: cores.combinacao, formas: resposta?.formas }, numeros);
    // A conversa pode ter mudado enquanto a IA desenhava.
    const { c: agora } = await achar();
    if (!agora) return true;
    conferir(agora, m);
    await m.gravar(agora, guardarRascunho(agora.body, JSON.stringify(desenho)));
    await m.responder(agora, PRONTO);
    m.dizer(`#${m.numero}: rascunho guardado, com ${desenho.formas.length} formas.`);
    return true;
  } catch (e) {
    if (!(e instanceof Motivo || e instanceof SemIA)) throw e;
    m.dizer(`::warning::#${m.numero} ficou sem rascunho: ${e.message.replace(/\s+/g, ' ')}`);
    await m.responder(c, recusa(e instanceof Motivo ? e : new Motivo('a IA não respondeu', 'the AI did not answer')));
    return e instanceof Motivo;
  }
}

export interface Execucao { id: number; run_attempt: number; display_title: string }
/** Quantos pedidos vieram antes deste. Cada execução do workflow se chama "draw #número"; as de outras etiquetas têm outro nome e não contam. */
export const contarAntes = (execucoes: Execucao[], minha: number, tentativa: number) =>
  execucoes.filter((e) => e.id < minha && e.display_title.startsWith(`${ETIQUETA} #`)).reduce((n, e) => n + e.run_attempt, tentativa - 1);

async function lerExecucoes(repo: string, token: string): Promise<Execucao[]> {
  const desde = new Date(Date.now() - 86_400_000).toISOString().slice(0, 19) + 'Z';
  const todas: Execucao[] = [];
  for (let pagina = 1; ; pagina++) {
    const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/desenhar.yml/runs?created=${encodeURIComponent(`>=${desde}`)}&per_page=100&page=${pagina}`, { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'awesome-ideas' } });
    // Sem a contagem não há limite: melhor parar.
    if (!r.ok) throw new Error(`Não consegui contar os pedidos: GitHub respondeu ${r.status}`);
    const { workflow_runs: runs } = (await r.json()) as { workflow_runs: Execucao[] };
    todas.push(...runs);
    if (runs.length < 100) return todas;
  }
}

if (import.meta.main) {
  const { NUMERO, GH_TOKEN, GITHUB_REPOSITORY = 'teles/awesome-ideas', GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT = '1', ANTHROPIC_API_KEY } = process.env;
  const { dono, nome, pedir } = conectar();
  if (!GITHUB_RUN_ID) throw new Error('Falta GITHUB_RUN_ID');
  const deuCerto = await rascunhar({
    numero: Number(NUMERO), ideias: lerIdeias(), registros: JSON.parse(readFileSync('src/data/apresentacao.json', 'utf8')), paletas: JSON.parse(readFileSync('src/data/paletas.json', 'utf8')),
    antes: contarAntes(await lerExecucoes(GITHUB_REPOSITORY, GH_TOKEN!), Number(GITHUB_RUN_ID), Number(GITHUB_RUN_ATTEMPT)),
    ler: () => lerConversas(pedir, dono, nome),
    desenhar: ANTHROPIC_API_KEY ? pelaAnthropic() : async () => { throw new SemIA('falta o segredo ANTHROPIC_API_KEY'); },
    gravar: (c, corpo) => pedir('mutation($id: ID!, $corpo: String!) { updateDiscussion(input: { discussionId: $id, body: $corpo }) { clientMutationId } }', { id: c.id, corpo }),
    responder: (c, texto) => tirarEtiqueta(pedir, c, ETIQUETA, texto),
    dizer: (texto) => console.log(texto),
  });
  if (!deuCerto) process.exitCode = 1;
}
