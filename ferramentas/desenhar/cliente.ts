import { montarPaleta, type EscolhaWada } from '../../src/lib/cores';
import { estilo } from '../../src/lib/estilo';
import { combinacoes } from './combinacoes';
import { acrescentar, corDe, ESPESSURA, marcar, type Forma, type NumeroCor } from '../../src/lib/formas';
import { tracar, type Ponto } from '../../src/lib/traco';
import { PECAS } from './pecas';
import { aumentar, centro, espelhar, girar, mover, transformar, type Alca, type Caixa, type Matriz, type Peca } from './transformar';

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
/** As formas escolhidas. Mover ou aumentar troca cada uma por outra no mesmo lugar da lista. */
let selecao = new Set<number>();

const ferramenta = () => el<HTMLInputElement>('[name=ferramenta]:checked').value;
// Cada ferramenta lembra a última cor que usou.
const corDaFerramenta: Record<string, NumeroCor> = { traco: 1, mancha: 2, ponto: 1 };
const selecionando = () => ferramenta() === 'selecionar';
/** Em uma peça com mancha, a cor que se troca é a da mancha. */
const paraColorir = () => { const i = [...selecao]; const manchas = i.filter((n) => formas[n].tipo === 'mancha'); return manchas.length ? manchas : i; };
const cor = () => (selecionando() ? selecao.size ? corDe(formas[paraColorir()[0]]) : 1 : corDaFerramenta[ferramenta()]);
const usarCor = (n: NumeroCor) => {
  if (!selecionando()) { corDaFerramenta[ferramenta()] = n; return pintar(); }
  const quais = paraColorir();
  if (quais.length) mudar(formas.map((f, i) => (quais.includes(i) ? { ...f, cor: n } : f)), selecao);
};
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
  el('.cores-mesa').hidden = ferramenta() === 'borracha' || (selecionando() && !selecao.size);
  pecas.style.cssText = estilo(paleta);
  mostrarSelecao();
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
function mudar(novas: Peca[], escolhidas: Iterable<number> = []) {
  selecao = new Set(escolhidas);
  passado.push(formas);
  futuro = [];
  formas = novas;
  guardarRascunho();
  pintar();
}
function voltar(de: Peca[][], para: Peca[][]) {
  if (!de.length || gesto) return;
  selecao = new Set();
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
  selecao = new Set();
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

// Seleção: escolher, mover, aumentar e girar.
const moldura = el<SVGGElement>('[data-selecao]');
const pecas = el('[data-pecas]');
/** `antes` é o que o desfazer devolve; `partida`, de onde o movimento é calculado. Só diferem ao trazer uma peça pronta. */
type Gesto = { antes: Peca[]; partida: Peca[]; de: Ponto; mexeu: boolean; aoClicar?: () => void } & ({ tipo: 'mover'; caixa: Caixa } | { tipo: 'aumentar'; caixa: Caixa; alca: Alca } | { tipo: 'girar'; caixa: Caixa } | { tipo: 'cercar'; ate: Ponto });
let gesto: Gesto | null = null;

function trocarFerramenta(qual: string) {
  soltar();
  el<HTMLInputElement>(`[name=ferramenta][value=${qual}]`).checked = true;
  tela.dataset.ferramenta = qual;
  if (qual !== 'selecionar') selecao = new Set();
  pintar();
}
/** Diferente de `naTela`, deixa passar da borda: quem puxa um canto pode sair do quadro. */
const livre = (e: { clientX: number; clientY: number }): Ponto => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()); return [q.x, q.y]; };
const caixaDe = (i: number): Caixa => { const b = (grupo.children[i] as SVGGraphicsElement).getBBox(); return { x: b.x, y: b.y, l: b.width, a: b.height }; };
function juntar(caixas: Caixa[]): Caixa {
  const [x, y] = [Math.min(...caixas.map((c) => c.x)), Math.min(...caixas.map((c) => c.y))];
  return { x, y, l: Math.max(...caixas.map((c) => c.x + c.l)) - x, a: Math.max(...caixas.map((c) => c.y + c.a)) - y };
}
const caixaDaSelecao = () => juntar([...selecao].map(caixaDe));
const dentro = (c: Caixa, [x, y]: Ponto, folga = 0) => x >= c.x - folga && x <= c.x + c.l + folga && y >= c.y - folga && y <= c.y + c.a + folga;

