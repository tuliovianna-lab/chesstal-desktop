// Desenho do tabuleiro reconhecido e da grade detectada sobre a imagem.

import type { Square } from "./fen";

/** Arquivo SVG de cada peça (conjunto "cburnett", em public/pieces): "K" → wK.svg, "p" → bP.svg. */
function pieceSrc(piece: string): string {
  const color = piece === piece.toUpperCase() ? "w" : "b";
  return `/pieces/${color}${piece.toUpperCase()}.svg`;
}

const FILES = "abcdefgh";

/** Preenche o elemento com as 64 casas (a8 no canto superior esquerdo). */
export function renderBoard(el: HTMLElement, squares: Square[]): void {
  el.replaceChildren();
  for (let i = 0; i < 64; i++) {
    const row = Math.floor(i / 8);
    const col = i % 8;
    const cell = document.createElement("div");
    cell.className = `sq ${(row + col) % 2 === 0 ? "light" : "dark"}`;

    const piece = squares[i];
    if (piece) {
      const img = document.createElement("img");
      img.className = "piece";
      img.src = pieceSrc(piece);
      img.alt = piece;
      img.draggable = false;
      cell.append(img);
    }
    // Coordenadas na borda, como nos sites de xadrez
    if (col === 0) cell.append(coord("rank", String(8 - row)));
    if (row === 7) cell.append(coord("file", FILES[col]));
    el.append(cell);
  }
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
