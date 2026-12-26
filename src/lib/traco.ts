export type Ponto = [number, number];

const distancia = (a: Ponto, b: Ponto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const numero = (n: number) => String(Math.round(n * 10) / 10);

/** Pontos a cada `passo`, para o resultado não depender da velocidade da mão. */
function espacar(pontos: Ponto[], passo: number): Ponto[] {
  const saida: Ponto[] = [pontos[0]];
  let falta = passo;
  for (let i = 1; i < pontos.length; i++) {
    let a = pontos[i - 1];
    const b = pontos[i];
    let resto = distancia(a, b);
    while (resto >= falta) {
      const t = falta / resto;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      saida.push(a);
      resto -= falta;
      falta = passo;
    }
    falta -= resto;
  }
  const fim = pontos.at(-1)!;
  if (distancia(saida.at(-1)!, fim) > passo / 4) saida.push(fim);
  return saida;
}

function suavizar(pontos: Ponto[], vezes: number, fechado: boolean): Ponto[] {
  const n = pontos.length;
  for (let v = 0; v < vezes; v++)
    pontos = pontos.map((p, i) => {
      if (!fechado && (i === 0 || i === n - 1)) return p;
      const [a, b] = [pontos[(i - 1 + n) % n], pontos[(i + 1) % n]];
      return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
    });
  return pontos;
}

/** Ramer-Douglas-Peucker: guarda só os pontos que mudam o desenho. */
function simplificar(pontos: Ponto[], folga: number): Ponto[] {
  if (pontos.length < 3) return pontos;
  const [a, b] = [pontos[0], pontos.at(-1)!];
  const base = distancia(a, b);
  let [maior, onde] = [0, 0];
  for (let i = 1; i < pontos.length - 1; i++) {
    const p = pontos[i];
    const d = base ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / base : distancia(a, p);
    if (d > maior) [maior, onde] = [d, i];
  }
  if (maior <= folga) return [a, b];
  return [...simplificar(pontos.slice(0, onde + 1), folga).slice(0, -1), ...simplificar(pontos.slice(onde), folga)];
}

/** Transforma o rastro do dedo em um caminho SVG curto e suave. Devolve null se for só um toque. */
export function tracar(rastro: Ponto[], suavidade = 4, mancha = false): string | null {
  const comprimento = rastro.reduce((s, p, i) => s + (i ? distancia(rastro[i - 1], p) : 0), 0);
  if (comprimento < 4) return null;
  const fechado = mancha || (comprimento > 30 && distancia(rastro[0], rastro.at(-1)!) < 8);

  let pontos = espacar(fechado ? [...rastro, rastro[0]] : rastro, 2);
  if (fechado) pontos.pop();
  pontos = suavizar(pontos, suavidade * 2, fechado);
  pontos = simplificar(fechado ? [...pontos, pontos[0]] : pontos, 0.7);
  if (fechado) pontos.pop();

  const n = pontos.length;
  const vizinho = (i: number) => (fechado ? pontos[(i + n) % n] : pontos[Math.min(n - 1, Math.max(0, i))]);
  const direcao = (a: Ponto, b: Ponto): Ponto => { const d = distancia(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  /** Tangente no ponto i. Em quina, cada lado segue reto para ela não arredondar. */
  const tangente = (i: number, saindo: boolean): Ponto => {
    const [antes, aqui, depois] = [vizinho(i - 1), vizinho(i), vizinho(i + 1)];
    const [entra, sai] = [direcao(antes, aqui), direcao(aqui, depois)];
    return entra[0] * sai[0] + entra[1] * sai[1] < 0.1 ? (saindo ? sai : entra) : direcao(antes, depois);
  };
  let d = `M${pontos[0].map(numero).join(' ')}`;
  for (let i = 0; i < (fechado ? n : n - 1); i++) {
    const [a, b] = [vizinho(i), vizinho(i + 1)];
    const alca = distancia(a, b) / 3;
    const [s, e] = [tangente(i, true), tangente(i + 1, false)];
    d += `C${[a[0] + s[0] * alca, a[1] + s[1] * alca, b[0] - e[0] * alca, b[1] - e[1] * alca, ...b].map(numero).join(' ')}`;
  }
  return fechado ? `${d}Z` : d;
}
