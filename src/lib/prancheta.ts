/** O quadro de desenho do formulário. No computador abre dentro da página; no celular ocupa a tela, para o dedo não rolar nada. */
import { cabe, conferirFormas, formaValida } from './desenho';
import { acrescentar, ESPESSURA, marcar, type Forma, type NumeroCor } from './formas';
import { montarSelecao } from './selecao';
import { tracar, type Ponto } from './traco';
import type { Peca } from './transformar';

type Ferramenta = 'traco' | 'mancha' | 'ponto' | 'borracha' | 'mover';
const RASCUNHO = 'desenho';
const LADO = 5; // distância, em pixels, em que a borracha ainda alcança um traço

export const desenhoEmSvg = (formas: Forma[]) => `<svg viewBox="0 0 200 160">${formas.map(marcar).join('')}</svg>`;

export function montarPrancheta(raiz: HTMLElement, aoMudar: (formas: Forma[]) => void) {
  const el = <T extends Element = HTMLElement>(s: string) => raiz.querySelector<T>(s)!;
  const todos = <T extends Element = HTMLElement>(s: string) => [...raiz.querySelectorAll<T>(s)];
  const [quadro, tela, svg, grupo, previa] = [el<HTMLDialogElement>('dialog'), el('[data-tela]'), el<SVGSVGElement>('[data-tela] svg'), el<SVGGElement>('[data-formas]'), el<SVGPathElement>('[data-rastro]')];
  const [medida, recado, aceite] = [el<HTMLInputElement>('[data-medida]'), el('[data-recado-desenho]'), el<HTMLInputElement>('[name=aceiteDesenho]')];

  let ferramenta: Ferramenta = 'traco';
  const cores: Record<string, NumeroCor> = { traco: 1, mancha: 2, ponto: 1 };
  const medidas = { traco: { min: 2, max: 14, valor: ESPESSURA }, ponto: { min: 2, max: 20, valor: 4 } };
  let formas: Peca[] = [];
  let aoAbrir: Peca[] = [];
  let [passado, futuro]: Peca[][][] = [[], []];
  let rastro: Ponto[] | null = null;

  const movendo = () => ferramenta === 'mover';
  const cor = () => (movendo() ? selecao.cor() : cores[ferramenta] ?? null);
  const pintar = () => {
    grupo.innerHTML = formas.map((f, i) => marcar(f).replace('/>', ` data-i="${i}"/>`)).join('');
    for (const b of todos('[data-ferramenta]')) b.ariaPressed = String(b.dataset.ferramenta === ferramenta);
    for (const b of todos<HTMLButtonElement>('[data-cor]')) { b.ariaPressed = String(Number(b.dataset.cor) === cor()); b.disabled = cor() === null; }
    el<HTMLButtonElement>('[data-desfazer]').disabled = !passado.length;
    el<HTMLButtonElement>('[data-refazer]').disabled = !futuro.length;
    el<HTMLButtonElement>('[data-limpar]').disabled = !formas.length;
    const m = medidas[ferramenta as 'traco'];
    medida.disabled = !m;
    if (m) { medida.min = String(m.min); medida.max = String(m.max); medida.value = String(m.valor); }
    el('.grossura').hidden = movendo();
    el('.retoques').hidden = !movendo();
    tela.dataset.usando = ferramenta;
    selecao.mostrar();
  };
  const mostrar = () => {
    const tem = formas.length > 0;
    el('[data-convite]').hidden = quadro.open || tem;
    el('[data-feito]').hidden = quadro.open || !tem;
    aceite.required = !quadro.open && tem;
    el('[data-miniatura]').innerHTML = tem ? desenhoEmSvg(formas) : '';
    aoMudar(formas);
  };
  const guardar = () => { try { if (formas.length) sessionStorage.setItem(RASCUNHO, JSON.stringify(formas)); else sessionStorage.removeItem(RASCUNHO); } catch { /* sem armazenamento */ } };
  const trocar = (novas: Peca[]) => { selecao.limpar(); formas = novas; guardar(); pintar(); mostrar(); };
  const aceita = (novas: Peca[]) => {
    const sim = cabe(novas);
    recado.textContent = sim ? '' : raiz.dataset.cheio!;
    return sim;
  };
  const mudar = (novas: Peca[]) => {
    recado.textContent = '';
    if (novas.length > formas.length && !aceita(novas)) return;
    passado.push(formas);
    futuro = [];
    trocar(novas);
  };
  const voltar = (de: Peca[][], para: Peca[][]) => { if (de.length && !selecao.ocupada()) { para.push(formas); trocar(de.pop()!); } };

  const usar = (qual: Ferramenta, manter = false) => { selecao.soltar(); ferramenta = qual; if (!manter) selecao.limpar(); pintar(); };
  const selecao = montarSelecao({
    raiz, tela, svg, grupo, moldura: el<SVGGElement>('[data-selecao]'), ler: () => formas, pintar, ativa: movendo, aceita, noLugar: formaValida,
    trocar: (novas) => { formas = novas; pintar(); },
    registrar: (antes) => { passado.push(antes); futuro = []; recado.textContent = ''; guardar(); pintar(); mostrar(); },
    ativar: () => usar('mover', true),
  });

  const naTela = (e: PointerEvent): Ponto => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return [Math.min(197, Math.max(3, p.x)), Math.min(157, Math.max(3, p.y))];
  };
  const apagar = (e: PointerEvent) => {
    for (const [x, y] of [[0, 0], [LADO, 0], [-LADO, 0], [0, LADO], [0, -LADO]]) {
      const i = document.elementFromPoint(e.clientX + x, e.clientY + y)?.closest<SVGElement>('[data-i]')?.dataset.i;
      if (i !== undefined) return mudar(formas.filter((_, j) => j !== Number(i)));
    }
  };
  tela.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary) return;
    tela.setPointerCapture(e.pointerId);
    tela.focus({ preventScroll: true }); // para os atalhos do teclado valerem
    if (movendo()) return selecao.pegar(e);
    if (ferramenta === 'ponto') {
      const [cx, cy] = naTela(e).map((n) => Math.round(n * 10) / 10);
      return mudar(acrescentar(formas, { tipo: 'ponto', cor: cores.ponto, cx, cy, r: medidas.ponto.valor }));
    }
    rastro = [naTela(e)];
    if (ferramenta === 'borracha') return apagar(e);
    previa.setAttribute('class', `${ferramenta === 'mancha' ? 'd ' : ''}c${cores[ferramenta]}`);
    previa.setAttribute('stroke-width', String(medidas.traco.valor));
  });
  tela.addEventListener('pointermove', (e) => {
    if (e.isPrimary && selecao.ocupada()) return selecao.arrastar(e);
    if (!rastro || !e.isPrimary) return;
    if (ferramenta === 'borracha') return apagar(e);
    const partes = e.getCoalescedEvents?.() ?? [];
    for (const p of partes.length ? partes : [e]) rastro.push(naTela(p));
    previa.setAttribute('d', `M${rastro.map((p) => p.join(' ')).join('L')}`);
  });
  const terminar = (e: PointerEvent) => {
    if (e.isPrimary && selecao.ocupada()) return selecao.soltar();
    if (!rastro || !e.isPrimary) return;
    const pontos = rastro;
    rastro = null;
    previa.removeAttribute('d');
    if (ferramenta !== 'traco' && ferramenta !== 'mancha') return;
    const d = tracar(pontos, 4, ferramenta === 'mancha');
    const espessura = medidas.traco.valor;
    if (d) mudar(acrescentar(formas, { tipo: ferramenta, cor: cores[ferramenta], d, ...(ferramenta === 'traco' && espessura !== ESPESSURA && { espessura }) }));
  };
  tela.addEventListener('pointerup', terminar);
  tela.addEventListener('pointercancel', terminar);

  const abrir = () => {
    aoAbrir = formas;
    [passado, futuro] = [[], []];
    if (matchMedia('(max-width: 760px)').matches) quadro.showModal(); else quadro.show();
    pintar();
    mostrar();
    el('[data-ferramenta][aria-pressed=true]').focus({ preventScroll: true });
  };
  const fechar = (foco = true) => {
    if (!quadro.open) return;
    selecao.soltar();
    selecao.limpar();
    quadro.close();
    recado.textContent = '';
    mostrar();
    if (foco) el(formas.length ? '[data-mudar]' : '[data-abrir]').focus({ preventScroll: true });
  };
  const tirar = () => { aceite.checked = false; [passado, futuro] = [[], []]; trocar([]); };

  for (const b of todos('[data-abrir], [data-mudar]')) b.addEventListener('click', abrir);
  for (const b of todos('[data-pronto]')) b.addEventListener('click', () => fechar());
  el('[data-cancelar]').addEventListener('click', () => { trocar(aoAbrir); fechar(); });
  quadro.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); }); // Esc guarda o que já foi feito
  el('[data-tirar]').addEventListener('click', () => { tirar(); el('[data-abrir]').focus(); });
  el('[data-limpar]').addEventListener('click', () => mudar([]));
  el('[data-desfazer]').addEventListener('click', () => voltar(passado, futuro));
  el('[data-refazer]').addEventListener('click', () => voltar(futuro, passado));
  for (const b of todos('[data-ferramenta]')) b.addEventListener('click', () => usar(b.dataset.ferramenta as Ferramenta));
  for (const b of todos('[data-cor]')) b.addEventListener('click', () => { const n = Number(b.dataset.cor) as NumeroCor; if (movendo()) return selecao.colorir(n); cores[ferramenta] = n; pintar(); });
  medida.addEventListener('input', () => { medidas[ferramenta as 'traco'].valor = Number(medida.value); });
  quadro.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === medida) e.preventDefault(); // não envia o formulário
    if (movendo() && selecao.tecla(e)) return e.preventDefault();
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    if (e.shiftKey) voltar(futuro, passado); else voltar(passado, futuro);
  });

  try {
    const guardadas = JSON.parse(sessionStorage.getItem(RASCUNHO) ?? 'null');
    // A conferência só devolve o que vai no envio; o grupo volta à parte, para as peças continuarem inteiras.
    formas = conferirFormas(guardadas).map((f, i) => (Number.isInteger(guardadas[i].grupo) ? { ...f, grupo: guardadas[i].grupo } : f));
  } catch { /* sem rascunho */ }
  pintar();
  mostrar();
  return { formas: () => formas, aberta: () => quadro.open, fechar, tirar, pintarCom: (estilo: string) => { for (const alvo of [quadro, el('[data-miniatura]')]) alvo.setAttribute('style', estilo); } };
}
