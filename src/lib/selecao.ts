/** Escolher, mover, aumentar e girar o que já está no quadro, e trazer peças prontas. Usado no formulário e em /draw. */
import { acrescentar, corDe, type Forma, type NumeroCor } from './formas';
import { PECAS } from './pecas';
import type { Ponto } from './traco';
import { aumentar, canto, centro, espelhar, girar, limites, mover, transformar, type Alca, type Caixa, type Matriz, type Peca } from './transformar';

export interface Quadro {
  /** Onde ficam os botões `data-acao` e `data-peca`. */
  raiz: ParentNode;
  tela: HTMLElement;
  svg: SVGSVGElement;
  grupo: SVGGElement;
  moldura: SVGGElement;
  ler: () => Peca[];
  /** Mostra as formas novas sem guardar: roda a cada passo de um arraste. */
  trocar: (novas: Peca[]) => void;
  /** Guarda o que está na tela. `antes` é o que o desfazer devolve. */
  registrar: (antes: Peca[]) => void;
  pintar: () => void;
  ativa: () => boolean;
  /** Passa para a ferramenta de selecionar, sem mexer no que está escolhido. */
  ativar: () => void;
  /** Se ainda cabe mais no desenho. Quem recusa explica o motivo na tela. */
  aceita?: (novas: Peca[]) => boolean;
  /** Se a forma pode ficar onde está. Sem isso, vale qualquer lugar. */
  noLugar?: (f: Forma) => boolean;
}
/** `antes` é o que o desfazer devolve; `partida`, de onde o movimento é calculado. Só diferem ao trazer uma peça pronta. */
type Gesto = { antes: Peca[]; partida: Peca[]; de: Ponto; mexeu: boolean; aoClicar?: () => void }
  & ({ tipo: 'mover' | 'girar'; caixa: Caixa } | { tipo: 'aumentar'; caixa: Caixa; alca: Alca } | { tipo: 'cercar'; ate: Ponto });

const limitar = (n: number, de: number, ate: number) => Math.min(Math.max(de, ate), Math.max(de, n));
const doPonto = ([x, y]: Ponto): Caixa => ({ x, y, l: 0, a: 0 });
function juntar(caixas: Caixa[]): Caixa {
  const [x, y] = [Math.min(...caixas.map((c) => c.x)), Math.min(...caixas.map((c) => c.y))];
  return { x, y, l: Math.max(...caixas.map((c) => c.x + c.l)) - x, a: Math.max(...caixas.map((c) => c.y + c.a)) - y };
}
const dentro = (c: Caixa, [x, y]: Ponto, folga = 0) => x >= c.x - folga && x <= c.x + c.l + folga && y >= c.y - folga && y <= c.y + c.a + folga;

