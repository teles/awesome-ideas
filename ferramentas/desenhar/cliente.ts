import { montarPaleta, type EscolhaWada } from '../../src/lib/cores';
import { estilo } from '../../src/lib/estilo';
import { combinacoes } from './combinacoes';
import { acrescentar, corDe, ESPESSURA, marcar, type NumeroCor } from '../../src/lib/formas';
import { tracar, type Ponto } from '../../src/lib/traco';
import { montarSelecao } from '../../src/lib/selecao';
import type { Peca } from '../../src/lib/transformar';

interface Ideia { slug: string; nome: string; noSite: boolean; arquivada: boolean; tipo: string; tamanho: number; texto: string; textoEn: string; wada?: EscolhaWada; formas: Peca[] }
interface Estado { formas: Peca[]; wada?: EscolhaWada; tamanho?: number; texto: string; textoEn: string }

const el = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const ideias: Ideia[] = JSON.parse(el('#dados').textContent!);
const todas = combinacoes();
const [tela, svg, grupo, previa] = [el('[data-tela]'), el<SVGSVGElement>('[data-svg]'), el<SVGGElement>('[data-formas]'), el<SVGPathElement>('[data-previa]')];
const [seletor, texto, textoEn] = [el<HTMLSelectElement>('[data-ideia]'), el<HTMLTextAreaElement>('[data-texto]'), el<HTMLTextAreaElement>('[data-texto-en]')];
const [suavidade, raio, aviso, descartar] = [el<HTMLInputElement>('[data-suavidade]'), el<HTMLInputElement>('[data-raio]'), el('[data-aviso]'), el('[data-descartar]')];

const tamanho = el<HTMLSelectElement>('[data-tamanho]');
const espessura = el<HTMLInputElement>('[data-espessura]');
const fantasma = el<SVGCircleElement>('[data-fantasma]');
let mouse: { x: number; y: number } | null = null;
let rastro: Ponto[] | null = null;

let ideia = ideias[0];
let formas: Peca[] = [];
let wada: EscolhaWada | undefined;
let passado: Peca[][] = [];
let futuro: Peca[][] = [];

const ferramenta = () => el<HTMLInputElement>('[name=ferramenta]:checked').value;
// Cada ferramenta lembra a última cor que usou.
const corDaFerramenta: Record<string, NumeroCor> = { traco: 1, mancha: 2, ponto: 1 };
const selecionando = () => ferramenta() === 'selecionar';
const cor = () => (selecionando() ? selecao.cor() ?? 1 : corDaFerramenta[ferramenta()]);
const usarCor = (n: NumeroCor) => { if (selecionando()) return selecao.colorir(n); corDaFerramenta[ferramenta()] = n; pintar(); };
const disponiveis = () => (ideia.arquivada || !wada?.detalhe ? 1 : wada.detalhe2 ? 3 : 2);
const faltaCor = () => Math.max(0, ...formas.map(corDe)) > disponiveis() && !ideia.arquivada;
const chave = () => `desenho:${ideia.slug}`;
const sortear = <T>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)];

