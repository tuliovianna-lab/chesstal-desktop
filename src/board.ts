// Desenho do tabuleiro reconhecido e da grade detectada sobre a imagem.

import type { Square } from "./fen";

/** Arquivo SVG de cada peça (conjunto "cburnett", em public/pieces): "K" → wK.svg, "p" → bP.svg. */
export function pieceSrc(piece: string): string {
  const color = piece === piece.toUpperCase() ? "w" : "b";
  return `/pieces/${color}${piece.toUpperCase()}.svg`;
}

const FILES = "abcdefgh";

/**
 * Preenche o elemento com as 64 casas (lista a8→h1).
 *
 * `blackAtBottom` gira o TABULEIRO inteiro, com as peças e as coordenadas juntos (h1 no canto
 * superior esquerdo), como o botão de virar do Lichess. A posição não muda.
 */
export function renderBoard(el: HTMLElement, squares: Square[], blackAtBottom = false): void {
  el.replaceChildren();
  for (let cellIndex = 0; cellIndex < 64; cellIndex++) {
    const row = Math.floor(cellIndex / 8);
    const col = cellIndex % 8;
    const cell = document.createElement("div");
    // Girar 180° preserva a cor das casas (a8 e h1 são ambas claras)
    cell.className = `sq ${(row + col) % 2 === 0 ? "light" : "dark"}`;
    const index = blackAtBottom ? 63 - cellIndex : cellIndex;
    cell.dataset.square = String(index); // usado pelo editor para saber em que casa o ponteiro está

    const piece = squares[index];
    if (piece) {
      const img = document.createElement("img");
      img.className = "piece";
      img.src = pieceSrc(piece);
      img.alt = piece;
      img.draggable = false;
      cell.append(img);
    }
    // Coordenadas na borda, como nos sites de xadrez
    if (col === 0) cell.append(coord("rank", String(blackAtBottom ? row + 1 : 8 - row)));
    if (row === 7) cell.append(coord("file", FILES[blackAtBottom ? 7 - col : col]));
    el.append(cell);
  }
}

/**
 * Paleta do editor: as 6 peças de uma cor e a borracha.
 * `selected` destaca a ferramenta em uso.
 */
export function renderPalette(el: HTMLElement, color: "w" | "b", selected: string | null): void {
  el.replaceChildren();
  for (const p of "KQRBNP") {
    const piece = color === "w" ? p : p.toLowerCase();
    const img = document.createElement("img");
    img.src = pieceSrc(piece);
    img.alt = piece;
    img.draggable = false;
    img.dataset.tool = piece;
    img.className = `tool${selected === piece ? " selected" : ""}`;
    img.title = "Clique para escolher e depois clique nas casas, ou arraste para o tabuleiro";
    el.append(img);
  }
  const eraser = document.createElement("button");
  eraser.type = "button";
  eraser.dataset.tool = "eraser";
  eraser.className = `tool eraser${selected === "eraser" ? " selected" : ""}`;
  eraser.title = "Borracha: clique nas casas para apagar (ou clique com o botão direito na peça)";
  eraser.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.1 3.6 21 9.5a2 2 0 0 1 0 2.8L13.3 20H20v2H8.7l-5.5-5.5a2 2 0 0 1 0-2.8L12.3 3.6a2 2 0 0 1 2.8 0ZM5.4 15.1l4.1 4.1h1l3.3-3.3-5-5-3.4 3.4Z"/></svg>';
  el.append(eraser);
}

function coord(kind: "rank" | "file", text: string): HTMLElement {
  const s = document.createElement("span");
  s.className = `coord ${kind}`;
  s.textContent = text;
  return s;
}

/** Desenha as 9 + 9 linhas da grade (em frações 0..1) sobre a prévia da imagem. */
export function renderGrid(svg: SVGSVGElement, xs: number[], ys: number[]): void {
  const ns = "http://www.w3.org/2000/svg";
  svg.replaceChildren();
  const [x0, x1] = [xs[0], xs[8]];
  const [y0, y1] = [ys[0], ys[8]];
  const line = (xa: number, ya: number, xb: number, yb: number) => {
    const l = document.createElementNS(ns, "line");
    l.setAttribute("x1", String(xa));
    l.setAttribute("y1", String(ya));
    l.setAttribute("x2", String(xb));
    l.setAttribute("y2", String(yb));
    svg.append(l);
  };
  xs.forEach((x) => line(x, y0, x, y1));
  ys.forEach((y) => line(x0, y, x1, y));
}
