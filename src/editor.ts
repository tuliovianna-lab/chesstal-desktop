// Editor de posição: corrige na mão o que a rede leu errado.
//
// - Clique numa peça da paleta (ou na borracha) e depois nas casas: coloca (ou apaga) a peça.
// - Arraste uma peça da paleta para uma casa, ou uma peça do tabuleiro para outra casa.
// - Arraste uma peça para fora do tabuleiro, ou clique com o botão direito nela, para apagá-la.

import { pieceSrc } from "./board";
import type { Square } from "./fen";

/** Ferramenta escolhida na paleta: uma peça ("K", "p"...), a borracha ou nenhuma. */
export type Tool = string | "eraser" | null;

/** O que o editor precisa do resto da tela. */
export interface EditorHost {
  /** Troca o conteúdo de uma casa (índice 0..63, a8→h1). */
  setSquare(index: number, piece: Square): void;
  /** Lê o conteúdo de uma casa. */
  getSquare(index: number): Square;
  /** Avisa que a ferramenta mudou (para redesenhar a paleta). */
  toolChanged(tool: Tool): void;
}

/** Distância (px) que o ponteiro precisa andar para um clique virar arraste. */
const DRAG_THRESHOLD = 4;

export class PositionEditor {
  tool: Tool = null;
  /** Só mexe no tabuleiro com o modo editar ligado (lápis). */
  enabled = false;
  private drag: {
    piece: string;
    from: number | null; // casa de origem (null = veio da paleta)
    startX: number;
    startY: number;
    ghost: HTMLImageElement | null;
  } | null = null;

  constructor(
    private host: EditorHost,
    board: HTMLElement,
    palettes: HTMLElement[],
  ) {
    board.addEventListener("pointerdown", (e) => this.onBoardDown(e));
    board.addEventListener("contextmenu", (e) => this.onRightClick(e));
    palettes.forEach((p) => p.addEventListener("pointerdown", (e) => this.onPaletteDown(e)));
    window.addEventListener("pointermove", (e) => this.onMove(e));
    window.addEventListener("pointerup", (e) => this.onUp(e));
    window.addEventListener("keydown", (e) => e.key === "Escape" && this.setTool(null));
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.tool = null;
    this.drag = null;
    this.host.toolChanged(null);
  }

  setTool(tool: Tool): void {
    this.tool = this.tool === tool ? null : tool;
    this.host.toolChanged(this.tool);
  }

  // ---------- Paleta ----------

  private onPaletteDown(e: PointerEvent): void {
    const item = (e.target as HTMLElement).closest<HTMLElement>("[data-tool]");
    if (!this.enabled || !item || e.button !== 0) return;
    e.preventDefault();
    const tool = item.dataset.tool!;
    if (tool === "eraser") {
      this.setTool("eraser");
      return;
    }
    // Pode ser um clique (escolhe a ferramenta) ou o começo de um arraste
    this.drag = { piece: tool, from: null, startX: e.clientX, startY: e.clientY, ghost: null };
  }

  // ---------- Tabuleiro ----------

  private onBoardDown(e: PointerEvent): void {
    if (!this.enabled || e.button !== 0) return;
    const index = squareAt(e.clientX, e.clientY);
    if (index === null) return;
    e.preventDefault();
    const piece = this.host.getSquare(index);
    if (piece) {
      this.drag = { piece, from: index, startX: e.clientX, startY: e.clientY, ghost: null };
    } else {
      this.applyTool(index);
    }
  }

  private onRightClick(e: MouseEvent): void {
    e.preventDefault();
    if (!this.enabled) return;
    const index = squareAt(e.clientX, e.clientY);
    if (index !== null) this.host.setSquare(index, null);
  }

  /** Clique simples numa casa: usa a ferramenta escolhida. */
  private applyTool(index: number): void {
    if (this.tool === "eraser") this.host.setSquare(index, null);
    else if (this.tool) this.host.setSquare(index, this.tool);
  }

  // ---------- Arraste ----------

  private onMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD) return;
      d.ghost = makeGhost(d.piece);
    }
    d.ghost.style.left = `${e.clientX}px`;
    d.ghost.style.top = `${e.clientY}px`;
  }

  private onUp(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;

    if (!d.ghost) {
      // Foi só um clique
      if (d.from === null) this.setTool(d.piece); // na paleta: escolhe a peça
      else this.applyTool(d.from); // numa peça do tabuleiro: usa a ferramenta (trocar/apagar)
      return;
    }
    d.ghost.remove();
    const target = squareAt(e.clientX, e.clientY);
    if (target === d.from) return;
    if (d.from !== null) this.host.setSquare(d.from, null); // saiu da casa de origem
    if (target !== null) this.host.setSquare(target, d.piece); // fora do tabuleiro = apagada
  }
}

/** Índice (0..63, a8→h1) da casa sob o ponto da tela, ou null se fora do tabuleiro. */
function squareAt(x: number, y: number): number | null {
  const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>(".sq");
  return cell?.dataset.square ? Number(cell.dataset.square) : null;
}

/** Imagem da peça que acompanha o ponteiro durante o arraste. */
function makeGhost(piece: string): HTMLImageElement {
  const img = document.createElement("img");
  img.src = pieceSrc(piece);
  img.className = "drag-ghost";
  const cell = document.querySelector<HTMLElement>(".sq");
  const size = cell ? cell.getBoundingClientRect().width : 48;
  img.style.width = img.style.height = `${size}px`;
  document.body.append(img);
  return img;
}
