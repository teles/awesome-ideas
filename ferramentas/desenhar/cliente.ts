import { montarPaleta, type EscolhaWada } from '../../src/lib/cores';
import { estilo } from '../../src/lib/estilo';
import { combinacoes } from './combinacoes';
import { acrescentar, marcar, type Forma } from './formas';
import { tracar, type Ponto } from './traco';

interface Ideia { numero: number; nome: string; noSite: boolean; slug?: string; arquivada: boolean; tipo: string; texto: string; textoEn: string; wada?: EscolhaWada; formas: Forma[] }
interface Estado { formas: Forma[]; wada?: EscolhaWada; tipo: string; texto: string; textoEn: string }

const el = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const ideias: Ideia[] = JSON.parse(el('#dados').textContent!);
const todas = combinacoes();
const [tela, svg, grupo, previa] = [el('[data-tela]'), el<SVGSVGElement>('[data-svg]'), el<SVGGElement>('[data-formas]'), el<SVGPathElement>('[data-previa]')];
const [seletor, tipo, texto, textoEn] = [el<HTMLSelectElement>('[data-ideia]'), el<HTMLSelectElement>('[data-tipo]'), el<HTMLTextAreaElement>('[data-texto]'), el<HTMLTextAreaElement>('[data-texto-en]')];
const [suavidade, raio, aviso, descartar] = [el<HTMLInputElement>('[data-suavidade]'), el<HTMLInputElement>('[data-raio]'), el('[data-aviso]'), el('[data-descartar]')];

let ideia = ideias[0];
let formas: Forma[] = [];
let wada: EscolhaWada | undefined;
let passado: Forma[][] = [];
let futuro: Forma[][] = [];

const ferramenta = () => el<HTMLInputElement>('[name=ferramenta]:checked').value;
const chave = () => `desenho:${ideia.numero}`;
const sortear = <T>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)];

// Tela e prévias
function pintar() {
  grupo.innerHTML = formas.map((f, i) => marcar(f).replace('/>', ` data-i="${i}"/>`)).join('');
  const paleta = montarPaleta(ideia.arquivada ? undefined : wada);
  tela.style.cssText = estilo(paleta);
  for (const card of document.querySelectorAll<HTMLElement>('[data-card]')) {
    card.style.cssText = estilo(paleta);
    card.querySelector('.doodle')!.innerHTML = `<svg viewBox="0 0 200 160">${formas.map(marcar).join('')}</svg>`;
    card.querySelector('.nome')!.textContent = ideia.nome;
    card.querySelector('p')!.textContent = texto.value;
    card.querySelector('.rodape span')!.textContent = tipo.selectedOptions[0]?.text ?? '';
  }
  el('[data-cores]').hidden = ideia.arquivada;
  for (const b of document.querySelectorAll<HTMLElement>('[data-numero]')) b.ariaPressed = String(Number(b.dataset.numero) === wada?.combinacao);
  if (wada) el('[data-atual]').textContent = `Nº ${wada.combinacao}. Fundo ${wada.fundo}, traço ${wada.traco}${wada.detalhe ? `, detalhe ${wada.detalhe}` : ''}.`;
  el<HTMLButtonElement>('[data-desfazer]').disabled = !passado.length;
  el<HTMLButtonElement>('[data-refazer]').disabled = !futuro.length;
}
function guardarRascunho() {
  const estado: Estado = { formas, wada, tipo: tipo.value, texto: texto.value, textoEn: textoEn.value };
  localStorage.setItem(chave(), JSON.stringify(estado));
  descartar.hidden = false;
  aviso.textContent = '';
}
function mudar(novas: Forma[]) {
  passado.push(formas);
  futuro = [];
  formas = novas;
  guardarRascunho();
  pintar();
}
function voltar(de: Forma[][], para: Forma[][]) {
  if (!de.length) return;
  para.push(formas);
  formas = de.pop()!;
  guardarRascunho();
  pintar();
}
function abrir(numero: number) {
  ideia = ideias.find((i) => i.numero === numero) ?? ideias.find((i) => !i.noSite)!;
  const rascunho = localStorage.getItem(chave());
  const estado: Estado = rascunho ? JSON.parse(rascunho) : ideia;
  formas = estado.formas;
  wada = estado.wada ?? sortear(todas).opcoes[0];
  [tipo.value, texto.value, textoEn.value] = [estado.tipo, estado.texto, estado.textoEn];
  [passado, futuro] = [[], []];
  seletor.value = String(ideia.numero);
  descartar.hidden = !rascunho;
  aviso.textContent = rascunho ? 'Rascunho recuperado.' : '';
  history.replaceState(null, '', `?ideia=${ideia.numero}`);
  pintar();
  document.querySelector('[aria-pressed=true][data-numero]')?.scrollIntoView({ block: 'nearest' });
}

