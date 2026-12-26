/** O quadro de desenho do formulário. No computador abre dentro da página; no celular ocupa a tela, para o dedo não rolar nada. */
import { cabe, conferirFormas } from './desenho';
import { acrescentar, ESPESSURA, marcar, type Forma, type NumeroCor } from './formas';
import { tracar, type Ponto } from './traco';

type Ferramenta = 'traco' | 'mancha' | 'ponto' | 'borracha';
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
  let formas: Forma[] = [];
  let aoAbrir: Forma[] = [];
  let [passado, futuro]: Forma[][][] = [[], []];
  let rastro: Ponto[] | null = null;

  const pintar = () => {
    grupo.innerHTML = formas.map((f, i) => marcar(f).replace('/>', ` data-i="${i}"/>`)).join('');
    for (const b of todos('[data-ferramenta]')) b.ariaPressed = String(b.dataset.ferramenta === ferramenta);
    for (const b of todos<HTMLButtonElement>('[data-cor]')) { b.ariaPressed = String(ferramenta !== 'borracha' && Number(b.dataset.cor) === cores[ferramenta]); b.disabled = ferramenta === 'borracha'; }
    el<HTMLButtonElement>('[data-desfazer]').disabled = !passado.length;
    el<HTMLButtonElement>('[data-refazer]').disabled = !futuro.length;
    el<HTMLButtonElement>('[data-limpar]').disabled = !formas.length;
    const m = medidas[ferramenta as 'traco'];
    medida.disabled = !m;
    if (m) { medida.min = String(m.min); medida.max = String(m.max); medida.value = String(m.valor); }
    tela.dataset.usando = ferramenta;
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
  const trocar = (novas: Forma[]) => { formas = novas; guardar(); pintar(); mostrar(); };
  const mudar = (novas: Forma[]) => {
    recado.textContent = '';
    if (novas.length > formas.length && !cabe(novas)) { recado.textContent = raiz.dataset.cheio!; return; }
    passado.push(formas);
    futuro = [];
    trocar(novas);
  };
  const voltar = (de: Forma[][], para: Forma[][]) => { if (de.length) { para.push(formas); trocar(de.pop()!); } };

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
    if (!rastro || !e.isPrimary) return;
    if (ferramenta === 'borracha') return apagar(e);
    const partes = e.getCoalescedEvents?.() ?? [];
    for (const p of partes.length ? partes : [e]) rastro.push(naTela(p));
    previa.setAttribute('d', `M${rastro.map((p) => p.join(' ')).join('L')}`);
  });
  const terminar = (e: PointerEvent) => {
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
  for (const b of todos('[data-ferramenta]')) b.addEventListener('click', () => { ferramenta = b.dataset.ferramenta as Ferramenta; pintar(); });
  for (const b of todos('[data-cor]')) b.addEventListener('click', () => { cores[ferramenta] = Number(b.dataset.cor) as NumeroCor; pintar(); });
  medida.addEventListener('input', () => { medidas[ferramenta as 'traco'].valor = Number(medida.value); });
  quadro.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === medida) e.preventDefault(); // não envia o formulário
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    if (e.shiftKey) voltar(futuro, passado); else voltar(passado, futuro);
  });

  try { formas = conferirFormas(JSON.parse(sessionStorage.getItem(RASCUNHO) ?? 'null')); } catch { /* sem rascunho */ }
  pintar();
  mostrar();
  return { formas: () => formas, aberta: () => quadro.open, fechar, tirar, pintarCom: (estilo: string) => { for (const alvo of [quadro, el('[data-miniatura]')]) alvo.setAttribute('style', estilo); } };
}