// Tela e prévias
function pintar() {
  grupo.innerHTML = formas.map((f, i) => marcar(f).replace('/>', ` data-i="${i}"/>`)).join('');
  const paleta = montarPaleta(ideia.arquivada ? undefined : wada);
  tela.style.cssText = estilo(paleta);
  for (const uso of Object.keys(corDaFerramenta)) corDaFerramenta[uso] = Math.min(corDaFerramenta[uso], disponiveis()) as NumeroCor;
  el('.cores-mesa').hidden = ferramenta() === 'borracha' || (selecionando() && !selecao.tem());
  pecas.style.cssText = estilo(paleta);
  selecao.mostrar();
  for (const e of document.querySelectorAll<HTMLElement>('[data-ajuste]')) e.hidden = !e.dataset.ajuste!.split(' ').includes(ferramenta());
  mostrarFantasma();
  for (const rotulo of document.querySelectorAll<HTMLElement>('[data-cor]')) {
    const n = Number(rotulo.dataset.cor);
    rotulo.hidden = n > disponiveis();
    rotulo.style.setProperty('--amostra', [paleta.traco, paleta.detalhe, paleta.detalhe2][n - 1]?.hex ?? '');
    rotulo.querySelector('input')!.checked = n === cor();
  }
  for (const card of document.querySelectorAll<HTMLElement>('[data-card]')) {
    card.style.cssText = estilo(paleta);
    card.querySelector('.doodle')!.innerHTML = `<svg viewBox="0 0 200 160">${formas.map(marcar).join('')}</svg>`;
    card.querySelector('.nome')!.textContent = ideia.nome;
    card.querySelector('p')!.textContent = texto.value;
    card.querySelector('.rodape span')!.textContent = JSON.parse(el('#dados').dataset.tipos!)[ideia.tipo];
  }
  el('[data-cores]').hidden = ideia.arquivada;
  for (const b of document.querySelectorAll<HTMLElement>('[data-numero]')) b.ariaPressed = String(Number(b.dataset.numero) === wada?.combinacao);
  if (wada) {
    const nomes = [wada.traco, wada.detalhe, wada.detalhe2].filter(Boolean).join(', ');
    el('[data-atual]').textContent = `Nº ${wada.combinacao}. Fundo ${wada.fundo}. Desenho: ${nomes}.${faltaCor() ? ' Esta combinação tem menos cores do que o desenho usa.' : ''}`;
  }
  el<HTMLButtonElement>('[data-desfazer]').disabled = !passado.length;
  el<HTMLButtonElement>('[data-refazer]').disabled = !futuro.length;
}
/** Mostra o próximo ponto ou a ponta do traço no tamanho e na cor certos: sob o cursor ou, ao mexer no controle, no meio da tela. */
function mostrarFantasma(noMeio = false) {
  const onde = noMeio ? [100, 80] : mouse && naTela(mouse.x, mouse.y);
  const grossura = { ponto: Number(raio.value), traco: Number(espessura.value) / 2 }[ferramenta()];
  const visivel = !!grossura && !!onde && !rastro;
  fantasma.setAttribute('visibility', visivel ? 'visible' : 'hidden');
  if (!visivel) return;
  fantasma.setAttribute('class', `p c${cor()}`);
  for (const [nome, v] of Object.entries({ cx: onde![0], cy: onde![1], r: grossura })) fantasma.setAttribute(nome, String(v));
}
function guardarRascunho() {
  const estado: Estado = { formas, wada, tamanho: Number(tamanho.value), texto: texto.value, textoEn: textoEn.value };
  localStorage.setItem(chave(), JSON.stringify(estado));
  descartar.hidden = false;
  aviso.textContent = '';
}
function mudar(novas: Peca[]) {
  selecao.limpar();
  passado.push(formas);
  futuro = [];
  formas = novas;
  guardarRascunho();
  pintar();
}
function voltar(de: Peca[][], para: Peca[][]) {
  if (!de.length || selecao.ocupada()) return;
  selecao.limpar();
  para.push(formas);
  formas = de.pop()!;
  guardarRascunho();
  pintar();
}
/** As ideias salvas só guardam as cores que usam; aqui voltam todas as da combinação. */
const completar = (w?: EscolhaWada) =>
  w && (todas.find((c) => c.numero === w.combinacao)?.opcoes.find((o) => o.fundo === w.fundo && o.traco === w.traco && o.detalhe === w.detalhe) ?? w);