// Desenho: com Shift basta deslizar; com clique, arrastar.
let rastro: Ponto[] | null = null;
let modo: 'shift' | 'clique' = 'clique';
let mouse: { x: number; y: number } | null = null;

const naTela = (x: number, y: number): Ponto => {
  const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()!.inverse());
  return [Math.min(197, Math.max(3, p.x)), Math.min(157, Math.max(3, p.y))];
};
const apagarEm = (x: number, y: number) => {
  const i = document.elementFromPoint(x, y)?.closest<SVGElement>('[data-i]')?.dataset.i;
  if (i !== undefined) mudar(formas.filter((_, j) => j !== Number(i)));
};
function comecar(x: number, y: number, como: typeof modo) {
  if (rastro) return;
  modo = como;
  const uso = ferramenta();
  if (uso === 'ponto') {
    const [cx, cy] = naTela(x, y).map((n) => Math.round(n * 10) / 10);
    return mudar(acrescentar(formas, { tipo: 'ponto', cx, cy, r: Number(raio.value) }));
  }
  rastro = [naTela(x, y)];
  if (uso === 'borracha') return apagarEm(x, y);
  previa.setAttribute('class', uso === 'mancha' ? 'd' : '');
}
function continuar(e: PointerEvent) {
  if (!rastro) return;
  if (ferramenta() === 'borracha') return apagarEm(e.clientX, e.clientY);
  const partes = e.getCoalescedEvents?.() ?? [];
  for (const p of partes.length ? partes : [e]) rastro.push(naTela(p.clientX, p.clientY));
  previa.setAttribute('d', `M${rastro.map((p) => p.join(' ')).join('L')}`);
}
function terminar() {
  if (!rastro) return;
  const [pontos, uso] = [rastro, ferramenta()];
  rastro = null;
  previa.removeAttribute('d');
  if (uso === 'borracha') return;
  const d = tracar(pontos, Number(suavidade.value), uso === 'mancha');
  if (d) mudar(acrescentar(formas, { tipo: uso as 'traco' | 'mancha', d }));
}

tela.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  (document.activeElement as HTMLElement | null)?.blur();
  tela.setPointerCapture(e.pointerId);
  comecar(e.clientX, e.clientY, 'clique');
});
tela.addEventListener('pointermove', (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  if (e.shiftKey && !rastro && !e.buttons && !['ponto', 'borracha'].includes(ferramenta())) comecar(e.clientX, e.clientY, 'shift');
  continuar(e);
});
tela.addEventListener('pointerleave', () => { mouse = null; });
for (const nome of ['pointerup', 'pointercancel'] as const) tela.addEventListener(nome, () => { if (modo === 'clique') terminar(); });
addEventListener('blur', terminar);

addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).matches('textarea, select, input:not([type=radio], [type=range])')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    return e.shiftKey ? voltar(futuro, passado) : voltar(passado, futuro);
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Shift' && !e.repeat && mouse) return comecar(mouse.x, mouse.y, 'shift');
  const radio = document.querySelectorAll<HTMLInputElement>('[name=ferramenta]')[Number(e.key) - 1];
  if (radio) { radio.checked = true; tela.dataset.ferramenta = radio.value; }
});
addEventListener('keyup', (e) => { if (e.key === 'Shift' && modo === 'shift') terminar(); });