export function montarSelecao({ raiz, tela, svg, grupo, moldura, ler, trocar, registrar, pintar, ativa, ativar, aceita = () => true, noLugar = () => true }: Quadro) {
  let escolhidas = new Set<number>();
  let gesto: Gesto | null = null;
  let toque = { quando: 0, onde: [0, 0] as Ponto };
  const comDedo = () => matchMedia('(pointer: coarse)').matches;

  const naTela = (e: { clientX: number; clientY: number }): Ponto => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()); return [q.x, q.y]; };
  const caixaDe = (i: number): Caixa => { const b = (grupo.children[i] as SVGGraphicsElement).getBBox(); return { x: b.x, y: b.y, l: b.width, a: b.height }; };
  const caixa = () => juntar([...escolhidas].map(caixaDe));
  /** Quanto vale um pixel nas medidas do quadro, para as alças terem o mesmo tamanho em qualquer tela. */
  const pixel = () => 1 / (svg.getScreenCTM()?.a || 1);
  const folga = () => 9 * pixel();
  const escolher = (quais: Iterable<number>) => { escolhidas = new Set(quais); pintar(); };

  function mudar(novas: Peca[], quais: Iterable<number> = [], guardar = true) {
    const antes = ler();
    if (novas.length > antes.length && !aceita(novas)) return;
    escolhidas = new Set(quais);
    trocar(novas);
    if (guardar) registrar(antes);
  }
  const mudadas = (partida: Peca[], m: Matriz) => partida.map((f, i) => (escolhidas.has(i) ? transformar(f, m) : f));
  const cabem = (formas: Peca[]) => [...escolhidas].every((i) => noLugar(formas[i]));
  /** O meio da seleção nunca sai do quadro, para nada se perder do lado de fora. */
  function deslocar(c: Caixa, dx: number, dy: number) {
    const [x, y] = centro(c);
    return mover(limitar(x + dx, 0, 200) - x, limitar(y + dy, 0, 160) - y);
  }

  /** Redesenha a moldura. Quem pinta o quadro chama isto depois de pôr as formas na tela. */
  function mostrar() {
    const cerco = gesto?.tipo === 'cercar' ? juntar([gesto.de, gesto.ate].map(doPonto)) : null;
    const visivel = ativa() && (escolhidas.size > 0 || !!cerco);
    for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-acao]')) b.disabled = !escolhidas.size;
    moldura.toggleAttribute('hidden', !visivel);
    if (!visivel) return moldura.replaceChildren();
    const u = pixel();
    const c = cerco ?? caixa();
    const f = cerco ? 0 : folga();
    const [x0, y0, x1, y1] = [c.x - f, c.y - f, c.x + c.l + f, c.y + c.a + f];
    const linha = `<rect class="moldura" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`;
    if (cerco) { moldura.innerHTML = linha; return; }
    const [lado, alvo] = [11 * u, (comDedo() ? 40 : 24) * u];
    // As alças ficam sempre à vista, mesmo quando a peça passa da borda. O alvo do dedo cresce para fora, para não cobrir uma peça pequena.
    const alca = (nome: string, x: number, y: number, [fx, fy]: Ponto = [0, 0], raio = 0) => {
      const [vx, vy] = [limitar(x, lado, 200 - lado), limitar(y, lado, 160 - lado)];
      const [ax, ay] = [limitar(vx + (fx * alvo) / 4, alvo / 2, 200 - alvo / 2), limitar(vy + (fy * alvo) / 4, alvo / 2, 160 - alvo / 2)];
      return `<rect data-alca="${nome}" class="alvo" x="${ax - alvo / 2}" y="${ay - alvo / 2}" width="${alvo}" height="${alvo}"/><rect class="alca" x="${vx - lado / 2}" y="${vy - lado / 2}" width="${lado}" height="${lado}" rx="${raio}"/>`;
    };
    const [xm, ym, longe] = [(x0 + x1) / 2, (y0 + y1) / 2, (comDedo() ? 34 : 26) * u];
    const giro = y0 - longe >= lado ? y0 - longe : y1 + longe <= 160 - lado ? y1 + longe : Math.max(y0, lado) + longe;
    moldura.innerHTML = linha
      + (x1 - x0 > alvo * 2.2 ? alca('n', xm, y0, [0, -1], lado / 4) + alca('s', xm, y1, [0, 1], lado / 4) : '')
      + (y1 - y0 > alvo * 2.2 ? alca('o', x0, ym, [-1, 0], lado / 4) + alca('l', x1, ym, [1, 0], lado / 4) : '')
      + alca('no', x0, y0, [-1, -1]) + alca('ne', x1, y0, [1, -1]) + alca('se', x1, y1, [1, 1]) + alca('so', x0, y1, [-1, 1]) + alca('girar', xm, giro, [0, 0], lado / 2);
  }

  /** A forma sob o cursor: primeiro o próprio traço, com uma folga para o dedo; depois o miolo da menor forma fechada. */
  function formaEm(e: { clientX: number; clientY: number }): number | null {
    const p = comDedo() ? 12 : 6;
    for (const [x, y] of [[0, 0], [p, 0], [-p, 0], [0, p], [0, -p], [p, p], [-p, -p], [p, -p], [-p, p]]) {
      const i = document.elementsFromPoint(e.clientX + x, e.clientY + y).map((a) => (a as SVGElement).dataset?.i).find((i) => i !== undefined);
      if (i !== undefined) return Number(i);
    }
    const ponto = naTela(e);
    return ler().flatMap((f, i) => { const c = caixaDe(i); return 'd' in f && f.d.endsWith('Z') && dentro(c, ponto) ? [{ i, area: c.l * c.a }] : []; }).sort((a, b) => a.area - b.area)[0]?.i ?? null;
  }
  const companheiras = (i: number) => { const formas = ler(); return formas[i].grupo === undefined ? [i] : formas.flatMap((f, j) => (f.grupo === formas[i].grupo ? [j] : [])); };

  function pegar(e: PointerEvent) {
    const de = naTela(e);
    const alca = (document.elementFromPoint(e.clientX, e.clientY) as SVGElement | null)?.dataset?.alca;
    const base = { antes: ler(), partida: ler(), de, mexeu: false };
    const i = formaEm(e);
    // Dois toques seguidos no mesmo lugar escolhem só uma parte da peça. O `dblclick` não chega em todo celular.
    const dois = e.timeStamp - toque.quando < 400 && Math.hypot(de[0] - toque.onde[0], de[1] - toque.onde[1]) < 12 * pixel();
    toque = { quando: dois ? 0 : e.timeStamp, onde: de };
    if (dois && i !== null) { escolher([i]); gesto = { ...base, tipo: 'mover', caixa: caixa() }; return; }
    if (alca && escolhidas.size) { gesto = { ...base, caixa: caixa(), ...(alca === 'girar' ? { tipo: 'girar' } : { tipo: 'aumentar', alca: alca as Alca }) }; return; }
    if (e.shiftKey && i !== null) {
      const quais = companheiras(i);
      return escolher(escolhidas.has(i) ? [...escolhidas].filter((j) => !quais.includes(j)) : [...escolhidas, ...quais]);
    }
    // Dentro da moldura, arrastar move o que já está escolhido; só um clique parado escolhe o que está embaixo.
    if (escolhidas.size && dentro(caixa(), de, folga())) { gesto = { ...base, tipo: 'mover', caixa: caixa(), aoClicar: () => escolher(i === null ? [] : companheiras(i)) }; return; }
    if (i === null) { gesto = { ...base, tipo: 'cercar', ate: de }; return escolher([]); }
    escolher(companheiras(i));
    gesto = { ...base, tipo: 'mover', caixa: caixa() };
  }
  function arrastar(e: PointerEvent) {
    if (!gesto) return;
    const g = gesto;
    const ate = naTela(e);
    if (!g.mexeu && Math.hypot(ate[0] - g.de[0], ate[1] - g.de[1]) < (comDedo() ? 6 : 3) * pixel()) return;
    g.mexeu = true;
    toque.quando = 0;
    if (g.tipo === 'cercar') {
      g.ate = ate;
      const cerco = juntar([g.de, ate].map(doPonto));
      return escolher(ler().flatMap((_, i) => { const c = caixaDe(i); return dentro(cerco, [c.x, c.y]) && dentro(cerco, [c.x + c.l, c.y + c.a]) ? companheiras(i) : []; }));
    }
    const [dx, dy] = [ate[0] - g.de[0], ate[1] - g.de[1]];
    let tentativas: Matriz[];
    if (g.tipo === 'girar') tentativas = [girar(g.caixa, g.de, ate, e.shiftKey ? 15 : 0)];
    else if (g.tipo === 'aumentar') { const [x, y] = canto(g.caixa, g.alca); tentativas = [aumentar(g.caixa, g.alca, [x + dx, y + dy])]; } // a alça fica fora da forma: conta só o quanto ela andou
    else tentativas = [deslocar(g.caixa, dx, dy), deslocar(g.caixa, dx, 0), deslocar(g.caixa, 0, dy)]; // encostou na borda: continua no outro sentido
    for (const m of tentativas) {
      const novas = mudadas(g.partida, m);
      if (cabem(novas)) return trocar(novas);
    }
  }
  function soltar() {
    if (!gesto) return;
    const { antes, mexeu, aoClicar, tipo } = gesto;
    gesto = null;
    if (!mexeu) return aoClicar ? aoClicar() : pintar();
    if (tipo !== 'cercar' && ler() !== antes) registrar(antes); else pintar();
  }

  function aplicar(...tentativas: Matriz[]) {
    for (const m of tentativas) { const novas = mudadas(ler(), m); if (cabem(novas)) return mudar(novas, escolhidas); }
  }
  /** Cópias de grupos diferentes continuam separadas. */
  function duplicar() {
    const formas = ler();
    const maior = Math.max(0, ...formas.map((f) => f.grupo ?? 0));
    const originais = [...escolhidas].sort((a, b) => a - b).map((i) => formas[i]);
    const c = caixa();
    const m = [[10, 10], [-10, 10], [10, -10], [-10, -10], [0, 0]].map(([x, y]) => deslocar(c, x, y)).find((m) => originais.every((f) => noLugar(transformar(f, m))))!;
    const copias = originais.map((o) => { const f = transformar(o, m); return f.grupo === undefined ? f : { ...f, grupo: f.grupo + maior }; });
    incluir(copias);
  }
  function incluir(novas: Peca[], guardar = true) {
    const todas = novas.reduce<Peca[]>((soma, f) => acrescentar(soma, f), ler());
    mudar(todas, todas.flatMap((f, i) => (novas.includes(f) ? [i] : [])), guardar);
  }
  function ordenar(naFrente: boolean) {
    const [delas, outras] = [ler().filter((_, i) => escolhidas.has(i)), ler().filter((_, i) => !escolhidas.has(i))];
    const inicio = naFrente ? outras.length : 0;
    mudar(naFrente ? [...outras, ...delas] : [...delas, ...outras], delas.map((_, i) => inicio + i));
  }
  const acoes: Record<string, () => void> = {
    duplicar, espelhar: () => aplicar(espelhar(caixa())), frente: () => ordenar(true), atras: () => ordenar(false),
    apagar: () => mudar(ler().filter((_, i) => !escolhidas.has(i))),
  };
  for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-acao]')) b.addEventListener('click', () => { if (escolhidas.size) acoes[b.dataset.acao!](); });

  /** Devolve se a tecla era daqui. */
  function tecla(e: KeyboardEvent): boolean {
    const nome = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (nome === 'a') { escolher(ler().keys()); return true; }
      if (nome === 'd') { if (escolhidas.size) duplicar(); return true; }
      return false;
    }
    // As setas também mexem nos controles quando o foco está neles.
    if (!escolhidas.size || (nome.startsWith('arrow') && (e.target as HTMLElement).matches('input'))) return false;
    const passo = e.shiftKey ? 10 : 1;
    const setas: Record<string, Ponto> = { arrowleft: [-passo, 0], arrowright: [passo, 0], arrowup: [0, -passo], arrowdown: [0, passo] };
    if (setas[nome]) aplicar(deslocar(caixa(), ...setas[nome]));
    else if (nome === 'backspace' || nome === 'delete') acoes.apagar();
    else if (nome === 'escape') escolher([]); else return false;
    return true;
  }

  // Peças prontas: um clique põe no meio, ou no meio do que está escolhido se for um rosto; arrastar põe onde soltar.
  for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-peca]')) {
    const pronta = PECAS.flatMap((g) => g.pecas).find((p) => p.id === b.dataset.peca)!;
    const [x, y] = centro(limites(pronta.formas));
    const por = ([cx, cy]: Ponto, guardar = true) => {
      const formas = ler();
      const numero = Math.max(0, ...formas.map((f) => f.grupo ?? 0)) + 1;
      if (!ativa()) ativar();
      incluir(pronta.formas.map((f) => ({ ...transformar(f, mover(cx - x, cy - y)), grupo: numero })), guardar);
      return ler() !== formas;
    };
    b.addEventListener('click', () => por(pronta.rosto && escolhidas.size ? centro(caixa()) : [100, 80]));
    b.addEventListener('pointerdown', (e) => {
      if (e.button || e.pointerType === 'touch') return; // com o dedo, arrastar rola a fila de peças
      const antes = ler();
      const seguir = (m: PointerEvent) => {
        if (gesto) return arrastar(m);
        const r = tela.getBoundingClientRect();
        if (m.clientX < r.left || m.clientX > r.right || m.clientY < r.top || m.clientY > r.bottom) return;
        // Entra no meio, onde sempre cabe, e o arraste a leva até o cursor.
        if (!por([100, 80], false)) return parar();
        gesto = { tipo: 'mover', antes, partida: ler(), de: [100, 80], mexeu: true, caixa: caixa() };
        arrastar(m);
      };
      const parar = () => { removeEventListener('pointermove', seguir); for (const nome of ['pointerup', 'pointercancel']) removeEventListener(nome, parar); document.body.classList.remove('levando'); soltar(); };
      document.body.classList.add('levando');
      addEventListener('pointermove', seguir);
      for (const nome of ['pointerup', 'pointercancel']) addEventListener(nome, parar);
    });
  }

  /** Em uma peça com mancha, a cor que se troca é a da mancha. */
  const paraColorir = () => { const formas = ler(); const manchas = [...escolhidas].filter((i) => formas[i].tipo === 'mancha'); return manchas.length ? manchas : [...escolhidas]; };
  return {
    mostrar, pegar, arrastar, soltar, tecla,
    ocupada: () => !!gesto,
    tem: () => escolhidas.size > 0,
    /** Esquece a escolha sem repintar, para quando a lista vai mudar. */
    limpar: () => { escolhidas = new Set(); },
    cor: (): NumeroCor | null => { const [i] = paraColorir(); return i === undefined ? null : corDe(ler()[i]); },
    colorir: (cor: NumeroCor) => { const quais = paraColorir(); if (quais.length) mudar(ler().map((f, i) => (quais.includes(i) ? { ...f, cor } : f)), escolhidas); },
  };
}
