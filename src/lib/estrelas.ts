export const REPOSITORIO = 'https://github.com/teles/awesome-ideas';

/** Quantas estrelas o repositório tinha no momento da publicação. Sem o número, o link aparece do mesmo jeito. */
export async function buscarEstrelas(endereco = process.env.ESTRELAS_URL, chave = process.env.GH_TOKEN): Promise<number | null> {
  if (!endereco) return null;
  try {
    const r = await fetch(endereco, { headers: { 'User-Agent': 'awesome-ideas', ...(chave && { Authorization: `Bearer ${chave}` }) }, signal: AbortSignal.timeout(10_000) });
    const { stargazers_count: n } = (await r.json()) as { stargazers_count?: unknown };
    return r.ok && typeof n === 'number' ? n : null;
  } catch { return null; }
}
let guardadas: ReturnType<typeof buscarEstrelas> | undefined;
export const estrelas = () => (guardadas ??= buscarEstrelas());