// Cores
const lista = el('[data-combinacoes]');
for (const c of todas) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tinta';
  b.dataset.numero = String(c.numero);
  b.title = b.ariaLabel = `Combinação ${c.numero}`;
  b.style.cssText = estilo(montarPaleta(c.opcoes[0]));
  lista.append(b);
}
const usarCores = (nova: EscolhaWada) => { wada = nova; guardarRascunho(); pintar(); };
lista.addEventListener('click', (e) => {
  const n = (e.target as HTMLElement).closest<HTMLElement>('[data-numero]')?.dataset.numero;
  if (n) usarCores(todas.find((c) => c.numero === Number(n))!.opcoes[0]);
});
el('[data-surpresa]').addEventListener('click', () => {
  usarCores(sortear(todas).opcoes[0]);
  document.querySelector('[aria-pressed=true][data-numero]')?.scrollIntoView({ block: 'nearest' });
});
el('[data-papeis]').addEventListener('click', () => {
  const { opcoes } = todas.find((c) => c.numero === wada!.combinacao)!;
  const i = opcoes.findIndex((o) => o.fundo === wada!.fundo && o.traco === wada!.traco && o.detalhe === wada!.detalhe);
  usarCores(opcoes[(i + 1) % opcoes.length]);
});

// Imagem de fundo: fica só na memória do navegador
const molde = el<HTMLImageElement>('[data-molde]');
const arquivo = el<HTMLInputElement>('[data-arquivo]');
const opacidade = el<HTMLInputElement>('[data-opacidade]');
function usarMolde(imagem?: File) {
  if (molde.src) URL.revokeObjectURL(molde.src);
  if (imagem) molde.src = URL.createObjectURL(imagem); else { molde.removeAttribute('src'); arquivo.value = ''; }
  molde.style.opacity = opacidade.value;
  molde.hidden = !imagem;
  for (const e of document.querySelectorAll<HTMLElement>('[data-se-molde]')) e.hidden = !imagem;
}
arquivo.addEventListener('change', () => usarMolde(arquivo.files?.[0]));
opacidade.addEventListener('input', () => { molde.style.opacity = opacidade.value; });
el('[data-tirar-molde]').addEventListener('click', () => usarMolde());

// Botões e campos
for (const r of document.querySelectorAll<HTMLInputElement>('[name=ferramenta]')) r.addEventListener('change', () => { tela.dataset.ferramenta = r.value; });
el('[data-desfazer]').addEventListener('click', () => voltar(passado, futuro));
el('[data-refazer]').addEventListener('click', () => voltar(futuro, passado));
el('[data-limpar]').addEventListener('click', () => { if (formas.length) mudar([]); });
for (const campo of [tipo, texto, textoEn]) campo.addEventListener('input', () => { guardarRascunho(); pintar(); });
seletor.addEventListener('change', () => abrir(Number(seletor.value)));
el('[data-sortear]').addEventListener('click', () => abrir(sortear(ideias.filter((i) => !i.noSite)).numero));
descartar.addEventListener('click', () => { localStorage.removeItem(chave()); abrir(ideia.numero); });

el('[data-salvar]').addEventListener('click', async () => {
  aviso.textContent = 'Salvando…';
  try {
    const r = await fetch('/__desenhar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero: ideia.numero, formas, wada, tipo: tipo.value, texto: texto.value, textoEn: textoEn.value }),
    });
    const corpo = await r.json();
    if (!r.ok) throw new Error(corpo.erro);
    localStorage.removeItem(chave());
    sessionStorage.setItem('salvo', JSON.stringify({ slug: corpo.slug, nome: ideia.nome }));
    location.reload();
  } catch (e) { aviso.textContent = `Não salvou: ${(e as Error).message}`; }
});

abrir(Number(new URLSearchParams(location.search).get('ideia')));
const salvo = sessionStorage.getItem('salvo');
if (salvo) {
  const { slug, nome } = JSON.parse(salvo);
  // O servidor pode recarregar a página ao ver os arquivos mudarem; por isso o recado dura alguns segundos.
  setTimeout(() => sessionStorage.removeItem('salvo'), 3000);
  const a = Object.assign(document.createElement('a'), { href: `/ideias/${slug}/`, textContent: `Ver ${nome} no site` });
  aviso.replaceChildren('Salvo no projeto. ', a);
}
