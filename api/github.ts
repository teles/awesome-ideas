import { base64url } from './sessao';

export interface ConfigGithub { GITHUB_REPO: string; GITHUB_CLIENT_ID: string; GITHUB_CLIENT_SECRET: string; GITHUB_PRIVATE_KEY: string }
export class ErroGithub extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem); }
}

const API = 'https://api.github.com';
const cabecalhos = (token: string) => ({ Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'awesome-ideas', 'X-GitHub-Api-Version': '2022-11-28' });

async function rest<T>(caminho: string, token: string, method = 'GET'): Promise<T> {
  const r = await fetch(`${API}${caminho}`, { method, headers: cabecalhos(token) });
  if (!r.ok) throw new ErroGithub(r.status, `GitHub respondeu ${r.status} em ${caminho}`);
  return r.json() as Promise<T>;
}

export async function graphql<T>(token: string, query: string, variables: Record<string, unknown> = {}, aceitaFaltas = false): Promise<T> {
  const r = await fetch(`${API}/graphql`, { method: 'POST', headers: cabecalhos(token), body: JSON.stringify({ query, variables }) });
  if (!r.ok) throw new ErroGithub(r.status, `GitHub respondeu ${r.status}`);
  const { data, errors } = (await r.json()) as { data?: T; errors?: { type?: string; message: string }[] };
  const [erro] = (errors ?? []).filter((e) => !(aceitaFaltas && data && e.type === 'NOT_FOUND'));
  if (erro) throw new ErroGithub(erro.type === 'FORBIDDEN' ? 403 : erro.type === 'RATE_LIMITED' ? 429 : 502, erro.message);
  return data!;
}

/** A chave que o GitHub entrega é PKCS#1, e o navegador e o Worker só leem PKCS#8. A diferença é um cabeçalho. */
export function lerChave(pem: string): Uint8Array<ArrayBuffer> {
  const corpo = Uint8Array.from(atob(pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  if (!pem.includes('RSA PRIVATE KEY')) return corpo;
  const tamanho = (n: number) => [0x82, n >> 8, n & 255];
  const rsa = [0x02, 0x01, 0x00, 0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const interno = [...rsa, 0x04, ...tamanho(corpo.length)];
  return new Uint8Array([0x30, ...tamanho(interno.length + corpo.length), ...interno, ...corpo]);
}

async function jwt(env: ConfigGithub) {
  const parte = (o: unknown) => base64url(new TextEncoder().encode(JSON.stringify(o)));
  const agora = Math.floor(Date.now() / 1000);
  const conteudo = `${parte({ alg: 'RS256', typ: 'JWT' })}.${parte({ iss: env.GITHUB_CLIENT_ID, iat: agora - 60, exp: agora + 540 })}`;
  const algoritmo = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const chave = await crypto.subtle.importKey('pkcs8', lerChave(env.GITHUB_PRIVATE_KEY), algoritmo, false, ['sign']);
  return `${conteudo}.${base64url(await crypto.subtle.sign(algoritmo, chave, new TextEncoder().encode(conteudo)))}`;
}

let doApp: { token: string; expira: number } | undefined;
export const esquecerToken = () => { doApp = undefined; };
/** Token do próprio app, para mostrar votos e comentários a quem não entrou. */
export async function tokenDoApp(env: ConfigGithub) {
  if (doApp && doApp.expira > Date.now() + 60_000) return doApp.token;
  const assinado = await jwt(env);
  const { id } = await rest<{ id: number }>(`/repos/${env.GITHUB_REPO}/installation`, assinado);
  const { token, expires_at } = await rest<{ token: string; expires_at: string }>(`/app/installations/${id}/access_tokens`, assinado, 'POST');
  doApp = { token, expira: Date.parse(expires_at) };
  return token;
}

export async function trocarCodigo(env: ConfigGithub, code: string, verificador: string, retorno: string) {
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'awesome-ideas' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: retorno, code_verifier: verificador }),
  });
  const corpo = (await r.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!corpo.access_token) throw new ErroGithub(502, `login recusado: ${corpo.error ?? r.status}`);
  return corpo.access_token;
}