const FOLGA = 6; // entre a forma e a moldura, para as alças não cobrirem um desenho pequeno
function mostrarSelecao() {
  const cerco = gesto?.tipo === 'cercar' ? juntar([gesto.de, gesto.ate].map(([x, y]) => ({ x, y, l: 0, a: 0 }))) : null;
  const visivel = selecionando() && (selecao.size > 0 || !!cerco);
  moldura.toggleAttribute('hidden', !visivel);
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-duplicar], [data-espelhar], [data-frente], [data-atras], [data-apagar]')) b.disabled = !selecao.size;
  if (!visivel) return moldura.replaceChildren();
  const c = cerco ?? caixaDaSelecao();
  const f = cerco ? 0 : FOLGA;
  const [x0, y0, x1, y1] = [c.x - f, c.y - f, c.x + c.l + f, c.y + c.a + f];
  const [xm, ym] = [(x0 + x1) / 2, (y0 + y1) / 2];
  // A alça de girar vai para baixo quando não cabe em cima.
  const yg = y0 < 16 ? y1 + 12 : y0 - 12;
  const alca = (nome: string, x: number, y: number, r = 0) => `<rect data-alca="${nome}" class="alvo" x="${x - 5}" y="${y - 5}" width="10" height="10"/><rect class="alca" x="${x - 2.5}" y="${y - 2.5}" width="5" height="5" rx="${r}"/>`;
  const lados = c.l > 12 && c.a > 12 ? [['n', xm, y0], ['l', x1, ym], ['s', xm, y1], ['o', x0, ym]] as const : [];
  moldura.innerHTML = `<rect class="moldura" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>${cerco ? '' :
    lados.map(([n, x, y]) => alca(n, x, y, 1)).join('') + alca('no', x0, y0) + alca('ne', x1, y0) + alca('se', x1, y1) + alca('so', x0, y1) + alca('girar', xm, yg, 2.5)}`;
}

/** A forma sob o cursor: primeiro o próprio traço, com uma folga para o dedo; depois o miolo da menor forma fechada. */
function formaEm(e: { clientX: number; clientY: number }): number | null {
  for (const [x, y] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [9, 9], [-9, -9], [9, -9], [-9, 9]]) {
    const i = document.elementsFromPoint(e.clientX + x, e.clientY + y).map((a) => (a as SVGElement).dataset?.i).find((i) => i !== undefined);
    if (i !== undefined) return Number(i);
  }
  const ponto = livre(e);
  return formas.flatMap((f, i) => { const c = caixaDe(i); return 'd' in f && f.d.endsWith('Z') && dentro(c, ponto) ? [{ i, area: c.l * c.a }] : []; }).sort((a, b) => a.area - b.area)[0]?.i ?? null;
}
const companheiras = (i: number) => (formas[i].grupo === undefined ? [i] : formas.flatMap((f, j) => (f.grupo === formas[i].grupo ? [j] : [])));