function abrir(slug: string | null) {
  ideia = ideias.find((i) => i.slug === slug) ?? ideias.find((i) => !i.noSite)!;
  const rascunho = localStorage.getItem(chave());
  const estado: Estado = rascunho ? JSON.parse(rascunho) : ideia;
  formas = estado.formas;
  wada = completar(estado.wada) ?? sortear(todas).opcoes[0];
  [texto.value, textoEn.value] = [estado.texto, estado.textoEn];
  tamanho.value = String(estado.tamanho ?? ideia.tamanho);
  [passado, futuro] = [[], []];
  selecao.limpar();
  seletor.value = ideia.slug;
  descartar.hidden = !rascunho;
  aviso.textContent = rascunho ? 'Rascunho recuperado.' : '';
  history.replaceState(null, '', `?idea=${ideia.slug}`);
  pintar();
  document.querySelector('[aria-pressed=true][data-numero]')?.scrollIntoView({ block: 'nearest' });
}

// Desenho: com Shift basta deslizar; com clique, arrastar.
let modo: 'shift' | 'clique' = 'clique';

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
    return mudar(acrescentar(formas, { tipo: 'ponto', cor: cor(), cx, cy, r: Number(raio.value) }));
  }
  rastro = [naTela(x, y)];
  if (uso === 'borracha') return apagarEm(x, y);
  previa.setAttribute('class', `${uso === 'mancha' ? 'd ' : ''}c${cor()}`);
  previa.setAttribute('stroke-width', espessura.value);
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
  if (!d) return;
  const grossura = Number(espessura.value);
  mudar(acrescentar(formas, { tipo: uso as 'traco' | 'mancha', cor: cor(), d, ...(uso === 'traco' && grossura !== ESPESSURA && { espessura: grossura }) }));
}

const pecas = el('[data-pecas]');
function trocarFerramenta(qual: string, manter = false) {
  selecao.soltar();
  el<HTMLInputElement>(`[name=ferramenta][value=${qual}]`).checked = true;
  tela.dataset.ferramenta = qual;
  if (!manter) selecao.limpar();
  pintar();
}
const selecao = montarSelecao({
  raiz: document, tela, svg, grupo, moldura: el<SVGGElement>('[data-selecao]'), ler: () => formas, pintar, ativa: selecionando,
  trocar: (novas) => { formas = novas; pintar(); },
  registrar: (antes) => { passado.push(antes); futuro = []; guardarRascunho(); pintar(); },
  ativar: () => trocarFerramenta('selecionar', true),
});

tela.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  (document.activeElement as HTMLElement | null)?.blur();
  tela.setPointerCapture(e.pointerId);
  if (selecionando()) return selecao.pegar(e);
  comecar(e.clientX, e.clientY, 'clique');
});
tela.addEventListener('pointermove', (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  if (selecao.ocupada()) return selecao.arrastar(e);
  if (e.shiftKey && !rastro && !e.buttons && !['ponto', 'borracha', 'selecionar'].includes(ferramenta())) comecar(e.clientX, e.clientY, 'shift');
  continuar(e);
  mostrarFantasma();
});
tela.addEventListener('pointerleave', () => { mouse = null; mostrarFantasma(); });
for (const controle of [raio, espessura]) controle.addEventListener('input', () => mostrarFantasma(true));
for (const nome of ['pointerup', 'pointercancel'] as const) tela.addEventListener(nome, () => { if (selecao.ocupada()) selecao.soltar(); else if (modo === 'clique') terminar(); });
addEventListener('blur', () => { terminar(); selecao.soltar(); });

addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).matches('textarea, select, input:not([type=radio], [type=range])')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    return e.shiftKey ? voltar(futuro, passado) : voltar(passado, futuro);
  }
  if (selecionando() && selecao.tecla(e)) return e.preventDefault();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Shift' && !e.repeat && mouse && !selecionando()) return comecar(mouse.x, mouse.y, 'shift');
  const radio = document.querySelectorAll<HTMLInputElement>('[name=ferramenta]')[Number(e.key) - 1];
  if (radio) trocarFerramenta(radio.value);
  const n = 'qwe'.indexOf(e.key.toLowerCase()) + 1;
  if (n && n <= disponiveis() && ferramenta() !== 'borracha') usarCor(n as NumeroCor);
});
addEventListener('keyup', (e) => { if (e.key === 'Shift' && modo === 'shift') terminar(); });

