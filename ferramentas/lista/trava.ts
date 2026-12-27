/** Só o robô escreve em ideias.json: o original de cada ideia é a conversa dela. Se alguém mudar o arquivo à mão, a publicação para aqui. */
export interface Mudanca { sha: string; html_url: string; commit: { message: string; author: { name: string } | null } }
const ROBO = 'github-actions[bot]';
/** Para o que não tem etiqueta, como tirar uma ideia da lista. */
export const LIBERA = '[manual]';
/** As mudanças feitas antes de a regra existir não contam. */
const DESDE = '2026-12-27T14:00:00Z';

/** Recebe a última mudança do arquivo. Devolve o que dizer a quem mudou, ou `null` se está tudo certo. */
export function conferirMudanca(m?: Mudanca) {
  if (!m || m.commit.author?.name === ROBO || m.commit.message.includes(LIBERA)) return null;
  return `ideias.json foi mudado à mão em ${m.html_url}. Para corrigir uma ideia, edite a conversa dela e ponha a etiqueta "update". Desfaça a mudança com "${LIBERA}" na mensagem do commit. Use "${LIBERA}" também para o que não tem etiqueta, como tirar uma ideia.`;
}

if (import.meta.main) {
  const { GH_TOKEN, GITHUB_REPOSITORY = 'teles/awesome-ideas' } = process.env;
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/commits?sha=main&path=ideias.json&per_page=1&since=${DESDE}`, { headers: { 'User-Agent': 'awesome-ideas', ...(GH_TOKEN && { Authorization: `Bearer ${GH_TOKEN}` }) } });
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
  const erro = conferirMudanca(((await r.json()) as Mudanca[])[0]);
  if (erro) { console.log(`::error::${erro}`); process.exit(1); }
  console.log('ideias.json só foi mudado pelo robô.');
}