function pegar(e: PointerEvent) {
  const de = livre(e);
  const alca = (document.elementFromPoint(e.clientX, e.clientY) as SVGElement | null)?.dataset?.alca;
  const base = { antes: formas, partida: formas, de, mexeu: false };
  if (alca && selecao.size) { gesto = { ...base, caixa: caixaDaSelecao(), ...(alca === 'girar' ? { tipo: 'girar' } : { tipo: 'aumentar', alca: alca as Alca }) }; return; }
  const i = formaEm(e);
  const escolher = (quais: number[]) => { selecao = new Set(quais); pintar(); };
  if (e.shiftKey && i !== null) {
    const quais = companheiras(i);
    return escolher(selecao.has(i) ? [...selecao].filter((j) => !quais.includes(j)) : [...selecao, ...quais]);
  }
  // Dentro da moldura, arrastar move o que já está escolhido; só um clique parado escolhe o que está embaixo.
  if (selecao.size && dentro(caixaDaSelecao(), de, FOLGA)) { gesto = { ...base, tipo: 'mover', caixa: caixaDaSelecao(), aoClicar: () => escolher(i === null ? [] : companheiras(i)) }; return; }
  if (i === null) { selecao = new Set(); gesto = { ...base, tipo: 'cercar', ate: de }; return pintar(); }
  escolher(companheiras(i));
  gesto = { ...base, tipo: 'mover', caixa: caixaDaSelecao() };
}
function arrastar(e: PointerEvent) {
  if (!gesto) return;
  const ate = livre(e);
  if (!gesto.mexeu && Math.hypot(ate[0] - gesto.de[0], ate[1] - gesto.de[1]) < 1) return;
  gesto.mexeu = true;
  if (gesto.tipo === 'cercar') {
    gesto.ate = ate;
    const cerco = juntar([gesto.de, ate].map(([x, y]) => ({ x, y, l: 0, a: 0 })));
    selecao = new Set(formas.flatMap((_, i) => { const c = caixaDe(i); return dentro(cerco, [c.x, c.y]) && dentro(cerco, [c.x + c.l, c.y + c.a]) ? companheiras(i) : []; }));
    return pintar();
  }
  const { caixa, de } = gesto;
  let matriz: Matriz;
  if (gesto.tipo === 'aumentar') matriz = aumentar(caixa, gesto.alca, ate);
  else if (gesto.tipo === 'girar') matriz = girar(caixa, de, ate, e.shiftKey ? 15 : 0);
  else matriz = moverNoQuadro(caixa, ate[0] - de[0], ate[1] - de[1]);
  formas = gesto.partida.map((f, i) => (selecao.has(i) ? transformar(f, matriz) : f));
  pintar();
}
/** O meio da seleção nunca sai do quadro, para nada se perder do lado de fora. */
function moverNoQuadro(caixa: Caixa, dx: number, dy: number) {
  const [x, y] = centro(caixa);
  return mover(Math.min(200, Math.max(0, x + dx)) - x, Math.min(160, Math.max(0, y + dy)) - y);
}
function soltar() {
  if (!gesto) return;
  const { antes, mexeu, aoClicar, tipo } = gesto;
  gesto = null;
  if (!mexeu) return aoClicar ? aoClicar() : pintar();
  if (tipo !== 'cercar' && formas !== antes) { passado.push(antes); futuro = []; guardarRascunho(); }
  pintar();
}
const aplicar = (matriz: Matriz) => mudar(formas.map((f, i) => (selecao.has(i) ? transformar(f, matriz) : f)), selecao);
const apagarSelecao = () => mudar(formas.filter((_, i) => !selecao.has(i)));

/** Põe formas novas no desenho, já escolhidas e juntas em um grupo. */
function incluir(novas: Forma[]) {
  const numero = Math.max(0, ...formas.map((f) => f.grupo ?? 0)) + 1;
  const pecas: Peca[] = novas.map((f) => ({ ...f, grupo: numero }));
  const todas = pecas.reduce<Peca[]>(acrescentar, formas);
  mudar(todas, todas.flatMap((f, i) => (f.grupo === numero ? [i] : [])));
}
/** Cópias de grupos diferentes continuam separadas. */
function duplicar() {
  const maior = Math.max(0, ...formas.map((f) => f.grupo ?? 0));
  const { length } = formas;
  const matriz = moverNoQuadro(caixaDaSelecao(), 10, 10);
  const copias = [...selecao].sort((a, b) => a - b).map((i) => { const f = transformar(formas[i], matriz); return f.grupo === undefined ? f : { ...f, grupo: f.grupo + maior }; });
  const manchas = copias.filter((f) => f.tipo === 'mancha');
  const resto = copias.filter((f) => f.tipo !== 'mancha');
  const onde = formas.findLastIndex((f) => f.tipo === 'mancha') + 1;
  mudar([...formas.slice(0, onde), ...manchas, ...formas.slice(onde), ...resto], [...manchas.map((_, i) => onde + i), ...resto.map((_, i) => length + manchas.length + i)]);
}
function ordenar(naFrente: boolean) {
  const [dela, outras] = [formas.filter((_, i) => selecao.has(i)), formas.filter((_, i) => !selecao.has(i))];
  const inicio = naFrente ? outras.length : 0;
  mudar(naFrente ? [...outras, ...dela] : [...dela, ...outras], dela.map((_, i) => inicio + i));
}
function teclaDaSelecao(e: KeyboardEvent): boolean {
  const tecla = e.key.toLowerCase();
  if (e.metaKey || e.ctrlKey) {
    if (tecla === 'a') { selecao = new Set(formas.keys()); pintar(); return true; }
    if (tecla === 'd') { if (selecao.size) duplicar(); return true; }
    return false;
  }
  // As setas também escolhem as opções de ferramenta e de cor quando o foco está nelas.
  if (!selecao.size || (tecla.startsWith('arrow') && (e.target as HTMLElement).matches('input'))) return false;
  const passo = e.shiftKey ? 10 : 1;
  const setas: Record<string, Ponto> = { arrowleft: [-passo, 0], arrowright: [passo, 0], arrowup: [0, -passo], arrowdown: [0, passo] };
  if (setas[tecla]) aplicar(moverNoQuadro(caixaDaSelecao(), ...setas[tecla]));
  else if (tecla === 'backspace' || tecla === 'delete') apagarSelecao();
  else if (tecla === 'escape') { selecao = new Set(); pintar(); } else return false;
  return true;
}
tela.addEventListener('dblclick', (e) => {
  const i = selecionando() ? formaEm(e) : null;
  if (i !== null) { selecao = new Set([i]); pintar(); }
});
el('[data-duplicar]').addEventListener('click', duplicar);
el('[data-espelhar]').addEventListener('click', () => aplicar(espelhar(caixaDaSelecao())));
el('[data-frente]').addEventListener('click', () => ordenar(true));
el('[data-atras]').addEventListener('click', () => ordenar(false));
el('[data-apagar]').addEventListener('click', apagarSelecao);