// Cores
const lista = el('[data-combinacoes]');
for (const c of todas) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tinta';
  b.dataset.numero = String(c.numero);
  b.dataset.cores = String(c.cores);
  b.title = b.ariaLabel = `Combinação ${c.numero}`;
  b.style.cssText = estilo(montarPaleta(c.opcoes[0]));
  lista.append(b);
}
const soQuatro = el<HTMLInputElement>('[data-so-quatro]');
soQuatro.addEventListener('change', () => { for (const b of lista.querySelectorAll<HTMLElement>('button')) b.hidden = soQuatro.checked && Number(b.dataset.cores) < 4; });
const usarCores = (nova: EscolhaWada) => { wada = nova; guardarRascunho(); pintar(); };
lista.addEventListener('click', (e) => {
  const n = (e.target as HTMLElement).closest<HTMLElement>('[data-numero]')?.dataset.numero;
  if (n) usarCores(todas.find((c) => c.numero === Number(n))!.opcoes[0]);
});
el('[data-surpresa]').addEventListener('click', () => {
  usarCores(sortear(soQuatro.checked ? todas.filter((c) => c.cores > 3) : todas).opcoes[0]);
  document.querySelector('[aria-pressed=true][data-numero]')?.scrollIntoView({ block: 'nearest' });
});
el('[data-papeis]').addEventListener('click', () => {
  const { opcoes } = todas.find((c) => c.numero === wada!.combinacao)!;
  const i = opcoes.findIndex((o) => o.fundo === wada!.fundo && o.traco === wada!.traco && o.detalhe === wada!.detalhe && o.detalhe2 === wada!.detalhe2);
  usarCores(opcoes[(i + 1) % opcoes.length]);
});

// Botões e campos
for (const r of document.querySelectorAll<HTMLInputElement>('[name=ferramenta]')) r.addEventListener('change', () => trocarFerramenta(r.value));
for (const r of document.querySelectorAll<HTMLInputElement>('[name=cor]')) r.addEventListener('change', () => usarCor(Number(r.value) as NumeroCor));
el('[data-desfazer]').addEventListener('click', () => voltar(passado, futuro));
el('[data-refazer]').addEventListener('click', () => voltar(futuro, passado));
el('[data-limpar]').addEventListener('click', () => { if (formas.length) mudar([]); });
for (const campo of [tamanho, texto, textoEn]) campo.addEventListener('input', () => { guardarRascunho(); pintar(); });
seletor.addEventListener('change', () => abrir(seletor.value));
el('[data-sortear]').addEventListener('click', () => abrir(sortear(ideias.filter((i) => !i.noSite)).slug));
descartar.addEventListener('click', () => { localStorage.removeItem(chave()); abrir(ideia.slug); });

el('[data-salvar]').addEventListener('click', async () => {
  aviso.textContent = 'Salvando…';
  try {
    const r = await fetch('/__draw', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: ideia.slug, formas, wada, tamanho: Number(tamanho.value), texto: texto.value, textoEn: textoEn.value }),
    });
    const corpo = await r.json();
    if (!r.ok) throw new Error(corpo.erro);
    localStorage.removeItem(chave());
    sessionStorage.setItem('salvo', JSON.stringify({ slug: corpo.slug, nome: ideia.nome }));
    location.reload();
  } catch (e) { aviso.textContent = `Não salvou: ${(e as Error).message}`; }
});

abrir(new URLSearchParams(location.search).get('idea'));
const salvo = sessionStorage.getItem('salvo');
if (salvo) {
  const { slug, nome } = JSON.parse(salvo);
  // O servidor pode recarregar a página ao ver os arquivos mudarem; por isso o recado dura alguns segundos.
  setTimeout(() => sessionStorage.removeItem('salvo'), 3000);
  const a = Object.assign(document.createElement('a'), { href: `/pt-br/ideas/${slug}/`, textContent: `Ver ${nome} no site` });
  aviso.replaceChildren('Salvo no projeto. ', a);
}