// Peças prontas: um clique põe no meio, ou no meio do que está escolhido se for um rosto; arrastar põe onde soltar.
for (const b of pecas.querySelectorAll<HTMLButtonElement>('[data-peca]')) {
  const pronta = Object.values(PECAS).flat().find((q) => q.nome === b.dataset.peca)!;
  const desenho = b.querySelector('svg')!;
  const { x, y, width, height } = desenho.getBBox();
  desenho.setAttribute('viewBox', `${x - 5} ${y - 5} ${width + 10} ${height + 10}`);
  const por = ([cx, cy]: Ponto) => {
    if (!selecionando()) { const antes = selecao; trocarFerramenta('selecionar'); selecao = antes; }
    incluir(pronta.formas.map((f) => transformar(f, mover(cx - x - width / 2, cy - y - height / 2))));
  };
  b.addEventListener('click', () => por(pronta.rosto && selecao.size ? centro(caixaDaSelecao()) : [100, 80]));
  b.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const seguir = (m: PointerEvent) => {
      if (gesto) return arrastar(m);
      const r = tela.getBoundingClientRect();
      if (m.clientX < r.left || m.clientX > r.right || m.clientY < r.top || m.clientY > r.bottom) return;
      const onde = livre(m);
      por(onde);
      // Pôr e arrastar contam como uma coisa só na hora de desfazer.
      gesto = { tipo: 'mover', antes: passado.pop()!, partida: formas, de: onde, mexeu: true, caixa: caixaDaSelecao() };
    };
    const parar = () => { removeEventListener('pointermove', seguir); for (const nome of ['pointerup', 'pointercancel']) removeEventListener(nome, parar); document.body.classList.remove('levando'); soltar(); };
    document.body.classList.add('levando');
    addEventListener('pointermove', seguir);
    for (const nome of ['pointerup', 'pointercancel']) addEventListener(nome, parar);
  });
}

tela.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  (document.activeElement as HTMLElement | null)?.blur();
  tela.setPointerCapture(e.pointerId);
  if (selecionando()) return pegar(e);
  comecar(e.clientX, e.clientY, 'clique');
});
tela.addEventListener('pointermove', (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  if (gesto) return arrastar(e);
  if (e.shiftKey && !rastro && !e.buttons && !['ponto', 'borracha', 'selecionar'].includes(ferramenta())) comecar(e.clientX, e.clientY, 'shift');
  continuar(e);
  mostrarFantasma();
});
tela.addEventListener('pointerleave', () => { mouse = null; mostrarFantasma(); });
for (const controle of [raio, espessura]) controle.addEventListener('input', () => mostrarFantasma(true));
for (const nome of ['pointerup', 'pointercancel'] as const) tela.addEventListener(nome, () => { if (gesto) soltar(); else if (modo === 'clique') terminar(); });
addEventListener('blur', () => { terminar(); soltar(); });

addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).matches('textarea, select, input:not([type=radio], [type=range])')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    return e.shiftKey ? voltar(futuro, passado) : voltar(passado, futuro);
  }
  if (selecionando() && teclaDaSelecao(e)) return e.preventDefault();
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
